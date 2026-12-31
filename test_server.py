import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from http.server import ThreadingHTTPServer
import server


class WorkspaceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        server.DB = Path(cls.temp.name) / 'test.db'
        server.initialize()
        cls.http = ThreadingHTTPServer(('127.0.0.1', 0), server.Handler)
        cls.url = f'http://127.0.0.1:{cls.http.server_port}'
        cls.thread = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.http.server_close()
        cls.thread.join()
        cls.temp.cleanup()

    def request(self, path, payload=None, method=None):
        req = urllib.request.Request(self.url + path, data=json.dumps(payload).encode() if payload is not None else None, method=method, headers={'Content-Type':'application/json'})
        with urllib.request.urlopen(req) as response:
            return response.status, json.load(response)

    def record(self):
        return dict(name='Integration test project', customer='Test customer', site='Pune', owner='Tester', stage='NPI', status='On track', progress=25, due='2027-02-01')

    def test_create_update_persistence_and_history(self):
        status, record = self.request('/api/projects', self.record(), 'POST')
        self.assertEqual(status, 201)
        record['progress'] = 75
        record['status'] = 'At risk'
        self.request(f'/api/projects/{record["id"]}', record, 'PUT')
        server.initialize()  # A restart must not replace user data with seeds.
        _, workspace = self.request('/api/workspace')
        saved = next(r for r in workspace['projects'] if r['id'] == record['id'])
        self.assertEqual(saved['progress'], 75)
        self.assertEqual(saved['status'], 'At risk')
        self.assertEqual(workspace['activity'][0]['message'], 'Updated Integration test project')

    def test_invalid_progress_is_rejected(self):
        record = self.record()
        record['progress'] = 101
        with self.assertRaises(urllib.error.HTTPError) as error:
            self.request('/api/projects', record, 'POST')
        self.assertEqual(error.exception.code, 400)
        error.exception.close()

    def test_missing_name_is_rejected(self):
        record = self.record()
        record['name'] = '  '
        with self.assertRaises(urllib.error.HTTPError) as error:
            self.request('/api/projects', record, 'POST')
        self.assertEqual(error.exception.code, 400)
        error.exception.close()

    def test_unknown_record_returns_not_found(self):
        with self.assertRaises(urllib.error.HTTPError) as error:
            self.request('/api/projects/999999', self.record(), 'PUT')
        self.assertEqual(error.exception.code, 404)
        error.exception.close()

    def test_all_modules_seeded(self):
        _, workspace = self.request('/api/workspace')
        for kind in server.KINDS:
            self.assertGreater(len(workspace[kind]), 0)

    def test_status_must_match_module(self):
        record = self.record()
        record['status'] = 'Low stock'
        with self.assertRaises(urllib.error.HTTPError) as error:
            self.request('/api/projects', record, 'POST')
        self.assertEqual(error.exception.code, 400)
        error.exception.close()

    def test_inventory_status_derived_from_stock(self):
        record = dict(name='Test material', customer='Demo', site='Pune', owner='Supplier', status='Available', quantity=5, minimum=10, due='2027-02-01')
        _, created = self.request('/api/inventory', record, 'POST')
        self.assertEqual(created['status'], 'Low stock')
        created['quantity'] = 20
        _, updated = self.request(f'/api/inventory/{created["id"]}', created, 'PUT')
        self.assertEqual(updated['status'], 'Available')


if __name__ == '__main__':
    unittest.main()
