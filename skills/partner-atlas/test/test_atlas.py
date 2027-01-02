import contextlib
import io
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, 'skills/partner-atlas/scripts')
import atlas


class ConnectionCheckTests(unittest.TestCase):
    def test_connection_check_reads_live_connection_metadata(self):
        output = io.StringIO()
        credential = {'access_token': 'not-a-real-token'}
        live = {'expires_at': 123, 'scopes': [{'module': 'atlas', 'actions': ['read']}],
                'user': {'display_name': '虚构验收账号'}, 'harness': 'WorkBuddy'}
        with patch.object(sys, 'argv', ['atlas.py', 'connection-check', '--need', 'atlas.read']), \
             patch.object(atlas, 'service_root', return_value='https://atlas.example'), \
             patch.object(atlas, 'require_connection', return_value=credential), \
             patch.object(atlas, 'send', return_value=live) as send, \
             contextlib.redirect_stdout(output):
            atlas.main()
        send.assert_called_once_with('https://atlas.example', 'GET', atlas.API + '/connection', token=credential['access_token'])
        self.assertIn('虚构验收账号', output.getvalue())
        self.assertNotIn(credential['access_token'], output.getvalue())

    def test_workspace_uses_bearer_and_no_cookie(self):
        credential = {'access_token': 'not-a-real-token'}
        with patch.object(sys, 'argv', ['atlas.py', 'workspace']), \
             patch.object(atlas, 'service_root', return_value='https://atlas.example'), \
             patch.object(atlas, 'require_connection', return_value=credential), \
             patch.object(atlas, 'send', return_value={'drafts': [], 'tasks': []}) as send, \
             contextlib.redirect_stdout(io.StringIO()):
            atlas.main()
        send.assert_called_once_with('https://atlas.example', 'GET', atlas.API + '/workspace', token=credential['access_token'])


if __name__ == '__main__':
    unittest.main()
