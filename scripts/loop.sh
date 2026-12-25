#!/usr/bin/env bash
# One run looks after the whole session: an update every 5 minutes, so it does not depend on GitHub's timer firing each time.
# scripts/update.mjs still decides whether an update is due and keeps to the daily cap.
START=${START:-540} END=${END:-1091} MAX=${MAX:-18600} GAP=${GAP:-300}   # 9am, 6:11pm, 5 h 10 min, 5 min

mel() { TZ=Australia/Melbourne date "$1"; }
mins() { echo $(( 10#$(mel +%H) * 60 + 10#$(mel +%M) )); }

once() {
  # Pick up any fix pushed since the last pass.
  git fetch -q --depth=1 origin main && git reset -q --hard FETCH_HEAD
  rm -rf live && mkdir live
  if git fetch -q --depth=1 origin live; then git show FETCH_HEAD:live.json > live/live.json || rm -f live/live.json; fi
  cp live/live.json /tmp/before.json 2>/dev/null || rm -f /tmp/before.json
  GITHUB_EVENT_NAME=$1 timeout 270 node scripts/update.mjs || { echo "::warning::That update failed. Trying again next time."; return 0; }
  [ -f live/live.json ] || return 0
  cmp -s /tmp/before.json live/live.json && return 0
  cp vercel.json live/
  ( cd live && git init -q -b live && git add live.json vercel.json &&
    git -c user.name='match-bot' -c user.email='actions@users.noreply.github.com' commit -qm 'Live update' &&
    git push -qf "$PUSH_URL" live ) && echo "$(mel +%H:%M) sent" || echo "::warning::Could not send that update."
}

main() {
  local began=$SECONDS event=$EVENT day m
  while :; do
    day=$(mel +%F) m=$(mins)
    if [ "$event" = workflow_dispatch ]; then once workflow_dispatch; event=loop
    elif [[ $day < 2026-12-26 || $day > 2026-12-30 ]] || [ "$m" -ge "$END" ]; then echo 'Finished for the day.'; return 0
    elif [ "$m" -ge "$START" ]; then once loop
    fi
    if [ $((SECONDS - began)) -ge "$MAX" ]; then
      echo 'Handing over to a fresh run.'
      [ -z "$NEXT" ] || curl -sf -X POST -H "Authorization: Bearer $GH_TOKEN" -d '{"ref":"main","inputs":{"handover":"true"}}' "$NEXT" || echo '::warning::Handover failed.'
      return 0
    fi
    sleep $(( GAP - $(date +%s) % GAP ))
  done
}
main; exit
