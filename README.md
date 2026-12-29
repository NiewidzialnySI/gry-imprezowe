# Gry imprezowe

Laptop lub telewizor pokazuje kod QR, telefony są kontrolerami. Łączycie się raz i przełączacie między grami.

- **Impostor** (od 3 osób): wszyscy znają hasło oprócz impostora. Skojarzenia, dyskusja na czas, głosowanie, wygrane.
- **Głuchy telefon** (4–6): hasło, rysunek, podpis, prezentacja łańcuchów i głosowanie.
- **Pixel Peek** (od 3): obraz z pikseli wyostrza się, wygrywa najszybszy trafiony.
- **Quiz błyskawiczny** (od 3): jak w teleturnieju z 4 kolorowymi odpowiedziami, własne pytania z CSV/JSON.
- **5 sekund**, **Teleturniej żyć**, **Podłoga**, **Zgodność par** (od 4): formaty z życiami, drużynami i parami.
- **Kolory** (3–8): podłoga z kolorowych kafli w 3D na telewizorze, postacie z kreatora, drążek i „Pchnij” na telefonie. Po odliczaniu złe kafle zapadają się, kto nie stoi na dobrym, spada. Gra do 3 wygranych rund, fale coraz szybsze i odcienie coraz bardziej podobne.
- **Odliczanie do północy** z fajerwerkami i **Tablica wieczoru** z nagrodami (w menu).

Przy dołączaniu każdy wybiera na telefonie swoją postać: kształt stworka, kolor, oczy i dodatek. Wybór pamięta telefon, postać widać w lobby i w grach, a zmienić ją można w lobby przyciskiem „Zmień postać”.

Po zerwaniu połączenia wystarczy zeskanować kod i wpisać tę samą nazwę. Z innego telefonu przejęcie gracza wymaga zgody hosta na dużym ekranie.

## Hasła
`gry/impostor-hasla.js`, zapis `hasło|podpowiedź`. Własne hasła można też wpisać w ustawieniach gry.

## Nowa gra
Dodaj plik w `gry/` z wpisem `GRY.id = { nazwa, opis, min, jak, rycina, nowy, ustawienia, start, odbierz, status, widok, ekran, telefon }` i jeden wpis w liście `PLIKI` w `js/start.js`. Wzór to np. `gry/pixel.js` z logiką w `gry/pixel-logika.js`. Do `widok` wpisuj tylko to, co dany gracz może wiedzieć.

## Testy i tryb z botami
`node --test tests/*.test.js` sprawdza logikę gier (bez przeglądarki). W menu na dużym ekranie są linki „Tryb testowy z botami: do 4/5/6”, które dodają udawanych graczy.

## Technika
Strona statyczna (GitHub Pages). Dane idą przez publiczne brokery MQTT (EMQX, HiveMQ), zaszyfrowane AES-GCM kluczem z kodu QR. Stan gry trzyma przeglądarka na dużym ekranie.
Biblioteki: MQTT.js (MIT), qrcode-generator (MIT), Three.js r160 (MIT, `vendor/three.module.min.js`, ładowany leniwie tylko przez duży ekran w grze Kolory), kroje Dela Gothic One i Onest (OFL).

## Odliczanie do północy: próba generalna
Odliczanie włącza się **samo o 23:55 czasu polskiego** (31 grudnia), także w trakcie gry i po odświeżeniu laptopa, i zamyka się samo 3 minuty po północy. Czas bierze z zegara laptopa poprawionego o różnicę względem serwera strony, więc przestawiony zegar nie przeszkadza. Telefony dostają od ekranu „ile zostało”, więc ich własny zegar nie ma znaczenia.

Przed Sylwestrem zrób próbę na laptopie, który będzie na imprezie:
1. Otwórz stronę, zeskanuj kod telefonami, **kliknij raz na stronie** (przeglądarka odblokuje dźwięk). W menu zobaczysz „Dźwięk północy: gotowy”.
2. Kliknij „Próba generalna 5 min”. Dostaniesz cały program: komunikaty co minutę, fajerwerki, cyfry z iskier od 10 s, północ z konfetti i „2027”, potem dotykanie telefonów. Przycisk „Test 30 s” robi samo zakończenie.
3. Na ekranie odliczania, u dołu, są przyciski: −1 s / +1 s (ręczna korekta), Dźwięk, Nagrody, Zakończ odliczanie. W rogu widać, czy zegar jest zgrany z serwerem i czy ekran nie zgaśnie.
4. W Sylwestra: otwórz stronę przed 23:55, zostaw laptop podłączony do prądu z wyłączonym usypianiem, kliknij raz na stronie i niczego więcej nie rób. Jeśli przeglądarka zablokowała dźwięk, na górze ekranu pojawi się żółty baner: kliknij go.
5. Gdy „Zakończ odliczanie” zostanie kliknięte w trakcie okna, nie włączy się ponownie samo.
