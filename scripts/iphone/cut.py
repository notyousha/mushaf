"""Serves the built app and one silent ten-minute recording whose connection breaks off after 45 seconds of sound, then
refuses for 15 seconds, then works again (scripts/iphone/cut.js). python3 cut.py <folder> <port>"""
import re, sys, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

FRAME = bytes([0xFF, 0xFB, 0x90, 0x64]) + bytes(413)  # MPEG 1 layer 3, 128 kbit/s, 44.1 kHz: 26.1 ms of silence
SOUND = FRAME * 23000
CUT = 45 * 16000
broke = 0.0


class Site(SimpleHTTPRequestHandler):
    def do_GET(self):
        global broke
        if self.path.endswith('/cut-new'):  # The app is opened twice: each time it begins whole.
            broke = 0.0
            return self.send_error(404)
        if '/cut.mp3' not in self.path:
            return super().do_GET()
        asked = re.match(r'bytes=(\d+)-(\d*)', self.headers.get('Range') or '')
        first = int(asked[1]) if asked else 0
        last = min(int(asked[2]) if asked and asked[2] else len(SOUND) - 1, len(SOUND) - 1)
        whole = broke and time.time() - broke > 15
        print('ASK', self.path, first, last, 'whole' if whole else 'cut', flush=True)
        self.close_connection = True
        if first >= CUT and not whole:
            broke = broke or time.time()
            return
        self.send_response(206 if asked else 200)
        self.send_header('Content-Type', 'audio/mpeg')
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Length', str(last - first + 1))
        if asked:
            self.send_header('Content-Range', f'bytes {first}-{last}/{len(SOUND)}')
        self.end_headers()
        end = last + 1 if whole or last < CUT else CUT
        try:
            # Twenty seconds at once and the rest no faster than it is heard: sent whole, it broke off before a sound was made.
            at = min(end, max(first, 20 * 16000)) if not whole else end
            self.wfile.write(SOUND[first:at])
            while at < end:
                time.sleep(0.25)
                self.wfile.write(SOUND[at:at + 4000])
                at += 4000
        except OSError:
            return
        if end <= last:
            broke = broke or time.time()

    def log_message(self, *_):
        pass


ThreadingHTTPServer(('', int(sys.argv[2])), partial(Site, directory=sys.argv[1])).serve_forever()
