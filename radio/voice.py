# Surah Ar-Rahman 1 to 9, whole and in order, four sheikhs, four dated tapes. No effect touches a voice: only level.
import subprocess as P, numpy as np, os
from scipy.io import wavfile
FF="C:/Users/yoush/AppData/Local/Programs/Python/Python312/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe"; RAW=os.path.expanduser('~/mauiza-radio/raw/')
CUT=[('m1408',3.05,12.60),('a1410',12.80,19.72),('m1414',27.80,36.44),('m1416',22.10,29.90)]; START=1.10; SR=48000; LEN=42
def lufs(x):
    wavfile.write('s/t.wav',SR,x.astype(np.float32)); t=P.run([FF,'-i','s/t.wav','-af','ebur128','-f','null','-'],capture_output=True,text=True,errors='ignore').stderr
    return float(t.split('I:')[-1].split('LUFS')[0])
def build():
    out=np.zeros((LEN*SR,2),np.float32); t=START; T=[]
    for n,a,b in CUT:
        x=np.frombuffer(P.run([FF,'-v','error','-ss',str(a),'-t',str(b-a),'-i',RAW+n+'.mp3','-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32).reshape(-1,2).copy()
        g=10**((-15.5-lufs(x))/20); x*=g; f=int(.05*SR); r=np.linspace(0,1,f)[:,None]; x[:f]*=r; x[-f:]*=r[::-1]
        i=int(t*SR); out[i:i+len(x)]+=x; T.append((n,round(t,2),round(t+len(x)/SR,2),round(20*np.log10(g),1),round(float(abs(x).max()),2))); t+=len(x)/SR+.03
    return out,T
if __name__=='__main__':
    o,T=build(); print(*T,sep='\n'); wavfile.write('s/voice.wav',SR,o)
    m=np.abs(o).max(1); h=SR//30; e=np.array([np.sqrt((o[i:i+h*2]**2).mean()) for i in range(0,len(o)-h*2,h)]); np.save('a/level.npy',(e/e.max()).astype(np.float32)); print(len(e),'levels for the bars')
