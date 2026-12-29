# Gry imprezowe

Laptop lub telewizor pokazuje kod QR, telefony są kontrolerami. Łączycie się raz i przełączacie między grami.

- **Impostor** (od 3 osób): wszyscy znają hasło oprócz impostora. Skojarzenia, dyskusja na czas, głosowanie, wygrane.
- **Kto najprędzej…** (od 3 osób): wskazujecie, do kogo to pasuje. Punkt dla tych, którzy myśleli jak większość.
- **Głuchy telefon** (4–6): hasło, rysunek, podpis, prezentacja łańcuchów i głosowanie.
- **Pixel Peek** (od 3): obraz z pikseli wyostrza się, wygrywa najszybszy trafiony.
- **Blef** (od 3): prawdziwa ciekawostka z luką, zmyślone odpowiedzi, głosowanie na prawdę.
- **Czyje to zdanie?** (od 3): anonimowe odpowiedzi i zgadywanie autorów.
- **Refleks** (od 3): „Czekaj…” i „TERAZ!”, 5 rund.
- **Quiz błyskawiczny** (od 3): jak w teleturnieju z 4 kolorowymi odpowiedziami, własne pytania z CSV/JSON.
- **5 sekund**, **Teleturniej żyć**, **Podłoga**, **Zgodność par** (od 4): formaty z życiami, drużynami i parami.
- **Kolory** (3–8): podłoga z kolorowych kafli w 3D na telewizorze, postacie z kreatora, drążek i „Pchnij” na telefonie. Po odliczaniu złe kafle zapadają się, kto nie stoi na dobrym, spada. Gra do 3 wygranych rund, fale coraz szybsze i odcienie coraz bardziej podobne.
- **Odliczanie do północy** z fajerwerkami i **Tablica wieczoru** z nagrodami (w menu).

Przy dołączaniu każdy wybiera na telefonie swoją postać: kształt stworka, kolor, oczy i dodatek. Wybór pamięta telefon, postać widać w lobby i w grach, a zmienić ją można w lobby przyciskiem „Zmień postać”.

Po zerwaniu połączenia wystarczy zeskanować kod i wpisać tę samą nazwę. Z innego telefonu przejęcie gracza wymaga zgody hosta na dużym ekranie.

## Hasła
`gry/impostor-hasla.js`, zapis `hasło|podpowiedź`. Własne hasła można też wpisać w ustawieniach gry.

## Nowa gra
Dodaj plik w `gry/` z wpisem `GRY.id = { nazwa, opis, min, jak, rycina, nowy, ustawienia, start, odbierz, status, widok, ekran, telefon }` i jeden wpis w liście `PLIKI` w `js/start.js`. Najprostszy wzór to `gry/kto.js`. Do `widok` wpisuj tylko to, co dany gracz może wiedzieć.

## Testy i tryb z botami
`node --test tests/*.test.js` sprawdza logikę gier (bez przeglądarki). W menu na dużym ekranie są linki „Tryb testowy z botami: do 4/5/6”, które dodają udawanych graczy.

## Technika
Strona statyczna (GitHub Pages). Dane idą przez publiczne brokery MQTT (EMQX, HiveMQ), zaszyfrowane AES-GCM kluczem z kodu QR. Stan gry trzyma przeglądarka na dużym ekranie.
Biblioteki: MQTT.js (MIT), qrcode-generator (MIT), Three.js r160 (MIT, `vendor/three.module.min.js`, ładowany leniwie tylko przez duży ekran w grze Kolory), kroje Dela Gothic One i Onest (OFL).
