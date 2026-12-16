import os
from pathlib import Path
import subprocess
import sys
import tempfile

launcher = Path(__file__).resolve().with_name('launch.py')
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    child = root / 'a b'
    child.mkdir()
    fake = root / 'pi'
    fake.write_text('#!/bin/sh\necho "$PI_CODING_AGENT_DIR:$#:$1"\n')
    fake.chmod(0o700)
    env = dict(os.environ, HOME=tmp, PATH=tmp + ':' + os.environ['PATH'])

    def run(*args, cwd=root, answer=None, check=True):
        cmd = [sys.executable, str(launcher), *args]
        if answer:
            import shlex
            cmd = ['script', '-qec', shlex.join(cmd), '/dev/null']
        return subprocess.run(cmd, cwd=cwd, env=env, input=answer or '', text=True,
                              capture_output=True, check=check, timeout=5)

    assert run(check=False).returncode != 0
    assert 'Not set' in run('profile-status').stdout
    assert f'{tmp}/.pi/agent:0:' in run(answer='1\n').stdout
    assert f'{tmp}/.pi/agent:0:' in run(cwd=child).stdout
    assert f'{tmp}/.pi/profiles/personal:1:a b' in run('personal', 'a b', cwd=child).stdout
    assert run('profile-status', cwd=child).stdout.startswith('work ')
    run('profile', cwd=child, answer='2\n')
    assert run('profile-status', cwd=child).stdout.startswith('personal ')
    assert run('profile-status').stdout.startswith('work ')
    assert run('work', '--agent-dir', tmp, check=False).returncode != 0
    print('Profile tests passed')
