# A clean swell for the glass logo: one breath as the ball grows, a second as the name opens. No music, no recording: all made here.
import numpy as np, wave
R=48000;T=4.125;n=int(R*T);t=np.arange(n)/R;rng=np.random.default_rng(4);TAU=2*np.pi
env=lambda a,p,b,k=1:np.where(t<a,0,np.where(t<p,np.clip((t-a)/(p-a),0,1)**1.6,np.exp(-np.clip(t-p,0,None)/b)))*k
def air(lo,hi,seed):
    X=np.fft.rfft(np.random.default_rng(seed).standard_normal(n));f=np.fft.rfftfreq(n,1/R);X*=np.exp(-((np.log(f+1)-np.log((lo*hi)**.5))/(np.log(hi/lo)/2))**2);x=np.fft.irfft(X,n);return x/np.abs(x).max()
def bell(at,f,k,d): u=np.clip(t-at,0,None);return k*(t>=at)*(1-np.exp(-u*160))*sum(a*np.sin(TAU*f*m*u)*np.exp(-u*d*q) for m,a,q in((1,1,1),(2.76,.32,1.9),(5.4,.12,3.2)))
out=[]
for ch in (0,1):
    s=.34*air(300,1400,10+ch)*env(.10,.42,.34)+.12*air(2500,9000,20+ch)*env(.12,.36,.22)
    s+=.30*air(350,1900,30+ch)*env(1.36,1.80,.26)+.12*air(3000,11000,40+ch)*env(1.40,1.86,.20)
    for f,k in((55,.42),(110,.26),(164.8,.12),(220,.08)): s+=k*np.sin(TAU*f*(1+.0007*(ch-.5))*t+ch*.5)*env(.10,.34,.62)+.8*k*np.sin(TAU*f*1.5*(1-.0006*(ch-.5))*t)*env(1.40,1.86,.34)
    s+=bell(.33,1318.5,.055,3.4)+bell(.40+.012*ch,1975.5,.032,4)+bell(1.52,1760,.04,4)+bell(2.02+.012*ch,2637,.034,3.6)+bell(2.02,1318.5,.05,2.6)
    out.append(s)
x=np.stack(out,1);x*=np.clip((T-t)/.35,0,1)[:,None];x=np.tanh(x*1.15);x*=.80/np.abs(x).max();w=wave.open('out/glass.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
