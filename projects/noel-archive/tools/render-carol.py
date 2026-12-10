"""Render the album's original stereo arrangement to a 44.1 kHz PCM WAV.

Run with Python and NumPy: python tools/render-carol.py output.wav
The website uses the encoded recording in assets/music/silent-night.mp3.
"""
import sys
import wave

import numpy as np


RATE = 44100
RNG = np.random.default_rng(1818)

# Gruber's traditional melody. Pitches are written in C for legibility and
# sounded a tone higher, in D. Durations are eighth notes, six to a bar.
opening = [(67, 1.5), (69, .5), (67, 1), (64, 3)]
round_yon = [(69, 2), (69, 1), (72, 1.5), (71, .5), (69, 1)]
melody = [
    opening, opening, [(74, 2), (74, 1), (71, 3)], [(72, 2), (72, 1), (67, 3)],
    round_yon, opening, round_yon, opening,
    [(74, 2), (74, 1), (77, 1.5), (74, .5), (71, 1)],
    [(72, 3), (76, 3)], [(72, 1), (67, 1), (64, 1), (67, 1.5), (65, .5), (62, 1)],
    [(60, 6)],
]
# Bass, then three gently rising notes under each half-bar. Changes of bass
# on the second statement lead the ear through the same twelve bars afresh.
voicings = {
    'C': (48, 55, 60, 64), 'C/E': (40, 55, 60, 64), 'C/G': (43, 52, 60, 64),
    'Am7': (45, 55, 60, 64), 'F': (41, 53, 57, 60), 'F/A': (45, 53, 57, 60),
    'F6': (41, 53, 57, 62), 'Dm7': (50, 53, 57, 60), 'G': (43, 55, 59, 62),
    'G7': (43, 53, 59, 62), 'G/B': (47, 55, 59, 62), 'Em': (40, 55, 59, 64),
}
harmony = [
    ('C', 'C'), ('C/E', 'Am7'), ('G', 'G7'), ('C', 'C/E'),
    ('F', 'F/A'), ('C/G', 'C'), ('F6', 'Dm7'), ('C', 'Am7'),
    ('G', 'G7'), ('Am7', 'C/E'), ('C/G', 'G7'), ('C', 'C'),
]
turnaround = [('F', 'Dm7'), ('G', 'G7')]
eighth = .425
timing = [1, 1.035, .98, 1.05, .978, 1.025, .98, 1.055, .96, 1.035, 1.065, 1.14, 1.03, 1.06]
levels = [.83, .75, .88, .8, .88, .82, .93, .78, 1.04, .99, .83, .72]

def voice(pitch, hold, timbre):
    """Modal instruments with independent strike/pick transients and release."""
    f = 440 * 2 ** ((pitch + 2 - 69) / 12)
    if timbre == 'bow':
        t = np.arange(int((hold + .42) * RATE)) / RATE
        # A breath of vibrato develops after the bass note has spoken.
        phase = 2*np.pi*f*t + .055*np.sin(t*2*np.pi*4.25) * (1-np.exp(-2*t))
        y = sum(a*np.sin((i+1)*phase+.16*i) for i,a in enumerate((1,.29,.17,.065,.044,.023)))
        return y * (1-np.exp(-t/.16)) * np.exp(-.3*t-9*np.maximum(0,t-hold))
    if timbre == 'bell':
        t = np.arange(int(2.4 * RATE)) / RATE
        y = sum(a*np.sin(2*np.pi*f*ratio*t)*np.exp(-decay*t)
                for ratio,a,decay in [(1,1,2.1),(2,.18,4.2),(3.02,.08,5.4),(4.13,.09,7.5)])
        return y * (1-np.exp(-t/.007))
    nylon = timbre == 'nylon'
    t = np.arange(int((hold + (.65 if nylon else 1.05)) * RATE)) / RATE
    phase = 2*np.pi*f*t
    y = np.zeros_like(phase)
    damp = 1.55 if nylon else .96
    for k in range(1, 9):
        # The pluck has a fixed position along the string. The softer hammer
        # excites fewer high partials and a second, very slightly detuned wire.
        strength = (np.sin(k*.24*np.pi)/(k**1.55)) if nylon else (np.sin(k*.14*np.pi)/(k**1.65))
        phi = phase * k * (1 + (.000021 if nylon else .000049)*k*k)
        tone = np.sin(phi)
        if not nylon:
            tone = .64*tone + .36*np.sin(phi*1.00066)
        y += strength*tone*np.exp(-t*(damp + .32*k**1.37))
    release = np.maximum(0,t-hold)
    return y * (1-np.exp(-t/(.005 if nylon else .009))) * np.exp(-release*(7 if nylon else 5.2))

def render():
    length = sum(timing)*6*eighth*2
    track = np.zeros((int((length+4)*RATE),2), dtype=np.float32)

    def play(note, at, hold, timbre, gain, pan):
        samples = voice(note,hold,timbre) * gain
        n = int(at*RATE)
        angle = (pan + 1)*np.pi/4
        track[n:n+len(samples),0] += samples*np.cos(angle)
        track[n:n+len(samples),1] += samples*np.sin(angle)

    at = .055
    for verse in range(2):
        for bar, pair in enumerate(harmony + turnaround):
            pulse = eighth*timing[bar]
            if verse and bar == 1: pair = ('Am7','C/E')
            if verse and bar == 3: pair = ('C/E','C')
            if verse and bar == 9: pair = ('C','Am7')
            if bar < len(melody):
                position = 0
                for i,(pitch,beats) in enumerate(melody[bar]):
                    offset = .014 if i else .006
                    play(pitch,at+position*pulse+offset,beats*pulse*.92,'felt',
                         .60*levels[bar]*(.91 if i%2 else 1),.12)
                    position += beats
            for half, chord in enumerate(pair):
                bass,lower,mid,high = voicings[chord]
                beat = at + half*3*pulse
                if half == 0 or chord != pair[0]:
                    play(bass,beat,2.65*pulse,'nylon',.21,-.37)
                if bar < 11 or bar == 12 or verse == 0:
                    play(lower,beat + .96*pulse,1.58*pulse,'nylon',.115,-.43)
                    play(high if half else mid,beat + 2.03*pulse,1.52*pulse,'nylon',.12,-.33)
                if verse and half == 0 and bar in (2,4,6,8,9,10,11):
                    play(bass-12,beat,4.85*pulse,'bow',.068,.3)
            # Little answers in the rests. Keep the high register empty while
            # the melody itself climbs to its peak at bars nine and ten.
            if bar in (1,3,7):
                play((72,76,67)[(1,3,7).index(bar)],at+4.18*pulse,1,'bell',.044,.44)
            if bar == 12:
                for beat,pitch in [(0,69),(2,67),(3,65)]:
                    play(pitch,at+beat*pulse,1.6*pulse,'felt',.27,.1)
            if bar == 13:
                play(62,at,2.8*pulse,'felt',.26,.1)
                play(67,at+3*pulse,2.1*pulse,'bell',.039,.4)
            at += pulse*6

    # A small wooden room, with cross-channel early reflections and a
    # deterministic, dark reverberant tail. Fold that tail over the loop seam.
    dry = track.copy()
    for delay, gain in [(.024,.105),(.041,.085),(.063,.063),(.093,.049),(.138,.038)]:
        n = int(delay*RATE)
        track[n:] += dry[:-n,::-1]*gain
    for ch in range(2):
        n = int(1.7*RATE)
        t = np.arange(n)/RATE
        noise = np.convolve(RNG.normal(size=n), np.ones(12)/12, 'same')
        ir = noise*np.exp(-t/.28)*np.minimum(1,t/.052)
        ir *= .13/np.sqrt(np.sum(ir*ir))
        block = 65536
        size = 1 << (block+n-1).bit_length()
        kernel = np.fft.rfft(ir,size)
        for i in range(0,len(dry),block):
            part = dry[i:i+block,1-ch]
            wet = np.fft.irfft(np.fft.rfft(part,size)*kernel,size)
            count = min(len(part)+n-1,len(track)-i)
            track[i:i+count,ch] += wet[:count]
    samples = int(length*RATE)
    tail = track[samples:]
    track[:len(tail)] += tail
    track = track[:samples]
    track *= .80 / np.max(np.abs(track))
    return np.int16(np.rint(track*32767))

if __name__ == '__main__':
    audio = render()
    with wave.open(sys.argv[1], 'wb') as output:
        output.setparams((2,2,RATE,0,'NONE','NONE'))
        output.writeframes(audio.tobytes())
    print(f'{len(audio)/RATE:.2f} s, stereo {RATE} Hz')
