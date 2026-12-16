#!/usr/bin/env zsh
# Exercise real Pi in a temporary home, offline and without sending prompts.
emulate -LR zsh
set -eu
sandbox=$(mktemp -d)
function mux() { tmux -S "$sandbox/socket" -f /dev/null "$@"; }
trap 'mux kill-server 2>/dev/null || true; rm -rf -- "$sandbox"' EXIT
function expect_text() {
  local screen
  repeat 100; do
    screen=$(mux capture-pane -p)
    [[ $screen == *"$1"* ]] && return 0
    sleep 0.05
  done
  print -ru2 -- "Missing: $1\n$screen"
  return 1
}

for dir in agent profiles/personal; do
  mkdir -p "$sandbox/.pi/$dir/extensions"
  ln -s "${0:A:h}/extensions/picker.ts" "$sandbox/.pi/$dir/extensions/"
done
function start() {
  mux new-session -d -x 80 -y 26 -c "$sandbox" \
    env -i PATH="$PATH" TERM=screen-256color HOME="$sandbox" OPENAI_API_KEY=placeholder \
    PI_CODING_AGENT_DIR="$sandbox/.pi/$1" pi -na --offline --no-session --no-mcp --model openai/gpt-6.3-astra
}
start agent
expect_text 'Work Alt+M'
mux send-keys Escape m
expect_text 'Models · Work'
mux send-keys '6.2 sol' Tab
expect_text '★  GPT-6.2 Sol'
mux send-keys Enter
expect_text 'Using openai/gpt-6.2-sol'
mux send-keys Escape m
expect_text 'Recent · openai'
expect_text '★● GPT-6.2 Sol'
mux send-keys Escape
sleep 0.2
mux send-keys '/pick 6.3 astra' Enter
expect_text '> 6.3 astra'
mux send-keys Enter
expect_text 'Using openai/gpt-6.3-astra'
mux send-keys Escape n
expect_text 'gpt-6.2-sol •'
start profiles/personal
expect_text 'Personal Alt+M'
mux send-keys Escape m
expect_text 'Models · Personal'
[[ $(mux capture-pane -p) != *'★  GPT-6.2 Sol'* ]]
print 'Picker tests passed'
