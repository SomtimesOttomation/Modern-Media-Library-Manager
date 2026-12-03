#Requires -Version 5.1
<#  MMLM.Radarr against tests\radarr-mock.py (start it first: python tests\radarr-mock.py). No real server is contacted. #>
$ErrorActionPreference = 'Stop'
Import-Module (Join-Path $PSScriptRoot '..\modules\MMLM.Library.psm1') -DisableNameChecking
Import-Module (Join-Path $PSScriptRoot '..\modules\MMLM.Radarr.psm1') -DisableNameChecking
$url = 'http://127.0.0.1:7879'; $key = 'abcdef0123456789abcdef0123456789'
$bad = 0
function Check { param([bool]$Ok, [string]$What) if ($Ok) { Write-Host ('  ok    ' + $What) } else { Write-Host ('  FAIL  ' + $What); $script:bad++ } }
$t = Test-MmlmRadarr -BaseUrl $url -Key $key
Check ($t.name -eq 'Radarr' -and $t.version -like '5.*') 'Test: name and version'
try { [void](Test-MmlmRadarr -BaseUrl $url -Key 'wrongwrongwrongwrongwrong'); Check $false 'a wrong key is refused' } catch { Check ($_.Exception.Message -match 'refused the API key') 'a wrong key is refused in plain words' }
try { [void](Test-MmlmRadarr -BaseUrl 'http://127.0.0.1:1' -Key $key); Check $false 'a server that is down' } catch { Check ($_.Exception.Message -match 'Could not reach Radarr') 'a server that is down says so' }
$m = Find-MmlmRadarrMovie -BaseUrl $url -Key $key -TmdbId '101'
Check ($m.id -eq 7 -and $m.file -eq 'Bluray-1080p' -and $m.profile -eq 'UHD Bluray + WEB') 'Find by TMDB id: movie, its file quality and profile'
$m2 = Find-MmlmRadarrMovie -BaseUrl $url -Key $key -TmdbId '' -ImdbId 'tt0000101'
Check ($m2 -and $m2.id -eq 7) 'Find by IMDb id when there is no TMDB id'
Check ($null -eq (Find-MmlmRadarrMovie -BaseUrl $url -Key $key -TmdbId '999')) 'A movie Radarr does not have gives nothing'
$rel = @(Get-MmlmRadarrReleases -BaseUrl $url -Key $key -MovieId 7)
Check ($rel.Count -eq 4) 'Interactive search: four releases'
Check ($rel[0].quality -eq 'Remux-2160p' -and $rel[0].seeders -eq 41 -and $rel[0].customFormatScore -eq 1500 -and @($rel[0].customFormats).Count -eq 2) 'Release fields: quality, seeders, custom formats'
Check ($rel[3].rejected -and @($rel[3].rejections).Count -eq 2) 'Rejected releases keep Radarr''s reasons'
Check ($null -eq $rel[1].seeders) 'Usenet releases have no seeders'
Check (Send-MmlmRadarrGrab -BaseUrl $url -Key $key -Guid 'g-2160-web' -IndexerId 2) 'Grab is sent'
$g = Invoke-RestMethod "$url/test/grabs"
Check (@($g | Where-Object { $_.guid -eq 'g-2160-web' -and $_.indexerId -eq 2 }).Count -ge 1) 'Radarr received the guid and indexer id'
try { [void](Send-MmlmRadarrGrab -BaseUrl $url -Key $key -Guid 'gone' -IndexerId 1); Check $false 'an expired release' } catch { Check ($_.Exception.Message -match 'cache timeout') 'An expired release shows Radarr''s own message' }
Write-Host ('Done: {0} problem(s).' -f $bad)
if ($bad) { exit 1 }
