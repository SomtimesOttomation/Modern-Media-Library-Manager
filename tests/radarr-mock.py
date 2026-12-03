# A stand-in for a Radarr v3 server, for tests\page-e2e.js and tests\Test-MmlmRadarr.ps1. Port 7879, API key below.
# Knows one movie (TMDB 101, a 1080p copy) and answers an interactive search with four releases, one of them rejected.
import http.server, json, urllib.parse, time
KEY = 'abcdef0123456789abcdef0123456789'
GRABS = []
REL = [
    {'guid': 'g-2160-remux', 'indexerId': 1, 'indexer': 'Indexer One', 'title': 'Movie.2015.2160p.UHD.BluRay.REMUX.DV.HDR.HEVC.TrueHD.Atmos-GRP', 'size': 64_000_000_000, 'age': 12, 'ageHours': 290.5,
     'protocol': 'torrent', 'seeders': 41, 'leechers': 3, 'quality': {'quality': {'name': 'Remux-2160p', 'resolution': 2160}}, 'languages': [{'name': 'English'}], 'customFormats': [{'name': 'DV'}, {'name': 'Atmos'}],
     'customFormatScore': 1500, 'approved': True, 'rejected': False, 'rejections': [], 'downloadAllowed': True},
    {'guid': 'g-2160-web', 'indexerId': 2, 'indexer': 'Indexer Two', 'title': 'Movie.2015.2160p.WEB-DL.DDP5.1.HDR.H.265-GRP', 'size': 18_500_000_000, 'age': 3, 'ageHours': 70.0,
     'protocol': 'usenet', 'quality': {'quality': {'name': 'WEBDL-2160p', 'resolution': 2160}}, 'languages': [{'name': 'English'}], 'customFormats': [{'name': 'HDR10'}],
     'customFormatScore': 900, 'approved': True, 'rejected': False, 'rejections': [], 'downloadAllowed': True},
    {'guid': 'g-1080-x264', 'indexerId': 1, 'indexer': 'Indexer One', 'title': 'Movie.2015.1080p.BluRay.x264-GRP', 'size': 9_800_000_000, 'age': 400, 'ageHours': 9600.0,
     'protocol': 'torrent', 'seeders': 5, 'leechers': 0, 'quality': {'quality': {'name': 'Bluray-1080p', 'resolution': 1080}}, 'languages': [{'name': 'English'}], 'customFormats': [],
     'customFormatScore': 0, 'approved': False, 'rejected': True, 'rejections': ['Existing file on disk is of equal or higher preference: Bluray-1080p'], 'downloadAllowed': True},
    {'guid': 'g-720', 'indexerId': 3, 'indexer': 'Indexer Three', 'title': 'Movie.2015.720p.HDTV.x264-GRP', 'size': 2_100_000_000, 'age': 900, 'ageHours': 21600.0,
     'protocol': 'torrent', 'seeders': 0, 'leechers': 0, 'quality': {'quality': {'name': 'HDTV-720p', 'resolution': 720}}, 'languages': [{'name': 'French'}], 'customFormats': [],
     'customFormatScore': -100, 'approved': False, 'rejected': True, 'rejections': ['720p is not wanted in profile', 'Not enough seeders: 0. Minimum seeders: 1'], 'downloadAllowed': True},
]
MOVIE = {'id': 7, 'title': 'Movie', 'year': 2015, 'tmdbId': 101, 'imdbId': 'tt0000101', 'monitored': True, 'hasFile': True, 'qualityProfileId': 4,
         'movieFile': {'quality': {'quality': {'name': 'Bluray-1080p', 'resolution': 1080}}}}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def reply(self, code, obj):
        b = json.dumps(obj).encode(); self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def auth(self):
        if self.headers.get('X-Api-Key') != KEY: self.reply(401, {'error': 'Unauthorized'}); return False
        return True
    def do_GET(self):
        u = urllib.parse.urlparse(self.path); q = urllib.parse.parse_qs(u.query)
        if u.path == '/test/grabs': return self.reply(200, GRABS)
        if not self.auth(): return
        if u.path == '/api/v3/system/status': return self.reply(200, {'appName': 'Radarr', 'instanceName': 'Radarr', 'version': '5.14.0.9383'})
        if u.path == '/api/v3/movie': return self.reply(200, [MOVIE] if q.get('tmdbId', [''])[0] == '101' else [])
        if u.path == '/api/v3/movie/lookup/imdb': return self.reply(200, {'tmdbId': 101}) if q.get('imdbId', [''])[0] == 'tt0000101' else self.reply(404, {'message': 'NotFound'})
        if u.path == '/api/v3/qualityprofile/4': return self.reply(200, {'id': 4, 'name': 'UHD Bluray + WEB'})
        if u.path == '/api/v3/release': time.sleep(2)   # indexers are slow: lets tests see the wait, the status and closing early
        if u.path == '/api/v3/release': return self.reply(200, REL if q.get('movieId', [''])[0] == '7' else [])
        return self.reply(404, {'message': 'NotFound'})
    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        if not self.auth(): return
        n = int(self.headers.get('Content-Length') or 0); body = json.loads(self.rfile.read(n) or b'{}')
        if u.path == '/api/v3/release':
            if not any(r['guid'] == body.get('guid') for r in REL): return self.reply(404, {'message': "Couldn't find requested release in cache, cache timeout probably expired."})
            GRABS.append(body); return self.reply(200, {'guid': body.get('guid')})
        return self.reply(404, {'message': 'NotFound'})
http.server.ThreadingHTTPServer(('127.0.0.1', 7879), H).serve_forever()
