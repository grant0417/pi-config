# pi-config

My Pi launcher and home for shared extensions. Requires Pi on PATH and Python 3.9+.

Clone into `~/Documents/pi-config` and add to your interactive shell config:

```sh
pi() { python3 "$HOME/Documents/pi-config/launch.py" "$@"; }
```

| Command | Behavior |
| --- | --- |
| `pi` | Ask once in a new folder, then launch automatically. The nearest saved ancestor wins. |
| `pi profile` | Set or replace the choice here without launching. |
| `pi profile-status` | Show the saved choice and where it came from. |
| `pi personal -c` | Continue in Personal once, leaving the saved choice alone. |
| `pi work` | Launch Work once. |
| `command pi` | Bypass the shell function. |

Work uses the existing `~/.pi/agent`. Personal starts clean under `~/.pi/profiles/personal`; use `/login` there. Configure favorites in each profile with `/scoped-models`, save with Ctrl+S, then use Ctrl+L to pick or Ctrl+P to cycle.

Folder choices live in `~/.pi/profile-folders.json`, never in a project. A choice applies to all descendants, so avoid selecting your home directory unless you intend a broad default. Noninteractive calls through the function require a saved or explicit profile. Scripts invoking the Pi binary directly are unchanged.

Profiles separate Pi's stored logins, settings and default session directories. They are not sandboxes: environment credentials, project settings, explicit session paths and filesystem access can cross profiles.

## Extensions

Keep reusable source in `extensions/`. To enable an extension, link its file into the desired profile's `extensions/` directory. Do not commit credentials, session logs, private instructions or live configuration.

Run `python3 test_launch.py` to test against a fake Pi in a temporary home.
