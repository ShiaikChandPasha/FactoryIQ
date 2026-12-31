"""FactoryIQ local demonstration API. Python standard library; no pip dependencies."""
import json
import sqlite3
import os
import hmac
import mimetypes
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get('FACTORYIQ_DB', str(ROOT / 'data' / 'factoryiq.db')))
KINDS = {
    'projects': ['name', 'customer', 'site', 'owner', 'stage', 'status', 'progress', 'due'],
    'production': ['name', 'customer', 'site', 'owner', 'status', 'progress', 'quantity', 'due'],
    'quality': ['name', 'customer', 'site', 'owner', 'status', 'severity', 'due'],
    'inventory': ['name', 'customer', 'site', 'owner', 'status', 'quantity', 'minimum', 'due'],
    'service': ['name', 'customer', 'site', 'owner', 'status', 'severity', 'due'],
    'documents': ['name', 'customer', 'site', 'owner', 'status', 'revision', 'due'],
}
MODULE_STATUSES = {
    'projects': ['On track', 'At risk', 'Delayed', 'Completed'],
    'production': ['Open', 'In progress', 'At risk', 'Delayed', 'Completed'],
    'quality': ['Open', 'In progress', 'Resolved'],
    'inventory': ['Available', 'Low stock'],
    'service': ['Open', 'In progress', 'Resolved'],
    'documents': ['In review', 'Approved'],
}

@contextmanager
def connect():
    con = sqlite3.connect(DB)
    con.row_factory = sqlite3.Row
    try:
        with con:
            yield con
    finally:
        con.close()

def initialize():
    DB.parent.mkdir(parents=True, exist_ok=True)
    with connect() as con:
        con.execute('CREATE TABLE IF NOT EXISTS records (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, payload TEXT NOT NULL)')
        con.execute('CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, message TEXT NOT NULL, created TEXT NOT NULL)')
        if con.execute('SELECT COUNT(*) FROM records').fetchone()[0]:
            return
        seeds = {
          'projects': [
            dict(name='AeroSense control module',customer='Aero Dynamics',site='Bengaluru',owner='Priya Sharma',stage='Production',status='On track',progress=78,due='2027-01-18'),
            dict(name='EV power management unit',customer='Volt Mobility',site='Pune',owner='Arjun Mehta',stage='NPI',status='At risk',progress=54,due='2027-01-12'),
            dict(name='Precision drive assembly',customer='Apex Industries',site='Chennai',owner='Neha Rao',stage='Production',status='On track',progress=92,due='2027-01-08'),
            dict(name='MedTech sensor platform',customer='Nova Medical',site='Bengaluru',owner='Rahul Nair',stage='R&D',status='On track',progress=32,due='2027-02-14'),
            dict(name='Industrial gateway v2',customer='Apex Industries',site='Pune',owner='Priya Sharma',stage='NPI',status='Delayed',progress=66,due='2027-01-06'),
            dict(name='Optical inspection unit',customer='Aero Dynamics',site='Chennai',owner='Neha Rao',stage='Production',status='Completed',progress=100,due='2026-12-28')],
          'production': [dict(name='WO-2048 · AeroSense batch A',customer='Aero Dynamics',site='Bengaluru',owner='Line A-01',status='In progress',progress=82,quantity=1200,due='2027-01-04'),dict(name='WO-2049 · EV controller PCB',customer='Volt Mobility',site='Pune',owner='Line B-02',status='At risk',progress=48,quantity=850,due='2027-01-06'),dict(name='WO-2050 · Drive final assembly',customer='Apex Industries',site='Chennai',owner='Line C-01',status='In progress',progress=65,quantity=600,due='2027-01-07'),dict(name='WO-2051 · Sensor pilot run',customer='Nova Medical',site='Bengaluru',owner='Line A-03',status='Completed',progress=100,quantity=150,due='2026-12-30')],
          'quality': [dict(name='NCR-042 · Solder joint inspection',customer='Volt Mobility',site='Pune',owner='Neha Rao',status='Open',severity='High',due='2027-01-03'),dict(name='CAPA-018 · Calibration deviation',customer='Aero Dynamics',site='Bengaluru',owner='Rahul Nair',status='In progress',severity='Medium',due='2027-01-09'),dict(name='AUD-012 · Process documentation',customer='Apex Industries',site='Chennai',owner='Priya Sharma',status='Resolved',severity='Low',due='2026-12-29')],
          'inventory': [dict(name='STM32 microcontroller',customer='Volt Mobility',site='Pune',owner='Silicon Supply Co.',status='Low stock',quantity=240,minimum=500,due='2027-01-05'),dict(name='Precision aluminum housing',customer='Aero Dynamics',site='Bengaluru',owner='Metalcraft Ltd.',status='Available',quantity=1840,minimum=600,due='2027-01-08'),dict(name='Optical sensor assembly',customer='Nova Medical',site='Bengaluru',owner='Optix Components',status='Available',quantity=720,minimum=200,due='2027-01-11'),dict(name='Industrial connector 24-pin',customer='Apex Industries',site='Chennai',owner='ConnectPro',status='Low stock',quantity=85,minimum=150,due='2027-01-04')],
          'service': [dict(name='RMA-108 · Gateway intermittent reset',customer='Apex Industries',site='Pune',owner='Arjun Mehta',status='Open',severity='High',due='2027-01-04'),dict(name='RMA-109 · Sensor recalibration',customer='Nova Medical',site='Bengaluru',owner='Rahul Nair',status='In progress',severity='Low',due='2027-01-08')],
          'documents': [dict(name='AeroSense · manufacturing specification',customer='Aero Dynamics',site='Bengaluru',owner='Priya Sharma',status='Approved',revision='Rev 3.2',due='2027-06-30'),dict(name='EV controller · validation plan',customer='Volt Mobility',site='Pune',owner='Neha Rao',status='In review',revision='Rev 1.4',due='2027-02-28'),dict(name='ISO 9001 · certification register',customer='Internal',site='Chennai',owner='Rahul Nair',status='Approved',revision='Rev 2.0',due='2027-09-30')]
        }
        for kind, records in seeds.items():
            for record in records:
                con.execute('INSERT INTO records(kind,payload) VALUES (?,?)', (kind,json.dumps(record)))
        con.execute('INSERT INTO activity(message,created) VALUES (?,?)', ('Demo workspace initialized with sample manufacturing records', now()))

def now():
    return datetime.now(timezone.utc).isoformat()

class Handler(BaseHTTPRequestHandler):
    def authorized(self):
        token = os.environ.get('FACTORYIQ_TOKEN')
        if token and not hmac.compare_digest(self.headers.get('Authorization', ''), 'Bearer ' + token):
            self.respond(401, {'error':'Access token required'})
            return False
        return True

    def respond(self, status, data, content_type='application/json'):
        body = json.dumps(data).encode() if content_type == 'application/json' else data.encode()
        self.send_response(status)
        self.send_header('Content-Type', content_type + '; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == '/api/health':
            return self.respond(200, {'status':'ok'})
        if not path.startswith('/api/') and os.environ.get('FACTORYIQ_SERVE_WEB') == '1':
            root = (ROOT / 'dist').resolve()
            file = (root / path.lstrip('/')).resolve()
            if not file.is_relative_to(root):
                return self.respond(404, {'error':'Not found'})
            if not file.is_file():
                file = root / 'index.html'
            if not file.is_file():
                return self.respond(404, {'error':'Frontend not built'})
            body = file.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', mimetypes.guess_type(file.name)[0] or 'application/octet-stream')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            return self.wfile.write(body)
        if not self.authorized():
            return
        if path != '/api/workspace':
            return self.respond(404, {'error':'Not found'})
        with connect() as con:
            result = {kind:[] for kind in KINDS}
            for row in con.execute('SELECT * FROM records ORDER BY id'):
                result[row['kind']].append({'id':row['id'], **json.loads(row['payload'])})
            result['activity'] = [dict(row) for row in con.execute('SELECT * FROM activity ORDER BY id DESC LIMIT 30')]
        self.respond(200, result)

    def do_POST(self):
        self.save(False)

    def do_PUT(self):
        self.save(True)

    def save(self, update):
        if not self.authorized():
            return
        parts = urlparse(self.path).path.strip('/').split('/')
        if len(parts) != (3 if update else 2) or parts[0] != 'api' or parts[1] not in KINDS:
            return self.respond(404, {'error':'Not found'})
        kind = parts[1]
        try:
            length = int(self.headers.get('Content-Length',0))
            if not 0 < length <= 20000:
                raise ValueError('Invalid request size')
            incoming = json.loads(self.rfile.read(length))
            record = {key:incoming.get(key,'') for key in KINDS[kind]}
            for key, value in record.items():
                if key in ('progress','quantity','minimum'):
                    record[key] = int(value)
                    if record[key] < 0 or (key == 'progress' and record[key] > 100):
                        raise ValueError('Numeric values are outside the allowed range')
                elif not isinstance(value, str) or len(value) > 200:
                    raise ValueError('Text fields must be at most 200 characters')
            if not record['name'].strip() or not record['customer'].strip():
                raise ValueError('Name and customer are required')
            if record['status'] not in MODULE_STATUSES[kind]:
                raise ValueError('Invalid status')
            if kind == 'inventory':
                record['status'] = 'Low stock' if record['quantity'] < record['minimum'] else 'Available'
            if kind == 'projects' and record['stage'] not in ['R&D', 'NPI', 'Production']:
                raise ValueError('Invalid lifecycle stage')
            if kind in ('quality', 'service') and record['severity'] not in ['Low', 'Medium', 'High']:
                raise ValueError('Invalid severity')
            if record['due']:
                datetime.strptime(record['due'], '%Y-%m-%d')
            with connect() as con:
                if update:
                    record_id = int(parts[2])
                    cur = con.execute('UPDATE records SET payload=? WHERE id=? AND kind=?',(json.dumps(record),record_id,kind))
                    if cur.rowcount == 0:
                        return self.respond(404, {'error':'Record not found'})
                else:
                    record_id = con.execute('INSERT INTO records(kind,payload) VALUES (?,?)',(kind,json.dumps(record))).lastrowid
                con.execute('INSERT INTO activity(message,created) VALUES (?,?)', (f'{"Updated" if update else "Created"} {record["name"]}',now()))
            self.respond(200 if update else 201, {'id':record_id, **record})
        except (ValueError, TypeError, AttributeError) as error:
            self.respond(400, {'error':str(error)})

if __name__ == '__main__':
    initialize()
    host = '0.0.0.0' if os.environ.get('PORT') else '127.0.0.1'
    port = int(os.environ.get('PORT', '8000'))
    server = ThreadingHTTPServer((host,port),Handler)
    print(f'FactoryIQ API running on port {port}', flush=True)
    server.serve_forever()
