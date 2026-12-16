# pi-config

My Pi launcher and home for shared extensions. Requires Zsh and Pi on PATH.

Clone into `~/Documents/pi-config` and add to your interactive shell config:

```sh
source "$HOME/Documents/pi-config/pi.zsh"
```

| Command | Behavior |
| --- | --- |
| `pi` | Ask once in a new folder, then launch automatically. The nearest saved ancestor wins. |
| `pi profile` | Set or replace the choice here without launching. |
| `pi profile-status` | Show the saved choice and where it came from. |
| `pi personal -c` | Continue in Personal once, leaving the saved choice alone. |
| `pi work` | Launch Work once. |
| `command pi` | Bypass the shell function. |

Work uses the existing `~/.pi/agent`. Personal starts clean under `~/.pi/profiles/personal`; use `/login` there. Pi's built-in `/scoped-models`, Ctrl+L and Ctrl+P remain independent of the picker below.

Folder choices live in `~/.pi/profile-folders/`, never in a project. A choice applies to all descendants, so avoid selecting your home directory unless you intend a broad default. Noninteractive calls through the function require a saved or explicit profile. Scripts invoking the Pi binary directly are unchanged.

Profiles separate Pi's stored logins, settings and default session directories. They are not sandboxes: environment credentials, project settings, explicit session paths and filesystem access can cross profiles.

## Vertex AI (optional)

Put a Google Cloud project ID on one line in `~/.pi/agent/vertex-project` for Work or `~/.pi/profiles/personal/vertex-project` for Personal. The launcher sets the project, quota project and global location for that Pi process and its children, and unsets `GOOGLE_CLOUD_API_KEY` to use Application Default Credentials. Run `gcloud auth application-default login` if needed. The launcher does not change the active gcloud configuration.

## Model picker

From the repo root, link the extension once and run `/reload` in any open sessions:

```sh
for dir in ~/.pi/agent ~/.pi/profiles/personal; do
  mkdir -p "$dir/extensions"
  ln -s "$PWD/extensions/picker.ts" "$dir/extensions/picker.ts"
done
```

Open **Alt+M** or `/pick`. Type to search all available models by provider, name or ID, or start with `/pick opus`. Use arrows to move, Enter to expand a provider or switch models, Tab to toggle a favorite, and Esc to close. **Alt+N** cycles available favorites in the order you pinned them.

The footer shows the profile. Stars and the last five distinct model selections are stored as IDs in that profile's `model-picker.json`. Model switches apply to the session, not the startup default. Search includes models outside Pi's cycling scope.

Run `zsh -f test-picker.zsh` with tmux and Pi to exercise the picker offline using temporary profiles and a placeholder key.

## Extensions

Keep reusable source in `extensions/`. To enable an extension, link its file into the desired profile's `extensions/` directory. Do not commit credentials, session logs, private instructions or live configuration.

Run `zsh -f test.zsh` (requires util-linux `script`) to test against a fake Pi in a temporary home.
