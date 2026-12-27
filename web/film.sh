# bash web/film.sh CLIP... : films clips one after the other (two at once starve the laptop); a clip that fails is tried again
cd ~/mauiza-ig/web; for a in "$@"; do for t in 1 2 3; do s=$SECONDS; if node cap.mjs $a; then echo "$a $((SECONDS-s))s"; break; fi; done; done
