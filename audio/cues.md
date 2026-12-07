# Cher Ami - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 3,108,362 samples = 64.758 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.7 LU, max momentary -7.9 LUFS, max short-term -11.8 LUFS
- Stems: voice -13.8 LUFS, music -24.4 LUFS, sfx -33.9 LUFS (voice gain +6.59 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.21 dB, active (>0.1 dB) on 15.50 % of samples, >0.5 dB on 7.62 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.7 LU
    Threshold: -34.2 LUFS
    LRA low:   -15.4 LUFS
    LRA high:  -12.7 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.20 | -12.1 | -21.9 | -43.3 | -21.8 | 9.7 | 8.5 | 4.8 |
| setting | 4.20-13.88 | -13.7 | -24.2 | -30.4 | -23.4 | 9.7 | 9.1 | 4.0 |
| action | 13.88-29.16 | -13.0 | -23.1 | -33.8 | -22.7 | 9.7 | 9.0 | 3.8 |
| burst (dropout) | 29.16-30.80 | -14.4 | -24.1 | -26.8 | -22.4 | 8.0 | 8.8 | 0.6 |
| return | 30.80-40.73 | -14.2 | -26.2 | -44.0 | -26.2 | 12.0 | 15.4 | 6.1 |
| bowl | 40.73-52.63 | -14.4 | -26.0 | -37.0 | -25.6 | 11.2 | 11.6 | 4.8 |
| consequence | 52.63-60.00 | -14.4 | -24.9 | -33.3 | -24.4 | 10.0 | 9.2 | 5.6 |
| callback | 60.00-64.76 | -16.9 | -28.1 | -38.0 | -27.7 | 10.8 | 10.5 | 6.6 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -11.1, setting -9.7, action -8.9, return -12.4, bowl -10.6, consequence -9.6, callback -13.5, dropout -8.9.

Rides (music only, dB): 3.60-4.10 s -3.0, 28.50-29.05 s -4.0, 63.90-64.40 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'killed eight people.' |
| 4.45 | 134 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.40 | 252 | full band: theme A3-A4 (cymbal) under the great vat holding thousands of barrels of porter |
| 12.45 | 374 | action marches: ship, deck salute, trench warning, spy watch (theme repeats) |
| 34.85 | 1046 | action: snare roll crescendo into the dead stop on the spy chase |
| 36.02 | 1081 | DEAD STOP on the chase - music silent through grab and hold |
| 39.80 | 1194 | warm return: pad Bb - Eb/Bb - Bb - F7, soft low brass, vibes as soldiers arrive |
| 40.55 | 1216 | analogy: music-box theme A1 over the smoke-alarm analogy |
| 52.00 | 1560 | consequence: parade march returns, 6 whistlers, theme A1-A4 |
| 60.30 | 1809 | callback: relaxed swung version, laid-back vibes melody, walking pizzicato bass, brushes |
| 64.20 | 1926 | final Bb chord on the last salute, rings out to 64.67 |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.8 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | parade/camp air: breeze, birds (hook-setting) | -29 | -29.0 | -42.8 | +0.00 |
| 2 | 4.200 | 126.0 | family_murmur | camp coop murmur + soft coos | -10 | -16.0 | -29.9 | +0.00 |
| 3 | 8.874 | 266.2 | warning_clank | forest branches / distant kit clank | -7 | -13.0 | -26.8 | +0.00 |
| 4 | 13.882 | 416.5 | doors_smash | ravine air: distant wind | -5 | -11.0 | -24.8 | +0.00 |
| 5 | 15.200 | 456.0 | cat_bell | distant artillery thump (gentle, far) | -16 | -22.0 | -35.8 | +0.20 |
| 6 | 24.614 | 738.4 | release_clank | capsule tied: soft tap + brass capsule clink | -10 | -16.0 | -29.8 | +0.00 |
| 7 | 27.083 | 812.5 | exploded_hit | rise through trees: wing whoosh + leaves | -6 | -12.0 | -25.8 | +0.00 |
| 8 | 27.083 | 812.5 | fall_whistle | flight whoosh through trees | -6 | -12.0 | -25.8 | +0.00 |
| 9 | 29.160 | 874.8 | amb_blast (bed, integrated) | soft wind bed (shot dip, gentle) | -18 | -18.0 | -31.8 | +0.00 |
| 10 | 29.160 | 874.8 | house_wreck | shot dip: soft feather whoosh (gentle) | -5 | -11.0 | -24.8 | +0.00 |
| 11 | 29.160 | 874.8 | impact_boom | shot moment: soft thud, then quiet | -12 | -18.0 | -31.8 | +0.00 |
| 12 | 30.800 | 924.0 | amb_farm2 (bed, integrated) | warm air returns (flight home-analogy-HQ-museum) | -30 | -30.0 | -43.8 | +0.00 |
| 13 | 40.730 | 1221.9 | squeeze_creak | text-message ding creak | -9 | -15.0 | -28.8 | +0.00 |
| 14 | 42.430 | 1272.9 | hands_strain | pigeon circling whoosh | -10 | -16.0 | -29.8 | +0.00 |
| 15 | 50.500 | 1515.0 | empty_swell | walk-out swell | -10 | -16.0 | -29.8 | +0.00 |
| 16 | 52.632 | 1579.0 | chickens_gone | medics quiet murmur | -13 | -19.0 | -33.1 | +0.00 |
| 17 | 52.632 | 1579.0 | survived_clank | award quiet clanks | -11 | -17.0 | -30.8 | +0.00 |
| 18 | 53.964 | 1618.9 | empty_pop | Croix de Guerre clink pop | -5 | -11.0 | -24.8 | +0.00 |
| 19 | 60.000 | 1800.0 | crater_steps | wingbeats over parade street | -16 | -22.0 | -35.8 | +0.00 |
| 20 | 60.800 | 1824.0 | theatre_step | quiet footstep 2/3 on parade street | -16 | -22.0 | -35.8 | +0.20 |
| 21 | 61.600 | 1848.0 | theatre_step | quiet footstep 3/3 on parade street | -16 | -22.0 | -35.8 | +0.00 |
| 22 | 63.858 | 1915.7 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.8 | +0.30 |
