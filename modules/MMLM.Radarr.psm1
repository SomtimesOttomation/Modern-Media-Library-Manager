#Requires -Version 5.1
<#
    MMLM.Radarr - talks to the person's own Radarr server (API v3) with the API key from Radarr's
    Settings > General > Security. Used only when the person asks, from a movie's card:
      - find the movie in Radarr (by TMDB id, else IMDb id),
      - run Radarr's interactive search for it (the same list as Radarr's Interactive Search),
      - send the release they pick back to Radarr, which downloads it as it would from its own page.
    Nothing else is contacted; every request is counted as traffic and stops while traffic is paused.
#>
Set-StrictMode -Version 2.0
Import-Module (Join-Path $PSScriptRoot 'MMLM.Library.psm1') -DisableNameChecking

$script:RadarrTimeoutMs = 30000
$script:RadarrSearchTimeoutMs = 300000      # an interactive search asks every indexer; Radarr can take minutes

function Invoke-MmlmRadarr {
    # One JSON request. The key goes in a header, never in the address (so it never lands in a log).
    param([string]$BaseUrl, [string]$Key, [string]$Path, [hashtable]$Query = @{}, [string]$Method = 'GET', $Body = $null, [int]$TimeoutMs = 0)
    Assert-MmlmTrafficAllowed
    if (-not $BaseUrl) { throw 'Add your Radarr server in Settings > Connectors first.' }
    if (-not $Key) { throw 'Add your Radarr API key in Settings > Connectors first.' }
    $parts = @()
    foreach ($k in $Query.Keys) { $parts += ('{0}={1}' -f [Uri]::EscapeDataString([string]$k), [Uri]::EscapeDataString([string]$Query[$k])) }
    $url = $BaseUrl.TrimEnd('/') + $Path
    if ($parts.Count -gt 0) { $url += '?' + ($parts -join '&') }
    $ms = $(if ($TimeoutMs -gt 0) { $TimeoutMs } else { $script:RadarrTimeoutMs })
    $resp = $null
    try {
        $req = [Net.HttpWebRequest]::Create($url)
        $req.Method = $Method; $req.Timeout = $ms; $req.ReadWriteTimeout = $ms; $req.Accept = 'application/json'
        $req.Headers.Add('X-Api-Key', $Key)
        if ($null -ne $Body) {
            $bytes = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $Body -Depth 6 -Compress))
            $req.ContentType = 'application/json'; $req.ContentLength = $bytes.Length
            $st = $req.GetRequestStream(); $st.Write($bytes, 0, $bytes.Length); $st.Close()
        }
        $resp = $req.GetResponse()
        $sr = New-Object IO.StreamReader ($resp.GetResponseStream(), [Text.Encoding]::UTF8)
        $text = $sr.ReadToEnd(); $sr.Dispose()
        Add-MmlmTraffic -Bytes ([Text.Encoding]::UTF8.GetByteCount($text))
        if (-not $text) { return $null }
        # Windows PowerShell 5.1 hands back a JSON list as ONE object (the whole array); writing it out from a variable
        # unrolls it, so callers get one item per release / movie on 5.1 and on 7 alike
        $o = ConvertFrom-Json -InputObject $text
        if ($o -is [array]) { foreach ($i in $o) { $i } } else { $o }
    }
    catch [Net.WebException] {
        Add-MmlmTraffic -Failed
        $code = 0; try { $code = [int]$_.Exception.Response.StatusCode } catch { }
        $detail = ''
        try { $er = New-Object IO.StreamReader ($_.Exception.Response.GetResponseStream()); $detail = $er.ReadToEnd(); $er.Dispose() } catch { }
        if ($code -eq 401 -or $code -eq 403) { throw 'Radarr refused the API key. Copy it from Radarr: Settings > General > Security > API Key.' }
        $m = ''
        if ($detail) { $m = $detail; try { $j = $detail | ConvertFrom-Json; if ($j.PSObject.Properties['message']) { $m = [string]$j.message } elseif ($j -is [array] -and $j.Count -and $j[0].PSObject.Properties['errorMessage']) { $m = [string]$j[0].errorMessage } } catch { } }
        if ($code -eq 404 -and (-not $m -or $m -eq 'NotFound' -or $m -match '<html')) { throw ('Radarr does not know {0} (is this a Radarr server, version 3 or later?).' -f $Path) }
        if ($code -ge 400 -and $m) {
            if ($m.Length -gt 300) { $m = $m.Substring(0, 300) }
            throw ('Radarr said: {0}' -f $m)
        }
        if ($_.Exception.Status -eq [Net.WebExceptionStatus]::Timeout) { throw 'Radarr took too long to answer.' }
        throw ('Could not reach Radarr at {0}: {1}' -f $BaseUrl, $_.Exception.Message)
    }
    finally { if ($resp) { $resp.Close() } }
}

function Test-MmlmRadarr {
    # Settings > Connectors > Test: Radarr's name and version, and how many movies it has.
    param([string]$BaseUrl, [string]$Key)
    $s = Invoke-MmlmRadarr -BaseUrl $BaseUrl -Key $Key -Path '/api/v3/system/status'
    [ordered]@{ name = [string]$(if ($s.PSObject.Properties['instanceName'] -and $s.instanceName) { $s.instanceName } else { $s.appName }); version = [string]$s.version }
}

function Find-MmlmRadarrMovie {
    # The movie in Radarr, by TMDB id (Radarr's own key), else by IMDb id. $null when Radarr does not have it.
    param([string]$BaseUrl, [string]$Key, [string]$TmdbId, [string]$ImdbId)
    $tmdb = 0; [void][int]::TryParse($TmdbId, [ref]$tmdb)
    if ($tmdb -le 0 -and $ImdbId -match '^tt\d+$') {
        try { $lk = Invoke-MmlmRadarr -BaseUrl $BaseUrl -Key $Key -Path '/api/v3/movie/lookup/imdb' -Query @{ imdbId = $ImdbId }; if ($lk) { $tmdb = [int]$lk.tmdbId } } catch { if ($_.Exception.Message -notmatch 'does not know') { throw } }
    }
    if ($tmdb -le 0) { return $null }
    $list = @(Invoke-MmlmRadarr -BaseUrl $BaseUrl -Key $Key -Path '/api/v3/movie' -Query @{ tmdbId = $tmdb })
    $m = @($list | Where-Object { $_ -and [int]$_.tmdbId -eq $tmdb }) | Select-Object -First 1
    if (-not $m) { return $null }
    $file = ''
    if ($m.PSObject.Properties['movieFile'] -and $m.movieFile) {
        $q = $m.movieFile.quality.quality
        $file = [string]$q.name
    }
    $qp = ''
    try { $p = Invoke-MmlmRadarr -BaseUrl $BaseUrl -Key $Key -Path ('/api/v3/qualityprofile/{0}' -f [int]$m.qualityProfileId); $qp = [string]$p.name } catch { }
    [ordered]@{ id = [int]$m.id; title = [string]$m.title; year = [int]$m.year; monitored = [bool]$m.monitored; hasFile = [bool]$m.hasFile; file = $file; profile = $qp; tmdbId = $tmdb }
}

function Get-MmlmRadarrReleases {
    # Radarr's interactive search for one movie: every release its indexers offer, with Radarr's own verdict.
    param([string]$BaseUrl, [string]$Key, [int]$MovieId)
    $raw = @(Invoke-MmlmRadarr -BaseUrl $BaseUrl -Key $Key -Path '/api/v3/release' -Query @{ movieId = $MovieId } -TimeoutMs $script:RadarrSearchTimeoutMs)
    $out = New-Object Collections.Generic.List[object]
    foreach ($r in $raw) {
        if (-not $r) { continue }
        $prop = { param($n) if ($r.PSObject.Properties[$n]) { $r.$n } else { $null } }
        $q = ''; try { $q = [string]$r.quality.quality.name } catch { }
        $res = 0; try { $res = [int]$r.quality.quality.resolution } catch { }
        $langs = @(); try { $langs = @($r.languages | ForEach-Object { [string]$_.name }) } catch { }
        $cfs = @(); try { $cfs = @($r.customFormats | ForEach-Object { [string]$_.name }) } catch { }
        $out.Add([ordered]@{
            guid = [string]$r.guid; indexerId = [int](& $prop 'indexerId'); indexer = [string](& $prop 'indexer')
            title = [string]$r.title; size = [long](& $prop 'size'); age = [int](& $prop 'age'); ageHours = [double](& $prop 'ageHours')
            protocol = [string](& $prop 'protocol'); seeders = (& $prop 'seeders'); leechers = (& $prop 'leechers')
            quality = $q; resolution = $res; languages = $langs; customFormats = $cfs; customFormatScore = [int](& $prop 'customFormatScore')
            approved = [bool](& $prop 'approved'); rejected = [bool](& $prop 'rejected'); rejections = @(& $prop 'rejections' | ForEach-Object { [string]$_ })
            downloadAllowed = $(if ($null -ne (& $prop 'downloadAllowed')) { [bool](& $prop 'downloadAllowed') } else { $true })
            infoUrl = [string](& $prop 'infoUrl')
        })
    }
    $out.ToArray()
}

function Send-MmlmRadarrGrab {
    # Hands one release (from the search just run) to Radarr, which downloads and imports it itself.
    param([string]$BaseUrl, [string]$Key, [string]$Guid, [int]$IndexerId)
    if (-not $Guid) { throw 'No release was picked.' }
    [void](Invoke-MmlmRadarr -BaseUrl $BaseUrl -Key $Key -Path '/api/v3/release' -Method 'POST' -Body ([ordered]@{ guid = $Guid; indexerId = $IndexerId }) -TimeoutMs 60000)
    $true
}

Export-ModuleMember -Function @(
    'Invoke-MmlmRadarr',
    'Test-MmlmRadarr',
    'Find-MmlmRadarrMovie',
    'Get-MmlmRadarrReleases',
    'Send-MmlmRadarrGrab'
)
