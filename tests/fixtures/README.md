# Synthetic QA audio

These three WAVs are generated Russian words, not recordings of any person or child.
Generator: eSpeak NG 1.51, `-v ru -s 115 -w OUTPUT.wav 'ещё'` / `'нет'` / `'би би'` (V18).
The mono PCM output is linearly resampled to 48 kHz and padded with 600 ms silence
before and 1000 ms after the word for repeatable capture/VAD tests.

Passing these fixtures checks software wiring, expected-command filtering and
local processing. It says nothing about recognition accuracy for a real child.
No eSpeak executable or GPL program library is bundled with the application.

V19: synthetic-shop-ball/plane/negative.wav — eSpeak NG ru, 115 wpm; фразы «дай мяч», «самолёт», «не хочу автобус», PCM48k mono с padding .6/1 с. Это не человеческие записи.

V20 uses local eSpeak NG 1.51, Russian voice, 115 wpm. The `synthetic-house-*`
words/phrases in file order are `open` «открой дверь», `allo` «алло»,
`hello` «привет», `bye` «пока», `negation` «не открывай дверь» and
`guest` «лисичка». PCM mono, 0.7 s of silence before / 1.2 s after the eSpeak
output; 48 kHz for the fake Chromium capture inputs (open, allo), 16 kHz for
the decoder-only cases. No voice sample came from a person.

V21 transport WAVs are locally synthesized with eSpeak NG 1.52 (espeakng-loader
0.2.4), Russian voice, rate 115 wpm, mono signed PCM. Leading and trailing
silence are 0.6 s and 1.1 s. FFmpeg resampled fly and go to 48 kHz for the
Chromium fake microphone. Other samples are 16 kHz for the decoder. File names
fly, up, down, go, stop, coach, freight, couple, tutu and negate correspond
to «лети», «вверх», «вниз», «поехали», «стой», «пассажирский вагон», «грузовой
вагон», «цепляй», «ту-ту» and «не хочу лететь». Audio is test-only. The
application does not ship the synthesizer or precache the fixtures.
