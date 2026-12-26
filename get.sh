# waits for the newest run of this branch, then brings its pictures and joins them
R=notyousha/mushaf; id=$(gh run list -R $R -w ig.yml -b ig-posts -L 1 --json databaseId --jq '.[0].databaseId')
until [ "$(gh run view $id -R $R --json status --jq .status)" = completed ]; do sleep 8; done
gh run view $id -R $R --json jobs --jq '.jobs[]|[.name,.conclusion,((.completedAt|fromdate)-(.startedAt|fromdate))]|@tsv'
rm -rf in; gh run download $id -R $R -D in; python join.py
