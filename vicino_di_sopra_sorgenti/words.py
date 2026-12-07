import wave,numpy as np,json,re
J=json.load(open("vo.json"));lines=open("lines.txt").read().strip().split("\n")
W=[]
for i,l in enumerate(lines):
  w=wave.open(f"tts/l{i+1}.wav");sr=w.getframerate();a=np.abs(np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(float))
  env=np.convolve(a,np.ones(400)/400,'same');idx=np.where(env>env.max()*0.06)[0]
  s0,s1=idx[0]/sr,idx[-1]/sr
  toks=l.split();wt=[len(re.sub(r"\W","",t))+1.5+(2.5 if re.search(r"[,.]$",t) else 0) for t in toks]
  tot=sum(wt);t=s0
  for tok,x in zip(toks,wt):
    d=(s1-s0)*x/tot;W.append([tok,round(J["starts"][i]+t,3),round(J["starts"][i]+t+d,3),i]);t+=d
json.dump(W,open("words.json","w"),ensure_ascii=False)
print(" ".join(f"{a}@{b}" for a,b,c,d in W))
