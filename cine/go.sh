# bash cine/go.sh "message" : sends the page and starts the jobs in cine/job.txt
cd ~/mauiza-ig; git add cine .github/workflows/cine.yml; git commit -qm "Cine reel: $1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_017WPwL1ZGku7p3i1ksBHxQa"; git push -q origin HEAD:ig-posts && git log -1 --format=%h
