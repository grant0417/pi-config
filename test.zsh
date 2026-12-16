#!/usr/bin/env zsh
emulate -LR zsh
set -eu
export LAUNCHER=${0:A:h}/pi.zsh
source "$LAUNCHER"
sandbox=$(mktemp -d)
trap 'rm -rf -- "$sandbox"' EXIT
export HOME=$sandbox
export PATH=$HOME:$PATH
cd "$HOME"
mkdir -p 'a b/profile'
print -r -- '#!/bin/sh
echo "$PI_CODING_AGENT_DIR:$#:$1"' > pi
chmod +x pi
rehash
[[ $(whence -p pi) == $HOME/pi ]]

# util-linux script gives the picker a terminal without starting real Pi.
pick() {
  print -r -- "$1" | script -qec 'zsh -fc '\''source "$LAUNCHER"; pi "$@"'\'' -- '"${2:-}" /dev/null
}

[[ $(pi profile-status) == 'Not set' ]]
if pi </dev/null 2>/dev/null; then exit 1; fi
[[ $(pick 1) == *"$HOME/.pi/agent:0:"* ]]
cd 'a b/profile'
[[ $(pi) == "$HOME/.pi/agent:0:" ]]
[[ $(pi personal 'a b') == "$HOME/.pi/profiles/personal:1:a b" ]]
[[ $(pi profile-status) == work* ]]
pick 2 profile >/dev/null
[[ $(pi profile-status) == personal* ]]
[[ $(pi work) == "$HOME/.pi/agent:0:" ]]
[[ $(pi) == "$HOME/.pi/profiles/personal:0:" ]]
cd "$HOME"
[[ $(pi profile-status) == work* ]]
if pi work --agent-dir test 2>/dev/null; then exit 1; fi
print 'Profile tests passed'
