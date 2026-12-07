# Cher Ami picture/sound timeline. DUR is the measured
# voice.wav duration; every beat is anchored to words.json (sentence-by-sentence
# estimated timings) and sentences.json (exact sentence starts).
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 67.599 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    """start time of the n-th occurrence of a word in words.json"""
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json) -- the reliable anchors
SENT = {0: 0.0, 1: 4.2, 2: 8.874, 3: 13.882, 4: 18.25, 5: 22.142, 6: 23.33, 7: 27.083, 8: 32.008, 9: 34.2, 10: 37.367, 11: 40.73, 12: 45.544, 13: 48.963, 14: 52.632, 15: 56.386, 16: 60.0}

# ---- anchors from the narration (words.json / sentences.json) ----
# Legacy names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]                       # Yale camp
SETTING_END = SENT[3]  # own artillery
HOOP = SENT[2]
SLIP = SENT[2]  # drills/bugle
BURST = 24.614  # capsule tied
BURST_SENT = 29.16
BLAST = 27.083  # rises through trees
WALL = 29.16  # shot dip (gentle)
GALLONS = SENT[3]  # ravine / artillery
WAVE = SENT[7]  # flight begins
TEA = 15.2  # distant artillery
WAKE = SENT[14]  # medics / award
SNAP = 29.16  # shot moment, soft thud then quiet
DIED2 = SENT[15]
LUCKILY = SENT[8]
UNLUCKY = SENT[9]
VAT = SENT[11]  # text-message analogy
HOOPS = SENT[11]
STRAIN = SENT[11] + 1.7  # wings / phone
BALLOON = 50.5  # men walk out swell
POP = 53.964  # Croix de Guerre clink
AFTER = SENT[14]  # award / medics
CENTURY = SENT[15]
THEATRE = SENT[16]  # golden callback
STILL = SENT[16]
END = DUR

# music dropout: silent through the shot dip, returning as he climbs
# back into the sky; gentle war, no graphic detail.
QUAKE = 29.16
DROPOUT_START = QUAKE
RETURN = 30.8  # climbs back into sky (music returns)
CRASH = SNAP
BOWL_ANALOGY = SENT[11]
LAKE = SENT[16]

# music sections (name, start, end) — also the mix level-automation sections.
# "action" is the 2 s build into the burst (snare roll into the dead stop);
# the burst itself is the dropout.
SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
