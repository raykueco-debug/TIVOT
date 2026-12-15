"""敵人審閱頁的小伺服器（port 8135）：看圖＋把「提交」的意見寫進 resources/enemy/_review/<名>.json。
只聽本機；POST 只收 /__save/resources/enemy/_review/<英數底線>.json。"""
import functools, http.server, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_POST(self):
        m = re.fullmatch(r'/__save/(resources/enemy/_review/\w+\.json)', self.path)
        if not m: return self.send_error(403)
        with open(os.path.join(ROOT, m.group(1)), 'wb') as f: f.write(self.rfile.read(int(self.headers.get('Content-Length') or 0)))
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
http.server.ThreadingHTTPServer(('127.0.0.1', 8135), functools.partial(H, directory=ROOT)).serve_forever()
