#!/usr/bin/env python3
"""Creates all original sound effects and music (synthesised, no third-party samples)."""
import math, os, random, struct, wave
R = 22050
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'audio')
random.seed(5)

def save(name, s, peak=0.85):
    m = max(1e-6, max(abs(v) for v in s))
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(R)
        w.writeframes(b''.join(struct.pack('<h', int(v / m * peak * 32767)) for v in s))

def tone(f0, f1, dur, shape='sine', decay=4.0):
    n, ph, out = int(R * dur), 0.0, []
    for i in range(n):
        t = i / n; ph += (f0 + (f1 - f0) * t) / R
        x = ph % 1
        v = math.sin(2 * math.pi * x) if shape == 'sine' else (1 if x < .5 else -1) if shape == 'square' else 2 * x - 1
        out.append(v * math.exp(-decay * t) * min(1, i / 60) * min(1, (n - i) / 200))
    return out

def noise(dur, smooth, decay):
    n, y, out = int(R * dur), 0.0, []
    for i in range(n):
        y += smooth * (random.uniform(-1, 1) - y)
        out.append(y * math.exp(-decay * i / n) * min(1, (n - i) / 200))
    return out

def mix(*parts):
    out = [0.0] * max(len(p) for p in parts)
    for p in parts:
        for i, v in enumerate(p): out[i] += v
    return out
seq = lambda *p: [v for s in p for v in s]

os.makedirs(OUT, exist_ok=True)
save('shot', mix(noise(.09, .7, 6), tone(420, 90, .09, 'square', 5)), .5)
save('zdie', mix(tone(190, 55, .32, 'saw', 3), noise(.32, .08, 3)), .7)
save('bite', mix(tone(120, 70, .22, 'saw', 3), noise(.22, .25, 5)), .7)
save('coin', seq(tone(988, 988, .07, 'square', 2), tone(1319, 1319, .2, 'square', 4)), .4)
save('click', tone(700, 500, .06, 'sine', 4), .6)
save('gate', seq(*[tone(f, f, .07, 'square', 1.5) for f in (523, 659, 784, 1047)]), .45)
save('hurt', tone(330, 110, .25, 'square', 3), .5)
save('boom', mix(noise(.8, .09, 5), tone(95, 30, .8, 'sine', 4)), .9)
save('boss', seq(tone(70, 130, .5, 'saw', .5), mix(tone(130, 55, 1.0, 'saw', 1.5), noise(1.0, .05, 2))), .9)
save('victory', seq(*[tone(f, f, d, 'square', 2) for f, d in ((523, .14), (659, .14), (784, .14), (1047, .5))]), .55)
save('gameover', seq(*[tone(f, f * .96, d, 'saw', 1.5) for f, d in ((392, .25), (330, .25), (262, .25), (196, .7))]), .55)

# Music: 8 bars, A minor, 120 bpm, seamless loop
beat = R // 2
music = [0.0] * (beat * 32)
def put(at, s, g):
    for i, v in enumerate(s): music[(at + i) % len(music)] += v * g
note = lambda n: 440 * 2 ** ((n - 69) / 12)
roots = [45, 45, 41, 41, 48, 48, 43, 43]
arp = [0, 7, 12, 15, 12, 7, 12, 19]
for bar in range(8):
    base = bar * 4 * beat; r = roots[bar]; minor = r in (45,)
    for b in range(4):
        put(base + b * beat, tone(130, 45, .18, 'sine', 5), .9)                 # kick
        put(base + b * beat + beat // 2, noise(.05, .9, 6), .18)                # hat
        if b % 2: put(base + b * beat, noise(.14, .5, 6), .35)                  # snare
        for h in range(2): put(base + b * beat + h * beat // 2, tone(note(r - 12), note(r - 12), .22, 'saw', 2.5), .28)
    for i in range(8):
        step = arp[i] if minor else (arp[i] + 1 if arp[i] == 15 else arp[i])
        put(base + i * beat // 2, tone(note(r + 12 + step), note(r + 12 + step), .2, 'square', 3), .09)
save('music', music, .6)
print('audio written')
