import numpy as np,wave,json
sr=44100;T=28.2;n=int(T*sr);out=np.zeros(n)
rng=np.random.default_rng(1)
def add(sig,t,g):
  i=int(t*sr);j=min(n,i+len(sig));out[i:j]+=g*sig[:j-i]
def lp(x,a):
  y=np.zeros_like(x);acc=0
  for k in range(len(x)): acc+=a*(x[k]-acc);y[k]=acc
  return y
tt=np.arange(int(0.5*sr))/sr
thump=(np.sin(2*np.pi*(48+40*np.exp(-tt*30))*tt)*np.exp(-tt*9)+0.6*lp(rng.normal(0,1,len(tt)),0.05)*np.exp(-tt*25))
thump/=np.abs(thump).max()
tk=np.arange(int(0.15*sr))/sr
knock=np.sin(2*np.pi*190*tk)*np.exp(-tk*45)+0.4*lp(rng.normal(0,1,len(tk)),0.3)*np.exp(-tk*60);knock/=np.abs(knock).max()
imp=[];t=0.15
while t<3.7: imp.append((t,0.55));t+=0.62
t=6.35
while t<11.95: imp.append((t,0.4));t+=0.62
t=23.75
while t<28.0: imp.append((t,0.75));t+=0.5
for ti,g in imp: add(thump*(0.85+0.3*rng.random()),ti,g)
for k in [3.95,4.15,4.35]: add(knock,k,0.5)
# car rumble
seg=int(1.5*sr);rum=lp(rng.normal(0,1,seg),0.01);rum/=np.abs(rum).max();env=np.minimum(1,np.minimum(np.arange(seg),seg-np.arange(seg))/(0.1*sr))
add(rum*env*(1+0.3*np.sin(2*np.pi*31*np.arange(seg)/sr)),17.08,0.5)
# room tone drone
d=np.arange(n)/sr;out+=0.03*np.sin(2*np.pi*55*d)*(0.6+0.4*np.sin(2*np.pi*0.1*d))+0.02*lp(rng.normal(0,1,n),0.02)
out*=np.clip((28.2-d)/0.8,0,1)
w=wave.open("sfx.wav","wb");w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(out,-1,1)*32000).astype(np.int16).tobytes())
