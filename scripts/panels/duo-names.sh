# Run among the bare screens: the Duo's pictures by the names wide.js asks for. Its first display is the inner one.
for f in duo-*-closed-2.png; do [ -e "$f" ] && n=${f#duo-} && mv "$f" "duoc-${n%-closed-2.png}.png"; done
for f in duo-*-up-1.png; do [ -e "$f" ] && n=${f#duo-} && mv "$f" "duos-${n%-up-1.png}.png"; done
for f in duo-*-side-1.png; do [ -e "$f" ] && n=${f#duo-} && mv "$f" "duo-${n%-side-1.png}.png"; done
rm -f duo-*-closed-*.png duo-*-up-*.png duo-*-side-*.png
