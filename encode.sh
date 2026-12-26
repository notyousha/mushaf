# film + sound: a 4K master and Instagram's own 1080 by 1920
FF="C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"; O="$HOME/Downloads/Al-Mauiza Instagram/3 - Glass logo reel"
C="-c:v libx264 -preset medium -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 320k -movflags +faststart -shortest"; B="scale=out_color_matrix=bt709:out_range=tv"
"$FF" -v error -y -framerate 60 -i s/film/%04d.png -i out/glass.wav -vf "scale=1080:1920:flags=lanczos:out_color_matrix=bt709:out_range=tv" -crf 12 $C "$O/Al-Mauiza glass logo - upload this (1080x1920).mp4"
"$FF" -v error -y -framerate 60 -threads 2 -i s/film/%04d.png -i out/glass.wav -vf "$B" -crf 14 -threads 2 $C "$O/Al-Mauiza glass logo - 4K master (2160x3840).mp4"
ls -la "$O"
