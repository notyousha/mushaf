# bash cine/join4k.sh tail N | film : lays the glass logo's film into part N (lighter of the two wins), or joins the parts without re-encoding and adds the sound
cd ~/mauiza-ig; FF="C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"; D=s/cine/f2; F0=3654
if [ "$1" = tail ]; then K=$2; P=$(printf %05d $K)
  if [ $K -lt $F0 ]; then IN="-framerate 60 -start_number 0 -i s/film/%04d.png"; PAD="tpad=start=$((F0-K)):start_mode=add:color=black:stop_mode=clone:stop=400"; else S=$((K-F0)); [ $S -gt 246 ] && S=246; IN="-framerate 60 -start_number $S -i s/film/%04d.png"; PAD="tpad=stop_mode=clone:stop=400"; fi
  "$FF" -v error -y -threads 2 -i $D/$P.mp4 $IN -filter_complex "[0]scale=in_color_matrix=bt709:in_range=tv,format=gbrp[a];[1]scale=1440:2560:flags=lanczos,format=gbrp,$PAD[b];[a][b]blend=all_mode=lighten:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -frames:v 180 -r 60 -c:v libx264 -preset medium -threads 3 -crf 11 -profile:v high -g 60 -bf 2 -color_primaries bt709 -color_trc bt709 -colorspace bt709 $D/$P-g.mp4 && ls -la $D/$P-g.mp4
else
  for k in $(seq 0 180 3960); do p=$(printf %05d $k); [ $k -ge 3600 ] && p=$p-g; [ -f $D/$p.mp4 ] || { echo missing $p; exit 1; }; echo "file '$p.mp4'"; done > $D/list.txt
  "$FF" -v error -y -f concat -safe 0 -i $D/list.txt -i s/cine/mix.wav -map 0:v -map 1:a -c:v copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 -c:a aac -b:a 320k -movflags +faststart -shortest s/cine/reel-2k.mp4 && ls -la s/cine/reel-2k.mp4
fi
