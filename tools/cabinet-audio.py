"""Extract the three cabinet cues from local CC BY field recordings.
See public/sound/CREDITS.txt. Requires FFmpeg, NumPy and SciPy.
"""
import subprocess
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io.wavfile import write
from scipy.ndimage import uniform_filter1d

RATE = 24000
SRC = Path("art/cabinet-audio")


def recording(filename):
    pcm = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-i", str(SRC / filename), "-ac", "1",
        "-ar", str(RATE), "-f", "f32le", "pipe:1"
    ])
    return np.frombuffer(pcm, dtype="<f4").astype(float)


def clip(x, start, end):
    return x[round(start * RATE):round(end * RATE)].copy()


def level(x):
    return x / np.sqrt(np.mean(x ** 2))


def fade(x, attack=.01, release=.04):
    y = x.copy()
    for side, seconds in ((y, attack), (y[::-1], release)):
        n = round(seconds * RATE)
        side[:n] *= np.sin(np.linspace(0, np.pi/2, n)) ** 2
    return y


def speed(x, ratio):
    return signal.resample(x, round(len(x)/ratio))


def band(x, lo, hi):
    sos = signal.butter(4, [lo, hi], btype="bandpass", fs=RATE, output="sos")
    return signal.sosfiltfilt(sos, x)


def save(name, x):
    x = np.tanh(.23 * level(x)) * .78
    write(Path("public/sound") / (name + ".wav"), RATE, np.round(x * 32767).astype("<i2"))
    print(name, len(x)/RATE, 20 * np.log10(np.sqrt(np.mean(x ** 2))))


def countdown():
    x = recording("PF7Us8v8qKw.webm")
    # Measured starts and narrow passbands of the machine chimes. Keep the
    # original attacks and tails, discarding the voices and music in the room.
    hits = [(6.818, 2628), (6.98, 2334), (7.16, 2630), (7.54, 2950),
            (7.70, 3120), (7.89, 2628), (8.235, 3120), (8.605, 3514),
            (9.385, 3932), (9.79, 3520), (10.22, 3932)]
    start = hits[0][0]
    size = round(3.78 * RATE)
    loop = np.zeros(size)
    for (t, hz), (end, _) in zip(hits, hits[1:] + [(10.54, 0)]):
        segment = clip(x, t-.015, min(t+.31, end))
        note = fade(band(segment, hz-38, hz+38), .013, .045)
        # A quieter octave of the same strike rounds off the piezo speaker.
        for pitch, gain in ((.375, .59), (.1875, .81), (.75, .12)):
            take = speed(note, pitch)
            take = level(take / np.sqrt(uniform_filter1d(take**2, 600)+.00000015))
            take *= np.exp(-np.arange(len(take))/(RATE*.14))
            offset = round((t-start)*RATE)
            loop[(np.arange(len(take))+offset) % size] += gain*take
    save("countdown", speed(loop + .19*np.roll(loop, round(RATE*.095)), 1.125))


def reel():
    x = clip(recording("qYM9kVIlfuQ.m4a"), 72.108, 72.58)
    # Follow the falling whistle in the spectrogram instead of reversing the
    # entire room recording for the upward pass.
    f, t, spec = signal.stft(x, RATE, nperseg=600, noverlap=540)
    centers = [3581, 3430, 3270, 2704, 2470, 2310, 2224, 2050, 1660, 1540, 1480, 1320, 1178]
    freq = np.interp(t, np.linspace(0, .472, len(centers)), centers)
    spec *= np.exp(-.5*((f[:, None]-freq)/235)**2)
    _, whistle = signal.istft(spec, RATE, nperseg=600, noverlap=540)
    whistle /= np.sqrt(uniform_filter1d(whistle**2, 800)+.00004)
    whistle = fade(whistle[round(.065*RATE):], .014, .032)
    motors = recording("s4jumODr1Ig.mkv")
    for name, start, end, tone in [
        ("lower", 14.125, 15.42, whistle), ("lift", 15.891, 16.95, whistle[::-1])
    ]:
        sweep = np.concatenate([speed(tone, .965), speed(tone, 1.065)])
        motor = level(fade(band(clip(motors, start, end), 160, 4800), .024, .03))
        save(name, level(fade(sweep)) + .69*speed(motor, len(motor)/len(sweep)))


if __name__ == "__main__":
    countdown()
    reel()
