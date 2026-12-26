# brings each finished part of the final frames once: bash radio/fetch.sh
cd ~/mauiza-ig/radio; mkdir -p s/f s/parts
for p in $(gh run view 51903645847 -R notyousha/mushaf --json jobs --jq '.jobs[]|select(.conclusion=="success")|.name|capture("\\((?<n>[0-9]+)\\)").n' 2>/dev/null); do
  [ -f s/parts/$p ] && continue
  rm -rf s/tmp; gh run download 51903645847 -R notyousha/mushaf -n radio-$p -D s/tmp && mv s/tmp/*.png s/f/ && touch s/parts/$p && echo part $p
done; ls s/f | wc -l; du -sh s/f | cut -f1
