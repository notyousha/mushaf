"""Serves the built app to the simulator and keeps what the page reports (POST /log) in sim/log.txt."""
import http.server, time
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a): super().__init__(*a, directory='site')
    def do_POST(self):
        text = self.rfile.read(int(self.headers['content-length'])).decode()
        open('sim/log.txt', 'a').write(f'{time.time():.1f} {text}\n')
        self.send_response(204); self.end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('', int(__import__('os').environ.get('PORT', 4173))), H).serve_forever()
