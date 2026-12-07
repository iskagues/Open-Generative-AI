import wave,numpy as np,json
gaps=[0.25,0.45,0.5,0.55,0.45,0.45,0.6]
sr=None;out=[];starts=[];t=0
for i in range(1,8):
  w=wave.open(f"tts/l{i}.wav");sr=w.getframerate()
  a=np.frombuffer(w.readframes(w.getnframes()),np.int16)
  pad=np.zeros(int(gaps[i-1]*sr),np.int16);out.append(pad);t+=gaps[i-1]
  starts.append(t);out.append(a);t+=len(a)/sr
out.append(np.zeros(int(1.2*sr),np.int16));t+=1.2
o=wave.open("vo.wav","wb");o.setnchannels(1);o.setsampwidth(2);o.setframerate(sr);o.writeframes(np.concatenate(out).tobytes())
json.dump({"starts":starts,"total":t},open("vo.json","w"));print(starts,t)
