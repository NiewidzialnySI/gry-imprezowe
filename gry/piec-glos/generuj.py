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
  - zwykłe kategorie („Wymień 3 …”): NNN.mp3.b64 (sam tekst kategorii)
  - karty „Sześć” („Wymień 6 …”, na końcu puli): NNN-wspolpraca.mp3.b64
    („Współpraca nie popłaca. …”) i NNN-ryzyko.mp3.b64 („Podwójne ryzyko. …”)
Aktualna pula: 73 zwykłe (indeksy 0-72) i 8 kart „Sześć” (73-80), razem
89 nagrań. Po zmianie puli (dodanie/usunięcie/przestawienie kategorii)
trzeba wygenerować nagrania od nowa i zaktualizować PIERWSZA_SZESC
w gry/piec-logika.js, inaczej indeksy przestaną się zgadzać.

Zabezpieczenia: pula jest walidowana (zwykłe przed „Sześć”, bez duplikatów
i pustych tekstów), nagrania powstają najpierw w katalogu tymczasowym
i dopiero po wygenerowaniu oraz sprawdzeniu całego kompletu zastępują
pliki w gry/piec-glos/; błąd w połowie nie rusza istniejących nagrań.
Przestarzałe pliki .mp3.b64 spoza aktualnej puli są usuwane dopiero po
udanym wygenerowaniu kompletu. Skrypt pisze .mp3.b64 wyłącznie do własnego
katalogu (gry/piec-glos/), --out-dir poza nim jest odrzucany.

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
    teksty = json.loads(wynik.stdout)
    if not isinstance(teksty, list) or not teksty or not all(
        isinstance(x, str) and x.strip() for x in teksty
    ):
        raise SystemExit(f"Pula z {plik} nie jest niepustą listą tekstów: {teksty!r:.200}")
    return teksty


def zbuduj_zadania(teksty):
    """Buduje listę (nazwa_pliku_bez_b64, tekst_do_syntezy) dla całej puli.

    Podział wyprowadzany z puli: zwykłe kategorie zaczynają się od
    „Wymień 3”, karty „Sześć” od „Wymień 6” i muszą być ciągłym końcem
    puli, bo gra losuje je po kategorii, a nazwy plików niosą indeks.
    """
    if len(set(teksty)) != len(teksty):
        raise SystemExit("Pula ma zduplikowane teksty kategorii — popraw pulę przed generowaniem.")
    pierwsza_szesc = next(
        (i for i, x in enumerate(teksty) if x.startswith("Wymień 6")), len(teksty)
    )
    for i, tekst in enumerate(teksty):
        oczekiwany = "Wymień 6" if i >= pierwsza_szesc else "Wymień 3"
        if not tekst.startswith(oczekiwany):
            raise SystemExit(
                f"Indeks {i} nie zaczyna się od „{oczekiwany}”: {tekst!r}. "
                "Zwykłe kategorie muszą iść przed kartami „Sześć”."
            )
    if pierwsza_szesc == 0 or pierwsza_szesc == len(teksty):
        raise SystemExit(
            f"Pula ma {pierwsza_szesc} zwykłych i {len(teksty) - pierwsza_szesc} kart „Sześć” "
            "— obie grupy muszą być niepuste."
        )

    zadania = []
    for i, tekst in enumerate(teksty[:pierwsza_szesc]):
        zadania.append((f"{i:03d}.mp3", normalizuj(tekst)))
    for i, tekst in enumerate(teksty[pierwsza_szesc:], start=pierwsza_szesc):
        for przyrostek, prefiks in PREFIKSY_SZESC:
            zadania.append((f"{i:03d}-{przyrostek}.mp3", normalizuj(prefiks + tekst)))
    nazwy = [nazwa for nazwa, _ in zadania]
    if len(set(nazwy)) != len(nazwy):
        raise SystemExit("Zduplikowane nazwy plików nagrań — to błąd skryptu, nic nie zapisano.")
    return zadania


def zapewnij_model(sciezka):
    """Pobiera model .onnx i .onnx.json z Hugging Face, jeśli ich nie ma."""
    for cel, url in ((sciezka, MODEL_URL), (Path(str(sciezka) + ".json"), MODEL_URL + ".json")):
        if cel.is_file() and cel.stat().st_size > 0:
            continue
        cel.parent.mkdir(parents=True, exist_ok=True)
        print(f"Pobieram {url} -> {cel}")
        tmp = cel.with_suffix(cel.suffix + ".tmp")
        try:
            with urllib.request.urlopen(url, timeout=120) as odpowiedz, open(tmp, "wb") as plik:
                while True:
                    porcja = odpowiedz.read(1 << 20)
                    if not porcja:
                        break
                    plik.write(porcja)
            if tmp.stat().st_size < 1024:
                raise SystemExit(f"Pobrany plik {url} jest podejrzanie mały ({tmp.stat().st_size} B), nic nie zapisano.")
            if cel.suffix == ".json":
                json.loads(tmp.read_text(encoding="utf-8"))  # uszkodzony JSON = głośny błąd, nie cicha awaria Pipera
        except BaseException:
            tmp.unlink(missing_ok=True)
            raise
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
    czesciowo = bool(args.limit)
    if czesciowo:
        if args.limit < 1:
            raise SystemExit("--limit musi być dodatnie.")
        zadania = zadania[:args.limit]
        print(f"UWAGA: --limit {args.limit} generuje tylko część kompletu; "
              "przestarzałe pliki nie zostaną usunięte, a pula w repo będzie niespójna do pełnego przebiegu.")

    out_dir = Path(args.out_dir).expanduser().resolve()
    if out_dir != katalog_skryptu:
        raise SystemExit(
            f"--out-dir musi wskazywać katalog skryptu ({katalog_skryptu}), a nie {out_dir}. "
            "Nagrania .mp3.b64 należą do gry/piec-glos/ i skrypt nie pisze ich nigdzie indziej."
        )
    mp3_dir = Path(args.mp3_dir).expanduser() if args.mp3_dir else None
    if mp3_dir and mp3_dir.resolve().is_relative_to(repo):
        raise SystemExit(f"--mp3-dir ({mp3_dir}) leży w repozytorium; prawdziwe MP3 trzymaj poza repo.")

    model = zapewnij_model(Path(args.model).expanduser())
    glos = PiperVoice.load(str(model))
    if mp3_dir:
        mp3_dir.mkdir(parents=True, exist_ok=True)

    # Najpierw cały komplet do katalogu tymczasowego i walidacja; dopiero potem
    # wymiana plików w gry/piec-glos/. Błąd syntezy/konwersji nie rusza dobrych nagrań.
    suma_mp3 = suma_b64 = 0
    with tempfile.TemporaryDirectory(prefix="piec-glos-") as katalog_tmp:
        gotowe = []  # (nazwa, bajty_mp3)
        for nr, (nazwa, tekst) in enumerate(zadania, start=1):
            cel_mp3 = Path(katalog_tmp) / nazwa
            syntezuj_i_konwertuj(glos, tekst, cel_mp3, katalog_tmp)
            bajty = cel_mp3.read_bytes()
            if len(bajty) < 10000 or not (bajty[:3] == b"ID3" or (bajty[0] == 0xFF and bajty[1] & 0xE0 == 0xE0)):
                raise SystemExit(f"Nagranie {nazwa} ({tekst!r}) nie wygląda na poprawny MP3 "
                                 f"({len(bajty)} B) — nic nie zapisano, stare pliki bez zmian.")
            gotowe.append((nazwa, bajty))
            suma_mp3 += len(bajty)
            print(f"[{nr}/{len(zadania)}] {nazwa}: {len(bajty)} B  „{tekst}”")

        for nazwa, bajty in gotowe:
            cel_b64 = out_dir / (nazwa + ".b64")
            tymczasowy = out_dir / (nazwa + ".b64.tmp")
            zapisz_b64(bajty, tymczasowy)
            tymczasowy.replace(cel_b64)  # atomowa podmiana pojedynczego pliku
            suma_b64 += cel_b64.stat().st_size
            if mp3_dir:
                (mp3_dir / nazwa).write_bytes(bajty)

        if not czesciowo:
            oczekiwane = {nazwa + ".b64" for nazwa, _ in gotowe}
            for stary in sorted(out_dir.glob("*.mp3.b64")):
                if stary.name not in oczekiwane:
                    stary.unlink()
                    print(f"Usunięto przestarzałe nagranie spoza puli: {stary.name}")

    print(f"Gotowe: {len(zadania)} nagrań, MP3 razem {suma_mp3} B, "
          f".mp3.b64 razem {suma_b64} B.")


if __name__ == "__main__":
    main()
