#!/usr/bin/env bash
# Aligns every Makkah and Madinah Taraweeh year, then every studio reciter, one
# align.yml run at a time (8 runners each; each run commits its own file).
#
# Light on the laptop: it only plans (stdlib Python), dispatches and polls gh.
# Re-runnable: a recitation whose committed file already covers everything
# alignable plans no shards and is skipped, as is a published (QUL) set.
#
#   start:  bash -o igncr scripts/align/campaign.sh   (igncr: a Windows checkout
#           gives this file CRLF). Detached, from PowerShell:
#           Start-Process 'C:\Program Files\Git\bin\bash.exe' -WindowStyle Hidden
#             -ArgumentList '-o','igncr','C:/Users/yoush/mushaf/scripts/align/campaign.sh'
#   watch:  tail -f "$CLAUDE_JOB_DIR/tmp/align-campaign.log"
#   stop:   touch "$CLAUDE_JOB_DIR/tmp/align-campaign.stop"   (after the current run)
#           or kill "$(cat "$CLAUDE_JOB_DIR/tmp/align-campaign.pid")"   (now; the
#           run in flight still finishes and commits on GitHub)
set -u
REPO=${REPO:-C:/Users/yoush/mushaf}
GH_REPO=notyousha/mushaf
DIR=${CLAUDE_JOB_DIR:-C:/Users/yoush/.claude/jobs/d547b99a}/tmp
LOG=$DIR/align-campaign.log
STOP=$DIR/align-campaign.stop
WT=$DIR/align-wt
mkdir -p "$DIR"
echo $$ > "$DIR/align-campaign.pid"
rm -f "$STOP"
log() { echo "$(date '+%F %T') $*" >> "$LOG"; }

# A sparse, detached checkout of origin/rebuild: plans read the committed
# files, and the working tree another session is editing is never touched.
if [ ! -e "$WT/.git" ]; then
  git -C "$REPO" worktree add --no-checkout --detach "$WT" >/dev/null 2>&1
  git -C "$WT" sparse-checkout set data scripts/align
fi
refresh() {
  git -C "$REPO" fetch -q origin rebuild &&
    git -C "$WT" checkout -q --detach origin/rebuild &&
    rm -rf "$WT/.cache"
}

wait_run() {
  local st
  while :; do
    st=$(gh run view "$1" -R "$GH_REPO" --json status,conclusion -q '.status + " " + .conclusion' 2>/dev/null)
    case "$st" in "completed "*) echo "${st#completed }"; return ;; esac
    sleep 60
  done
}

log "campaign start (pid $$)"
# A run left over from an earlier driver finishes first.
for rid in $(gh run list -R "$GH_REPO" -w align.yml -L 20 --json databaseId,status -q '.[] | select(.status != "completed") | .databaseId'); do
  log "waiting for run $rid already in flight"
  wait_run "$rid" >/dev/null
done

refresh || { log "git fetch failed"; exit 1; }
IDS=$(cd "$WT" && python -c "
import json
m = json.load(open('data/mosque-years.json', encoding='utf-8'))['mosques']
c = json.load(open('data/catalog.json', encoding='utf-8'))['reciters']
print(' '.join([f'haram-{r[\"year\"]}' for r in m['makkah']] + [f'nabawi-{r[\"year\"]}' for r in m['madinah']] + [r['id'] for r in c]))
")
log "queue: $(echo $IDS | wc -w) recitations"

fails=0
for id in $IDS; do
  if [ -e "$STOP" ]; then log "stop file found, stopping"; break; fi
  refresh || { log "$id: git fetch failed, skipping this pass"; continue; }
  plan=$(cd "$WT" && python scripts/align/build.py "$id" auto all --plan 8 2>&1)
  if [ $? -ne 0 ]; then log "$id: skipped ($(echo "$plan" | tail -1))"; continue; fi
  if [ "$plan" = "[]" ]; then log "$id: covered, skipped"; continue; fi
  n=$(echo "$plan" | grep -o '"shard"' | wc -l)
  out=$(gh workflow run align.yml -R "$GH_REPO" --ref rebuild -f reciter="$id" -f surahs=all -f shards=8 2>&1)
  rid=$(echo "$out" | grep -o 'runs/[0-9]*' | cut -d/ -f2)
  if [ -z "$rid" ]; then log "$id: dispatch failed: $out"; fails=$((fails + 1)); continue; fi
  log "$id: run $rid dispatched, $n shards"
  t0=$(date +%s)
  result=$(wait_run "$rid")
  mins=$(( ($(date +%s) - t0) / 60 ))
  merge=$(gh run view "$rid" -R "$GH_REPO" --json jobs -q '.jobs[] | select(.name == "merge") | .databaseId')
  summary=$( [ -n "$merge" ] && gh run view -R "$GH_REPO" --job "$merge" --log 2>/dev/null |
    grep -oE '(aligned [0-9]+ surahs.*|FAILED [0-9]+: .{0,80}|recorded [0-9]+ refused.*|wrote data/.*)' | head -12)
  log "$id: run $rid $result in ${mins} min"
  [ -n "$summary" ] && echo "$summary" | sed 's/^/    /' >> "$LOG"
  if [ "$result" = success ]; then fails=0; else fails=$((fails + 1)); fi
  # Something systematic is wrong; stop rather than burn through the queue.
  if [ $fails -ge 3 ]; then log "three runs in a row failed, stopping"; break; fi
done
log "campaign end"
rm -f "$DIR/align-campaign.pid"
