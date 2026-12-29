# Gry imprezowe

Laptop lub telewizor pokazuje kod QR, telefony są kontrolerami. Łączycie się raz i przełączacie między grami.

- **Impostor** (od 3 osób): wszyscy znają hasło oprócz impostora. Skojarzenia, dyskusja na czas, głosowanie, wygrane.
- **Kto najprędzej…** (od 3 osób): wskazujecie, do kogo to pasuje. Punkt dla tych, którzy myśleli jak większość.

Po zerwaniu połączenia wystarczy zeskanować kod i wpisać tę samą nazwę.

## Hasła
`gry/impostor-hasla.js`, zapis `hasło|podpowiedź`. Własne hasła można też wpisać w ustawieniach gry.

## Nowa gra
Dodaj plik w `gry/` z wpisem `GRY.id = { nazwa, opis, min, jak, rycina, nowy, ustawienia, start, odbierz, status, widok, ekran, telefon }` i jedną linijkę w `index.html`. Najprostszy wzór to `gry/kto.js`. Do `widok` wpisuj tylko to, co dany gracz może wiedzieć.

## Technika
Strona statyczna (GitHub Pages). Dane idą przez publiczne brokery MQTT (EMQX, HiveMQ), zaszyfrowane AES-GCM kluczem z kodu QR. Stan gry trzyma przeglądarka na dużym ekranie.
Biblioteki: MQTT.js (MIT), qrcode-generator (MIT), kroje Dela Gothic One i Onest (OFL).
