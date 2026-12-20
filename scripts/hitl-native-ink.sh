#!/usr/bin/env bash
# Adapted from diagnosing-bugs/scripts/hitl-loop.template.sh. This is a named
# disposable diagnostic workflow; no sign-in, permissions or private input.
set -euo pipefail
step() {
  printf '\n>>> %s\n' "$1"
  read -r -p "    [Enter when done] " _
}
capture() {
  local var="$1" question="$2" answer
  printf '\n>>> %s\n' "$question"
  read -r -p "    > " answer
  printf -v "$var" '%s' "$answer"
}
python3 scripts/native-ink-two-apps.py --label ink10-hitl > /private/tmp/simple-live-card-reference/ink10-human-observer.log 2>&1 &
observer_pid=$!
step "在专用卡片对照 iOS18 窗口按住原版卡片3秒后松开；自动切换目标后，同样按住3秒并松开。"
capture RESULT "两处是否均有反馈、各触发一次，是否报错？"
wait "$observer_pid"
printf '\nRESULT=%s\n' "$RESULT"
