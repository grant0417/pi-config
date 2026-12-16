"""Profile routing for interactive shells. The real pi stays on PATH."""
import json
import os
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile

ROOT = Path.home() / '.pi'
PROFILES = {'work': ROOT / 'agent', 'personal': ROOT / 'profiles/personal'}
MAP = ROOT / 'profile-folders.json'


def remember(cwd):
    print(f'Pi profile for {str(cwd)!r} and its subfolders:', file=sys.stderr)
    print('  1  Work\n  2  Personal', file=sys.stderr)
    try:
        answer = input('Remember [1/2] (Enter to cancel): ').strip().lower()
    except (EOFError, KeyboardInterrupt):
        raise SystemExit(130)
    choice = {'1': 'work', 'w': 'work', '2': 'personal', 'p': 'personal'}.get(answer, answer)
    if choice not in PROFILES:
        raise SystemExit('No profile saved.')
    folders = json.loads(MAP.read_text()) if MAP.exists() else {}
    folders[str(cwd)] = choice
    ROOT.mkdir(mode=0o700, exist_ok=True)
    with NamedTemporaryFile('w', dir=ROOT, delete=False) as temp:
        json.dump(folders, temp, indent=2, sort_keys=True)
        temp.write('\n')
    os.replace(temp.name, MAP)
    return choice


def launch(args):
    first = args[0] if args else None
    terminal = sys.stdin.isatty() and sys.stdout.isatty()
    custom_dir = any(a == '--agent-dir' or a.startswith('--agent-dir=') for a in args)
    if first in PROFILES:
        if custom_dir:
            raise SystemExit('Do not combine --agent-dir with a profile.')
        choice = args.pop(0)
    elif first == 'profile':
        if not terminal:
            raise SystemExit('Profile selection needs a terminal.')
        remember(Path.cwd())
        return
    elif custom_dir or first in ('--version', '-v', '--help', '-h'):
        os.execvp('pi', ['pi', *args])
    else:
        cwd = Path.cwd()
        folders = json.loads(MAP.read_text()) if MAP.exists() else {}
        match = next((p for p in (cwd, *cwd.parents) if str(p) in folders), None)
        choice = folders[str(match)] if match else None
        if first == 'profile-status':
            print(f'{choice} (from {str(match)!r})' if match else 'Not set')
            return
        if not choice:
            if not terminal or any(a in ('-p', '--print', '--mode') for a in args):
                raise SystemExit('No folder profile. Run pi profile or use pi work / pi personal.')
            choice = remember(cwd)

    directory = PROFILES[choice]
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.environ['PI_CODING_AGENT_DIR'] = str(directory)
    os.environ.pop('PI_CODING_AGENT_SESSION_DIR', None)
    if terminal:
        print(f'Pi · {choice}', file=sys.stderr)
    os.execvp('pi', ['pi', *args])


if __name__ == '__main__':
    launch(sys.argv[1:])
