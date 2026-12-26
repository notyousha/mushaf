# the redrawn frames, each part once, into s/f2: bash radio/fetch2.sh [RUN]
cd ~/mauiza-ig/radio; R=${1:-51947497987}; mkdir -p s/f2 s/parts2
for p in $(gh run view $R -R notyousha/mushaf --json jobs --jq '.jobs[]|select(.conclusion=="success")|.name|capture("\\((?<n>[0-9]+)\\)").n' 2>/dev/null); do
  [ -f s/parts2/$R-$p ] && continue
  (rm -rf s/tmp$p; gh run download $R -R notyousha/mushaf -n radio-$p -D s/tmp$p && mv s/tmp$p/*.png s/f2/ && touch s/parts2/$R-$p; rm -rf s/tmp$p) & [ $(jobs -r | wc -l) -ge 3 ] && wait -n
done; wait; ls s/f2 | wc -l
