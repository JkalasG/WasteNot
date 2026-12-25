import json, wave, subprocess, re, sys
import numpy as np
from scipy.signal import resample_poly, lfilter, butter
from scipy.ndimage import uniform_filter1d

FF = r"C:\Users\JC\AppData\Local\Python\pythoncore-3.14-64\Lib\site-packages\imageio_ffmpeg\binaries\ffmpeg-win-x86_64-v9.0.2.exe"
SR = 44100
tl = json.load(open("timeline.json"))
script = json.load(open("script.json"))
frames, marks, total = tl["frames"], tl["marks"], tl["total"]
# --- time warp: long waits between a sentence and the next one (page loads, slow replies) run faster
KEEP, FAST = 2.0, 2.5
ids = list(marks)
cuts = []  # (start, end) of the sped-up pieces, in recorded time
for i, k in enumerate(ids):
    end_audio = marks[k] + tl["dur"][k] + 0.4
    nxt = marks[ids[i + 1]] if i + 1 < len(ids) else total
    if nxt - end_audio > KEEP:
        cuts.append((end_audio + KEEP, nxt))
def warp(t):
    saved = 0.0
    for a, b in cuts:
        if t >= b: saved += (b - a) * (1 - 1 / FAST)
        elif t > a: saved += (t - a) * (1 - 1 / FAST); break
        else: break
    return t - saved
for f in frames: f["t"] = warp(f["t"])
marks = {k: warp(v) for k, v in marks.items()}
total = warp(total)
print("warped total", round(total, 1))
OUT = sys.argv[1] if len(sys.argv) > 1 else "WasteNot-SLAY-HACKS-2026.mp4"

# ---------- picture: variable-rate frames -> concat list
with open("list.txt", "w") as f:
    for i, fr in enumerate(frames):
        end = frames[i + 1]["t"] if i + 1 < len(frames) else total
        d = max(end - fr["t"], 0.001)
        f.write(f"file 'frames/{fr['f']}'\nduration {d:.4f}\n")
    f.write(f"file 'frames/{frames[-1]['f']}'\n")

# ---------- captions (burned into the dark band under the picture)
def chunks(text, limit=74):
    text = text.replace("A I", "AI")
    parts = re.split(r"(?<=[.:,])\s+", text)
    out, cur = [], ""
    for p in parts:
        if cur and len(cur) + len(p) + 1 > limit:
            out.append(cur); cur = p
        else:
            cur = (cur + " " + p).strip()
    if cur: out.append(cur)
    return out

def ts(t):
    h = int(t // 3600); m = int(t % 3600 // 60); s = t % 60
    return f"{h}:{m:02d}:{s:05.2f}"

lines = []
for s in script:
    start = marks[s["id"]] + 0.05
    length = tl["dur"][s["id"]]
    cs = chunks(s["t"])
    weights = [len(c) for c in cs]
    acc = start
    for c, w in zip(cs, weights):
        d = length * w / sum(weights)
        lines.append(f"Dialogue: 0,{ts(acc)},{ts(acc + d)},Cap,,0,0,0,,{c}")
        acc += d
ass = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Cap,Segoe UI,42,&H00F7FFEA&,&H000000FF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,2,60,60,30,1

[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
""" + "\n".join(lines) + "\n"
open("captions.ass", "w", encoding="utf-8").write(ass)

# ---------- narration track
n = int((total + 1.0) * SR)
voice = np.zeros(n, dtype=np.float32)
for s in script:
    w = wave.open(f"audio/{s['id']}.wav")
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    x = resample_poly(x, SR, w.getframerate())
    i = int(marks[s["id"]] * SR)
    voice[i:i + len(x)] += x[: n - i]
voice /= max(np.abs(voice).max(), 1e-6)
voice *= 0.9

# ---------- original background music (synthesised): soft pad, pluck arpeggio, bass, light pulse
rng = np.random.default_rng(7)
bpm = 92; beat = 60 / bpm; bar = 4 * beat
chords = [("A", [57, 60, 64]), ("F", [53, 57, 60]), ("C", [48, 52, 55]), ("G", [55, 59, 62])]
mus = np.zeros(n, dtype=np.float32)
fr = lambda m: 440 * 2 ** ((m - 69) / 12)
def tone(f, d, kind="sine"):
    t = np.arange(int(d * SR)) / SR
    if kind == "pad":
        y = sum(np.sin(2 * np.pi * f * (1 + dt) * t) for dt in (-0.004, 0, 0.004)) / 3
        y += 0.35 * np.sin(2 * np.pi * f * 2 * t)
        env = np.minimum(1, t / (bar * 0.6)) * np.minimum(1, (d - t) / (bar * 0.6))
        return (y * env).astype(np.float32)
    y = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * 2 * f * t)
    env = np.exp(-t * 5.5) * np.minimum(1, t / 0.006)
    return (y * env).astype(np.float32)
nbars = int(total / bar) + 2
for b in range(nbars):
    name, notes = chords[b % 4]
    t0 = b * bar
    i0 = int(t0 * SR)
    def add(sig, gain, off=0.0):
        i = i0 + int(off * SR)
        if i >= n: return
        sig = sig[: n - i]
        mus[i:i + len(sig)] += sig * gain
    for m in notes:
        add(tone(fr(m), bar * 1.25, "pad"), 0.11)
    add(tone(fr(notes[0] - 24), beat * 2.0), 0.55)           # bass on 1
    add(tone(fr(notes[0] - 24), beat * 1.5), 0.40, 2 * beat)  # bass on 3
    arp = [notes[0] + 12, notes[1] + 12, notes[2] + 12, notes[1] + 24, notes[2] + 12, notes[1] + 12, notes[0] + 24, notes[2] + 12]
    for k, m in enumerate(arp):
        add(tone(fr(m), beat), 0.20 if k % 2 == 0 else 0.13, k * beat / 2)
    for k in (0, 2):                                           # soft kick
        t = np.arange(int(0.25 * SR)) / SR
        kick = np.sin(2 * np.pi * (48 + 90 * np.exp(-t * 28)) * t) * np.exp(-t * 11)
        add(kick.astype(np.float32), 0.55, k * beat)
    for k in range(4):                                         # hat on the off-beats
        t = np.arange(int(0.05 * SR)) / SR
        hat = (rng.standard_normal(len(t)) * np.exp(-t * 90)).astype(np.float32)
        add(hat, 0.07, k * beat + beat / 2)
b_, a_ = butter(2, 4200 / (SR / 2)); mus = lfilter(b_, a_, mus).astype(np.float32)
mus /= max(np.abs(mus).max(), 1e-6)
# duck under the voice
env = np.abs(voice); k = int(0.25 * SR)
env = uniform_filter1d(env, k)
env = np.clip(env / 0.12, 0, 1)
env = uniform_filter1d(env, int(0.3 * SR))
gain = 0.34 - 0.20 * env
fade_in = np.minimum(1, np.arange(n) / (3 * SR))
fade_out = np.minimum(1, np.maximum(0, (n - np.arange(n)) / (3.0 * SR)))
mix = voice + mus * gain * fade_in * fade_out
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
mix = (mix * 0.95)
stereo = np.stack([mix, mix], axis=1)
pcm = (np.clip(stereo, -1, 1) * 32767).astype(np.int16)
w = wave.open("mix.wav", "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close()

# ---------- mux
subprocess.run([
    FF, "-y", "-loglevel", "error", "-stats",
    "-f", "concat", "-safe", "0", "-i", "list.txt", "-i", "mix.wav",
    "-vf", r"fps=30,format=yuv420p,pad=1920:1080:0:0:color=0x04170f,subtitles=captions.ass:fontsdir=fonts",
    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-t", f"{total:.2f}", "-movflags", "+faststart", OUT,
], check=True)
print("wrote", OUT)
