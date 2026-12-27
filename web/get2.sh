# bash web/get.sh RUN DIR : waits for a cloud run and brings its pictures to s/web/DIR
cd ~/mauiza-ig; until [ "$(gh run view $1 -R notyousha/mushaf --json status --jq .status)" = completed ]; do sleep 15; done
gh run view $1 -R notyousha/mushaf --json jobs --jq '[.jobs[]|select(.conclusion!="success")|.name]'
rm -rf s/dl-$1; mkdir -p s/dl-$1 s/web/$2; gh run download $1 -R notyousha/mushaf -D s/dl-$1 && find s/dl-$1 -type f -exec mv -f {} s/web/$2/ \; ; ls s/web/$2 | wc -l
