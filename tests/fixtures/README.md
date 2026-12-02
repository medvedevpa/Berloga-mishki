# Synthetic QA audio

These three WAVs are generated Russian words, not recordings of any person or child.
Generator: eSpeak NG 1.51, `-v ru -s 115 -w OUTPUT.wav 'ещё'` / `'нет'` / `'би би'` (V18).
The mono PCM output is linearly resampled to 48 kHz and padded with 600 ms silence
before and 1000 ms after the word for repeatable capture/VAD tests.

Passing these fixtures checks software wiring, expected-command filtering and
local processing. It says nothing about recognition accuracy for a real child.
No eSpeak executable or GPL program library is bundled with the application.

V19: synthetic-shop-ball/plane/negative.wav — eSpeak NG ru, 115 wpm; фразы «дай мяч», «самолёт», «не хочу автобус», PCM48k mono с padding .6/1 с. Это не человеческие записи.
