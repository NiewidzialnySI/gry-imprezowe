#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generuje nagrania głosowe gry „5 sekund” głosem Piper pl_PL-darkman-medium.

Czyta pulę kategorii z gry/piec-kategorie.js (przez node, bo plik sam
dociąga dane/baza-pytan.js), buduje teksty czytane przez telewizor,
syntezuje je Piperem i konwertuje ffmpegiem do MP3 mono 22050 Hz 64 kb/s
z normalizacją głośności loudnorm I=-16 LUFS.

W repo zapisywane są pliki .mp3.b64 (base64 prawdziwego MP3, łamane co
76 znaków), bo konektor GitHuba przyjmuje tylko pliki tekstowe UTF-8.
Opcjonalnie (--mp3-dir) zapisuje też prawdziwe pliki .mp3 poza repo.

Nazwy plików zależą od kolejności puli w gry/piec-kategorie.js:
  - indeksy 0-79:  NNN.mp3.b64            (sam tekst kategorii)
  - indeksy 80-87: NNN-wspolpraca.mp3.b64 („Współpraca nie popłaca. …”)
                   NNN-ryzyko.mp3.b64     („Podwójne ryzyko. …”)
Po zmianie puli (dodanie/usunięcie/przestawienie kategorii) trzeba
wygenerować nagrania od nowa, inaczej indeksy przestaną się zgadzać.

Użycie (szczegóły w README.md obok):
    python3 -m venv venv-piper
    venv-piper/bin/pip install 'piper-tts==1.9.3'
    venv-piper/bin/python gry/piec-glos/generuj.py --mp3-dir ~/nagrania-darkman

Model pl_PL-darkman-medium pobierany jest automatycznie (jeśli go nie ma)
z https://huggingface.co/rhasspy/piper-voices do ~/.cache/piper-voices/.
Ścieżkę modelu można nadpisać opcją --model albo zmienną PIPER_MODEL.
"""

import argparse
import base64
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
import wave
from pathlib import Path

MODEL_NAZWA = "pl_PL-darkman-medium"
MODEL_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/"
    "pl/pl_PL/darkman/medium/" + MODEL_NAZWA + ".onnx"
)

# Normalizacje tekstu tylko do syntezy (tekst na ekranie się nie zmienia).
# Kolejność ma znaczenie: najpierw konkretne frazy, na końcu ogólne liczby.
NORMALIZACJE = [
    ("23:59", "dwudziestej trzeciej pięćdziesiąt dziewięć"),
    ("1 stycznia", "pierwszego stycznia"),
    ("10 sekundach", "dziesięciu sekundach"),
    ("Wi-Fi", "łaj-faj"),
    ("confetti", "konfetti"),
    ("influencer", "influenser"),
    ("literę „Ż”", "literę żet"),
    ("Wymień 3", "Wymień trzy"),
    ("Wymień 6", "Wymień sześć"),
]

PREFIKSY_SZESC = [
    ("wspolpraca", "Współpraca nie popłaca. "),
    ("ryzyko", "Podwójne ryzyko. "),
]


def normalizuj(tekst):
    """Zamienia liczby i obce nazwy na zapis fonetyczny dla Pipera."""
    for zrodlo, cel in NORMALIZACJE:
        tekst = tekst.replace(zrodlo, cel)
    tekst = tekst.strip()
    if not tekst.endswith((".", "!", "?")):
        tekst += "."
    return tekst


def wczytaj_pule(repo):
    """Zwraca listę tekstów kategorii z gry/piec-kategorie.js (przez node)."""
    plik = repo / "gry" / "piec-kategorie.js"
    kod = (
        "const k = require(process.argv[1]);"
        "process.stdout.write(JSON.stringify(k.map(x => x.tekst)));"
    )
    wynik = subprocess.run(
        ["node", "-e", kod, str(plik)],
        capture_output=True, text=True, check=True,
    )
    return json.loads(wynik.stdout)


def zbuduj_zadania(teksty):
    """Buduje listę (nazwa_pliku_bez_b64, tekst_do_syntezy) dla całej puli."""
    if len(teksty) != 88:
        raise SystemExit(
            f"Pula ma {len(teksty)} kategorii, a kontrakt nazw plików zakłada 88 "
            "(80 zwykłych + 8 kart „Sześć”). Po zmianie puli zaktualizuj ten "
            "skrypt i kod gry, a potem wygeneruj nagrania od nowa."
        )
    for i, tekst in enumerate(teksty[:80]):
        if not tekst.startswith("Wymień 3"):
            raise SystemExit(f"Indeks {i} nie zaczyna się od „Wymień 3”: {tekst!r}")
    for i, tekst in enumerate(teksty[80:], start=80):
        if not tekst.startswith("Wymień 6"):
            raise SystemExit(f"Indeks {i} nie zaczyna się od „Wymień 6”: {tekst!r}")

    zadania = []
    for i, tekst in enumerate(teksty[:80]):
        zadania.append((f"{i:03d}.mp3", normalizuj(tekst)))
    for i, tekst in enumerate(teksty[80:], start=80):
        for przyrostek, prefiks in PREFIKSY_SZESC:
            zadania.append((f"{i:03d}-{przyrostek}.mp3", normalizuj(prefiks + tekst)))
    return zadania


def zapewnij_model(sciezka):
    """Pobiera model .onnx i .onnx.json z Hugging Face, jeśli ich nie ma."""
    for cel, url in ((sciezka, MODEL_URL), (Path(str(sciezka) + ".json"), MODEL_URL + ".json")):
        if cel.is_file() and cel.stat().st_size > 0:
            continue
        cel.parent.mkdir(parents=True, exist_ok=True)
        print(f"Pobieram {url} -> {cel}")
        tmp = cel.with_suffix(cel.suffix + ".tmp")
        urllib.request.urlretrieve(url, tmp)
        tmp.replace(cel)
    return sciezka


def syntezuj_i_konwertuj(glos, tekst, cel_mp3, katalog_tmp):
    """Piper -> WAV -> ffmpeg (loudnorm) -> MP3 mono 22050 Hz 64 kb/s."""
    wav = Path(katalog_tmp) / "surowy.wav"
    with wave.open(str(wav), "wb") as plik_wav:
        glos.synthesize_wav(tekst, plik_wav)
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error", "-i", str(wav),
            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
            "-ac", "1", "-ar", "22050",
            "-codec:a", "libmp3lame", "-b:a", "64k",
            str(cel_mp3),
        ],
        check=True,
    )


def zapisz_b64(mp3_bajty, cel_b64):
    """Zapisuje base64 łamane co 76 znaków, z końcowym znakiem nowej linii."""
    zakodowane = base64.b64encode(mp3_bajty).decode("ascii")
    linie = [zakodowane[i:i + 76] for i in range(0, len(zakodowane), 76)]
    cel_b64.write_text("\n".join(linie) + "\n", encoding="ascii")


def main():
    katalog_skryptu = Path(__file__).resolve().parent
    repo = katalog_skryptu.parents[1]
    domyslny_model = (
        os.environ.get("PIPER_MODEL")
        or str(Path.home() / ".cache" / "piper-voices" / (MODEL_NAZWA + ".onnx"))
    )

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--model", default=domyslny_model,
                        help="ścieżka do modelu .onnx (domyślnie ~/.cache/piper-voices/)")
    parser.add_argument("--out-dir", default=str(katalog_skryptu),
                        help="katalog na pliki .mp3.b64 (domyślnie katalog skryptu)")
    parser.add_argument("--mp3-dir", default=None,
                        help="opcjonalny katalog na prawdziwe pliki .mp3 (poza repo)")
    parser.add_argument("--limit", type=int, default=None,
                        help="wygeneruj tylko pierwsze N nagrań (test)")
    args = parser.parse_args()

    try:
        from piper_tts import PiperVoice
    except ImportError:
        try:
            from piper import PiperVoice
        except ImportError:
            raise SystemExit(
                "Brak pakietu piper-tts. Zainstaluj: pip install 'piper-tts==1.9.3' "
                "(najlepiej w venv poza repo, szczegóły w README.md)."
            )

    teksty = wczytaj_pule(repo)
    zadania = zbuduj_zadania(teksty)
    if args.limit:
        zadania = zadania[:args.limit]

    model = zapewnij_model(Path(args.model).expanduser())
    glos = PiperVoice.load(str(model))

    out_dir = Path(args.out_dir).expanduser()
    out_dir.mkdir(parents=True, exist_ok=True)
    mp3_dir = Path(args.mp3_dir).expanduser() if args.mp3_dir else None
    if mp3_dir:
        mp3_dir.mkdir(parents=True, exist_ok=True)

    suma_mp3 = suma_b64 = 0
    with tempfile.TemporaryDirectory(prefix="piec-glos-") as katalog_tmp:
        for nr, (nazwa, tekst) in enumerate(zadania, start=1):
            cel_mp3 = Path(katalog_tmp) / nazwa
            syntezuj_i_konwertuj(glos, tekst, cel_mp3, katalog_tmp)
            bajty = cel_mp3.read_bytes()
            if not bajty:
                raise SystemExit(f"Pusty plik MP3 dla {nazwa} ({tekst!r})")
            cel_b64 = out_dir / (nazwa + ".b64")
            zapisz_b64(bajty, cel_b64)
            if mp3_dir:
                (mp3_dir / nazwa).write_bytes(bajty)
            suma_mp3 += len(bajty)
            suma_b64 += cel_b64.stat().st_size
            print(f"[{nr}/{len(zadania)}] {nazwa}: {len(bajty)} B  „{tekst}”")

    print(f"Gotowe: {len(zadania)} nagrań, MP3 razem {suma_mp3} B, "
          f".mp3.b64 razem {suma_b64} B.")


if __name__ == "__main__":
    main()
