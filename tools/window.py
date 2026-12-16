"""Cut one 16-bar loop from the local YuE2 performance and tame the mix."""
from subprocess import run, check_output
import numpy as np

source = 'art/window/window-yue2.wav'
rate = 48000
samples = check_output(['ffmpeg', '-nostdin', '-loglevel', 'error', '-i', source,
                        '-ac', '2', '-ar', str(rate), '-f', 'f32le', 'pipe:1'])
take = np.frombuffer(samples, dtype='<f4').reshape(-1, 2)
# At 44.94s the next phrase starts. Crossfade the tail into the lead-in and
# rotate the loop to place the file boundary between adjacent samples.
period, fade = round(rate * 44.94), round(rate * .38)
angle = np.linspace(0, np.pi / 2, fade)[:, None]
join = take[period:period + fade] * np.cos(angle) + take[:fade] * np.sin(angle)
loop = np.concatenate((take[fade:period], join)).astype('<f4')
run(['ffmpeg', '-nostdin', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate),
     '-ac', '2', '-i', 'pipe:0', '-af', 'highpass=f=38,equalizer=f=3300:t=q:w=0.85:g=-2,volume=-7dB',
     '-b:a', '192k', '-map_metadata', '-1', 'public/sound/window-yue2.mp3'],
    input=loop.tobytes(), check=True)
