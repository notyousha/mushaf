R=notyousha/mushaf; id=$(gh run list -R $R -w film.yml -b ig-posts -L 1 --json databaseId --jq '.[0].databaseId')
until [ "$(gh run view $id -R $R --json status --jq .status)" = completed ]; do sleep 6; done
gh run view $id -R $R --json conclusion --jq .conclusion; rm -rf in/film; mkdir -p in/film; gh run download $id -R $R -D in/f0 && mv in/f0/*/*.png in/film/ && rm -rf in/f0; ls in/film | wc -l
