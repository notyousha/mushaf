# bash sim.sh UDID GROUP... : each group's data is written, then its screens are walked and photographed.
U=$1; shift; mkdir -p out
for g in "$@"; do
  xcrun simctl ui "$U" appearance ${g%%-*}
  for p in seed go; do
    xcrun simctl terminate "$U" com.almauiza.quran 2>/dev/null || true
    : > out/$g-$p.txt
    SIMCTL_CHILD_START_JS="{const PHASE='$p',G='$g';$(cat sim.js)}" xcrun simctl launch --stdout="$PWD/out/$g-$p.txt" --stderr="$PWD/out/$g-$p.err" "$U" com.almauiza.quran
    n=0; for i in $(seq 1 1500); do
      c=$(grep -c "SHOT" out/$g-$p.txt || true)
      if [ "$c" -gt "$n" ]; then n=$((n+1)); f=$(grep "SHOT" out/$g-$p.txt | sed -n "${n}p" | sed 's/.*SHOT //' | tr -cd 'a-zA-Z0-9-'); xcrun simctl io "$U" screenshot --type=png "out/$f.png" >/dev/null 2>&1; echo "photo $f $(date +%T)"; fi
      grep -qE "END|SEEDED" out/$g-$p.txt && [ "$c" -le "$n" ] && break; sleep .4
    done
  done
  grep -h MISS out/$g-go.txt || true
done
