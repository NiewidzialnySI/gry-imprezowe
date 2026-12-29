# Nagrania głosowe gry „5 sekund”

Nagrania wszystkich poleceń z puli gry (`gry/piec-kategorie.js`, 88 kategorii),
czytane głosem Piper **pl_PL-darkman-medium**. Wygenerowano 2026-12-29 skryptem
`generuj.py` z tego katalogu.

## Pliki

Razem **96 nagrań**:

- indeksy 0–79 (zwykłe kategorie, też karty zamiana/kradzież): `NNN.mp3.b64`
  z samym tekstem kategorii, np. `000.mp3.b64`, `042.mp3.b64`;
- indeksy 80–87 (karty „Sześć”): dwa warianty z prefiksem karty —
  `NNN-wspolpraca.mp3.b64` („Współpraca nie popłaca. Wymień sześć …”) oraz
  `NNN-ryzyko.mp3.b64` („Podwójne ryzyko. Wymień sześć …”).

`NNN` to trzycyfrowy indeks kategorii w puli, z zerami wiodącymi.

> **Uwaga:** nazwy plików zależą od kolejności puli w `gry/piec-kategorie.js`.
> Po każdej zmianie puli (dodanie, usunięcie albo przestawienie kategorii)
> trzeba wygenerować nagrania od nowa skryptem `generuj.py`, inaczej indeksy
> plików przestaną odpowiadać kategoriom i telewizor przeczyta złe polecenie.

## Dlaczego `.mp3.b64`, a nie `.mp3`

Konektor GitHuba, którym wrzucane są pliki do repozytorium, przyjmuje tylko
pliki tekstowe UTF-8 — binarnych MP3 nie da się nim wypchnąć. Dlatego w repo
leżą pliki `.mp3.b64`: base64 prawdziwego MP3, łamane co 76 znaków.
Przeglądarka hosta pobiera taki plik, dekoduje base64 i odtwarza wynik jako
Blob `audio/mpeg`.

## Głos i licencja

- Głos: Piper `pl_PL-darkman-medium` (polski, męski, medium, 22 050 Hz)
  z repozytorium głosów Pipera: https://huggingface.co/rhasspy/piper-voices
- Karta modelu:
  https://huggingface.co/rhasspy/piper-voices/blob/main/pl/pl_PL/darkman/medium/MODEL_CARD
- Dane treningowe: OHF-Voice voice-datasets, licencja **CC0** (domena
  publiczna): https://github.com/OHF-Voice/voice-datasets
- Model bazowy: rdh (nl_BE), **CC0** (informacja z karty modelu).

Publikacja nagrań w publicznym repozytorium jest dozwolona, także komercyjnie,
bez wymaganego oznaczenia. Uwaga: nagrania należy generować z aktualnego
modelu z powyższego źródła — starsze kopie tego głosu były dostrajane
z angielskiego głosu lessac o niejasnej, badawczej licencji.

Silnik syntezy: piper-tts 1.9.3 z PyPI (GPL-3.0-or-later; licencja silnika
nie ogranicza nagrań wygenerowanych jako osobne pliki).

## Format i weryfikacja

MP3 mono, 22 050 Hz, 64 kb/s, normalizacja głośności ffmpeg `loudnorm`
I=-16 LUFS (TP=-1.5, LRA=11).

Stan wygenerowanej puli (zweryfikowano ffprobe i `volumedetect` na wszystkich
96 plikach; każdy `.b64` dekoduje się bajt w bajt do odpowiadającego mu MP3):

- liczba nagrań: 96, żaden plik pusty ani cichy, żaden przesterowany;
- łączny rozmiar MP3: 3 549 942 B (ok. 3,39 MiB);
- łączny rozmiar plików `.mp3.b64`: 4 795 739 B (ok. 4,57 MiB);
- długość pojedynczego nagrania: 3,04–6,15 s, razem ok. 437 s;
- głośność średnia: −17,8…−15,6 dB, maksymalna: −2,0…−1,6 dB.

## Normalizacja tekstu do syntezy

Tekst na ekranie się nie zmienia; poniższe zamiany dotyczą tylko tekstu
podawanego Piperowi, żeby liczby i obce nazwy czytał po polsku. Na końcu
każdego polecenia dokładana jest kropka (lepsza intonacja).

| Tekst kategorii | Tekst do syntezy |
|---|---|
| `Wymień 3` | `Wymień trzy` |
| `Wymień 6` | `Wymień sześć` |
| `1 stycznia` | `pierwszego stycznia` |
| `23:59` | `dwudziestej trzeciej pięćdziesiąt dziewięć` |
| `10 sekundach` | `dziesięciu sekundach` |
| `Wi-Fi` | `łaj-faj` |
| `confetti` | `konfetti` |
| `influencer` | `influenser` |
| `literę „Ż”` | `literę żet` |

## Regeneracja

Wymagania: Python 3, Node (do wczytania puli z `gry/piec-kategorie.js`)
i ffmpeg z enkoderem `libmp3lame`.

```bash
# z katalogu głównego repozytorium; venv trzymaj poza repo
python3 -m venv ~/venv-piper
~/venv-piper/bin/pip install 'piper-tts==1.9.3'

# generuje pliki .mp3.b64 w gry/piec-glos/;
# model darkman pobierze się sam do ~/.cache/piper-voices/
~/venv-piper/bin/python gry/piec-glos/generuj.py

# opcjonalnie: prawdziwe pliki .mp3 do osobnego folderu poza repo
~/venv-piper/bin/python gry/piec-glos/generuj.py --mp3-dir ~/nagrania-darkman
```

Opcje skryptu: `--model` (ścieżka do modelu `.onnx`, można też ustawić
zmienną `PIPER_MODEL`), `--out-dir` (katalog na `.mp3.b64`), `--mp3-dir`
(katalog na prawdziwe MP3), `--limit N` (tylko pierwsze N nagrań, do testu).

Skrypt celowo odmawia pracy, gdy pula nie ma 88 kategorii albo indeksy 0–79
nie zaczynają się od „Wymień 3”, a 80–87 od „Wymień 6” — to zabezpieczenie
kontraktu nazw plików opisanego wyżej. Po świadomej zmianie puli trzeba
najpierw zaktualizować skrypt i kod gry.
