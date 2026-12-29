# Gry imprezowe

Statyczna strona (GitHub Pages, gałąź main, bez budowania): https://niewidzialnysi.github.io/gry-imprezowe/
Duży ekran (laptop, TV) pokazuje kod QR, telefony są kontrolerami. Interfejs i komentarze po polsku.

## Pliki
- `js/rdzen.js`: losowanie, `GRY`, kolory, logowanie nazwą (`zaloguj`).
- `js/stworki.js`: papierowe stworki graczy i kreator postaci (`POSTAC`, `walidujPostac`, `domyslnaPostac`), stany: `''`, `spi`, `out`, `imp`. Postać gracza to `{ ksztalt, kolor, oczy, dodatek }` ze stabilnymi id opcji; telefon wybiera ją przy dołączaniu i w lobby, host waliduje id i trzyma postać przy graczu. `stworek(gracz, stan)` rysuje postać wszędzie, te same pola budują postacie 3D w Kolorach (`gry/kolory-model.js`).
- `js/lacze.js`: MQTT przez trzy publiczne brokery naraz, AES-GCM kluczem z kodu QR, `el()`, `pamiec`.
- `js/transport.js`: WebRTC DataChannel host–każdy telefon (sygnalizacja i zapas przez MQTT), kanał szybki `ster`/`ruch` bez ponawiania, kanał pewny dla głosów, odpowiedzi i widoków, ping i droga przy graczu na hoście.
- `js/ekran.js`: pokój, menu, ustawienia, wysyłanie widoków. `js/telefon.js`: telefon. `js/start.js`: PWA i wybór roli.
- `js/tekst.js` (porównywanie odpowiedzi), `js/tablica.js` (tablica wieczoru i nagrody), `js/odliczanie.js` (północ, fajerwerki), `js/dzwiek.js`.
- Nowsze gry: `gry/<gra>-logika.js` (czysta logika, testy w `tests/`) + `gry/<gra>.js` (ekran i telefon). Pytania: `gry/pytania.js` (Quiz, Teleturniej, Podłoga).
- Zarezerwowane `faza` widoku: `menu`, `lobby`, `czekaj`, `odl`. Gra ma `bot(S,id)` dla trybu z botami.
- `gry/impostor*.js`: gra Impostor. Hasła w `gry/impostor-hasla.js`, zapis `hasło|podpowiedź`.
- `gry/kolory-logika.js` (logika), `gry/kolory-model.js` (postać kreatora → parametry modelu 3D) i `gry/kolory.js` (scena Three.js tylko na hoście, telefon nie pobiera `vendor/three.module.min.js`).

## Nowa gra
Nowy plik w `gry/` z `GRY.id = { nazwa, opis, min, jak, rycina, nowy, ustawienia, start, odbierz, status, widok, ekran, telefon }` (opcjonalnie `tik`, `naglowek`) i wpis w liście `PLIKI` w `js/start.js` (pliki z danymi oznacz `dane: true`, żeby telefon ich nie pobierał). Wzór: `gry/pixel.js` + `gry/pixel-logika.js`. Kolory gry: `[data-gra=id]` i kafelek w `styl.css`. Runda ma `gracze` i `faza`, po zakończeniu `faza: 'koniec'`.

## Zasady, których nie wolno zepsuć
- `widok(S, id)` zwraca tylko to, co dany gracz może wiedzieć. Hasło nie trafia do impostora ani na duży ekran przed końcem rundy.
- Stan trzyma duży ekran (localStorage). Odświeżenie laptopa lub telefonu nie przerywa rundy.
- Ta sama nazwa z tego samego telefonu wraca od razu. Inny telefon przejmuje gracza tylko po zgodzie hosta na dużym ekranie (baner „Zezwól / Odrzuć”).
- Telefon nie przerysowuje się, gdy widok gracza się nie zmienił, bo ktoś może właśnie pisać.
- Po zmianie plików podbij numer `PAMIEC` w `sw.js`.

## Wygląd
Etykieta zapałczana: jedno pełne tło na grę (menu żółte, Impostor czerwony, Quiz zielony), czarna kreska 4 px, biały papier, bez zaokrągleń, cieni i gradientów. Nagłówki Dela Gothic One, tekst Onest. Bohaterami są stworki.
