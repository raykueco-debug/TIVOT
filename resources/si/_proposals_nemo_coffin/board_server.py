import base64,json,os,time
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
os.chdir(os.path.dirname(os.path.abspath(__file__))); F='board_notes.json'
class H(SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
    def end_headers(s): s.send_header('Cache-Control','no-store'); super().end_headers()
    def out(s,b): s.send_response(200); s.send_header('Content-Type','application/json'); s.end_headers(); s.wfile.write(b)
    def do_GET(s):
        if s.path=='/api/load': return s.out(open(F,'rb').read() if os.path.exists(F) else b'{}')
        super().do_GET()
    def do_POST(s):
        if s.path!='/api/save' or s.headers.get('Origin') not in('http://127.0.0.1:8203',): return s.send_error(403)
        d=json.loads(s.rfile.read(int(s.headers['Content-Length'])))
        open('board_overlay.png','wb').write(base64.b64decode(d.pop('overlay').split(',')[1])); d['time']=time.strftime('%F %T')
        t=json.dumps(d,ensure_ascii=False).encode(); open(F+'.tmp','wb').write(t); os.replace(F+'.tmp',F)
        if d['submit']: open('board_submit.json','wb').write(t)
        s.out(b'{"ok":1}')
ThreadingHTTPServer(('127.0.0.1',8203),H).serve_forever()
