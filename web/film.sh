# bash web/film.sh CLIP... : films clips one after the other (two at once starve the laptop)
cd ~/mauiza-ig/web; for a in "$@"; do s=$SECONDS; node cap.mjs $a; echo "$a $((SECONDS-s))s"; done
