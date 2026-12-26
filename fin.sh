# brings each final as it lands; prints what is still being drawn
id=$(cat s/igid); mkdir -p final; for n in $(gh run view $id -R notyousha/mushaf --json jobs --jq '.jobs[]|select(.conclusion=="success")|.name' | tr -dc 'a-z0-9()\n' | sed 's/draw(//;s/)//'); do [ -d final/$n ] || gh run download $id -R notyousha/mushaf -n ig-$n -D final/$n; done
ls final | tr '\n' ' '; gh run view $id -R notyousha/mushaf --json jobs --jq '[.jobs[]|select(.status!="completed")|.name]|join(" ")'
