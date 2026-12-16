"""Prepare local, mono CC0 foley for the game. See public/sound/CREDITS.txt."""
from pathlib import Path
from subprocess import run
import requests
import numpy as np
from scipy.io import wavfile
out=Path('art/audio')
out.mkdir(parents=True,exist_ok=True)
def download(path,url):
 if not path.exists():
  response=requests.get(url,timeout=35)
  response.raise_for_status()
  path.write_bytes(response.content)
for name,no,start,length in [
 ('glass1','0319',.326,.193),('glass2','0319',.69,.193),('glass3','0319',1.087,.34),
 ('clack','0191',1.239,.297),('release','0191',2.49,.26),('coin','0193',.104,.72),
 ('servo','2931',.065,.68)]:
 path=out/(no+'.wav')
 download(path,'https://bigsoundbank.com/UPLOAD/bwf-en/'+path.name)
 rate,data=wavfile.read(path)
 x=data[round(rate*start):round(rate*(start+length))].astype(float)
 if x.ndim==2:x=x.mean(1)
 x-=x.mean()
 if name=='servo':
  n=int(rate*.07)
  fade=np.linspace(0,np.pi*.5,n)
  x=np.concatenate((x[n:-n],x[-n:]*np.cos(fade)+x[:n]*np.sin(fade)))
 else:
  n=int(rate*.027)
  x[-n:]*=np.linspace(1,0,n)
  x[:40]*=np.linspace(0,1,40)
 wavfile.write('public/sound/'+name+'.wav',rate,(x*(29100/np.max(np.abs(x)))).astype(np.int16))
music=out/'amusement_park_stage_bpm150.mp3'
download(music,'https://opengameart.org/sites/default/files/'+music.name)
run(['ffmpeg','-y','-loglevel','error','-i',str(music),'-af','loudnorm=I=-18:TP=-2:LRA=8','-ar','44100','-b:a','144k','-map_metadata','-1','public/sound/park.mp3'],check=True)
