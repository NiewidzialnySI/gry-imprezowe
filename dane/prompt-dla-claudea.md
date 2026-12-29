# Prompt dla Claude'a: Gry imprezowe na Sylwestra

Pracujesz nad repozytorium `NiewidzialnySI/gry-imprezowe`: statyczna strona na GitHub Pages, laptop/telewizor pokazuje kod QR i trzyma stan gry, telefony graczy są kontrolerami, komunikacja idzie przez publiczne brokery MQTT, dane są szyfrowane kluczem z kodu QR. W repo są już gry **Impostor** i **Kto najprędzej…**. Nie psuj ich.

Grać ma ekipa 4–6 znajomych na Sylwestra. Klimat może być bezczelny. Do Sylwestra zostały dwa dni, więc priorytetem jest działający, przetestowany zestaw gier, a nie piętnaście niedokończonych prototypów. Pracuj etapami z sekcji „Kolejność wdrażania” i po każdym etapie zostawiaj projekt w stanie, który da się uruchomić i zagrać.

Dołączam plik `baza-pytan.json` z gotową bazą treści: 360 pozycji (200 pytań quizowych po 50 z kategorii Sylwester, Ciekawostki, Influencerzy i Polskie memy; 80 kategorii do gry „5 sekund”; 40 faktów do gry „Blef”; 40 pytań do gry „Zgodność par”). Użyj tej bazy jako źródła treści. Nie wymyślaj własnych pytań quizowych, jeśli baza już je zawiera, i nie kopiuj pytań z Kahoota, Ekipy WK ani innych źródeł 1:1.

## Zasady ogólne

1. Nowa gra ma być plikiem w `gry/` zgodnym z istniejącym interfejsem `GRY.nazwa = { nazwa, opis, min, jak, rycina, nowy, ustawienia, start, odbierz, status, widok, ekran, telefon }` oraz jedną linijką w `index.html`. Najpierw przeczytaj README i istniejące gry, potem dopasuj się do ich konwencji.
2. Host na dużym ekranie jest źródłem prawdy dla stanu gry i czasu. Telefony wysyłają tylko akcje graczy.
3. Do `widok` gracza wpisuj tylko informacje, które ten gracz może znać. Sekrety (hasła, role, poprawne odpowiedzi przed ujawnieniem, cudze odpowiedzi) nigdy nie trafiają do widoków pozostałych graczy.
4. Zbuduj wspólne komponenty raz i używaj ich we wszystkich grach:
   - tablica wyników wieczoru i kolory graczy,
   - timer sterowany przez hosta,
   - głosowanie,
   - normalizacja tekstu: małe litery, usuwanie polskich znaków, interpunkcji i zbędnych spacji, aliasy, tolerancja drobnych literówek (do 4 liter: brak tolerancji; od 5 liter: 1 literówka; od 9 liter: maksymalnie 2),
   - płótno rysowania zapisujące kreski wektorowe we współrzędnych znormalizowanych 0–1, nie bitmapy/base64 przez MQTT,
   - dźwięki syntezowane przez Web Audio, bez plików MP3, domyślnie wyłączone albo z wyraźnym przełącznikiem,
   - Wake Lock, jeśli dostępny, oraz obsługa `prefers-reduced-motion`.
5. Host zawsze może: pominąć gracza, wymusić następną fazę, zaliczyć odpowiedź mimo wszystko i zakończyć grę. Gracz rozłączony może wrócić pod tą samą nazwą. Gracz dołączający w trakcie gry zostaje widzem do następnej rundy.
6. Dodaj tryb testowy z botami, żeby dało się przetestować 4, 5 i 6 graczy bez zbierania ekipy.
7. Wyniki każdej gry dopisują się do wspólnej tablicy wyników wieczoru. Na koniec wieczoru pokaż nagrody: zwycięzca wieczoru, najlepszy rysownik, największy blefiarz, najszybszy w Pixel Peek.
8. Nie używaj cudzych logo, zdjęć, grafik memów, muzyki ani brandingu Kahoota, Ekipy WK i innych marek. Inspiracja mechanikami tak, kopiowanie treści i identyfikacji nie.

## Baza treści: jak jej użyć

Plik `baza-pytan.json` ma sekcje `meta`, `quiz`, `piecSekund`, `blef`, `zgodnoscPar`.

- `quiz[]`: `{ id, category, difficulty, question, answers[4], correctIndex, timeSec, explanation, aliases, tags }` — zasila Quiz, Teleturniej żyć i Podłogę.
- `piecSekund[]`: `{ id, category, difficulty, prompt, absurdLevel, tags }` — zasila grę „5 sekund”. Każdy prompt zaczyna się od „Wymień 3…”.
- `blef[]`: `{ id, category, difficulty, factWithBlank, correctAnswer, explanation, aliases }` — zasila grę „Blef”. `factWithBlank` zawiera lukę `___`.
- `zgodnoscPar[]`: `{ id, category, prompt, tags }` — zasila grę „Zgodność par”.

Zasady użycia bazy:
- Umieść bazę w repo jako plik danych gry (np. `dane/baza-pytan.json`) i ładuj ją raz przy starcie hosta. Telefony nie muszą pobierać całej bazy; host wysyła im tylko bieżące pytanie/prompty przez `widok`.
- Pytania i prompty nie powtarzają się w jednej rozgrywce, dopóki pula wybranej kategorii się nie wyczerpie.
- Host wybiera kategorie i trudność przed grą. Domyślna mieszanka trudności: 40% łatwych, 40% średnich, 20% trudnych.
- Dodaj import własnych pytań przez hosta: CSV w układzie zgodnym z szablonem Kahoota (`Question, Answer 1, Answer 2, Answer 3, Answer 4, Time limit, Correct answer(s)`) oraz własny JSON w formacie sekcji `quiz`. Importowane pytania trafiają do osobnej paczki „Własne” i nie nadpisują bazy.
- Paczka „Wasza ekipa” ma być pustym szablonem do uzupełnienia przez hosta w ustawieniach, zapisywanym lokalnie w przeglądarce hosta.

## Kolejność wdrażania

### Etap 1 — fundament i gry z bazy (must-have)

1. Wspólne komponenty z sekcji „Zasady ogólne”.
2. Ładowanie `baza-pytan.json` i import własnych pytań.
3. **Quiz błyskawiczny** (własny, w stylu Kahoota, bez osadzania prawdziwego Kahoota):
   - Telewizor pokazuje pytanie i cztery odpowiedzi oznaczone kolorami i kształtami. Telefon pokazuje cztery wielkie przyciski.
   - Runda: 10 pytań. Czas z pola `timeSec`, host może go nadpisać.
   - Punkty za poprawność i szybkość, bonus za serię poprawnych odpowiedzi.
   - Po każdym pytaniu: poprawna odpowiedź, wyjaśnienie z bazy, ranking. Na końcu podium.
4. **5 sekund** (format inspirowany Ekipą WK):
   - Aktywny gracz ma 5 sekund, aby na głos wymienić 3 odpowiedzi na prompt z sekcji `piecSekund`.
   - Każdy zaczyna z 3 życiami (host może ustawić 5). Po czasie pozostali głosują na telefonach „zaliczone / niezaliczone”; większość decyduje, host rozstrzyga spory.
   - Zaliczenie = aktywny gracz wybiera następnego gracza na telefonie. Brak zaliczenia = utrata życia.
   - Gracz bez żyć odpada, ale nadal głosuje jako widz. Wygrywa ostatni z życiem.
   - Karty specjalne losowo co kilka rund: „Współpraca nie popłaca” (dwie osoby, 10 sekund, łącznie 6 odpowiedzi, przy błędzie oboje tracą życie), „Podwójne ryzyko” (6 odpowiedzi w 10 sekund; sukces odbiera życie przeciwnikowi, porażka kosztuje życie), „Zamiana” (wybrana osoba odpowiada zamiast aktywnego), „Kradzież życia” (po zaliczeniu zamiast wyznaczania następnego gracza).
   - Na telewizorze wielki timer i prompt; na telefonie aktywnego gracza wielki komunikat „MÓW!”; przyciski głosowania pojawiają się dopiero po czasie.
5. **Teleturniej żyć** (na silniku quizu, bez drugiego silnika):
   - Każdy ma 3 życia. Faza 1: wszyscy odpowiadają jednocześnie, błędna odpowiedź kosztuje życie.
   - Faza 2: gracz z poprawną odpowiedzią wyznacza następną osobę do odpowiedzi albo bierze pytanie na siebie — poprawna odpowiedź odbiera życie wskazanemu przeciwnikowi, błędna kosztuje własne życie.
   - Finał przy dwóch graczach: naprzemienne pytania, 10 sekund, błąd kosztuje życie.
   - Telewizor zawsze pokazuje życia wszystkich graczy.
6. **Blef** (z sekcji `blef`):
   - Telewizor pokazuje prawdziwy fakt z luką. Gracze wpisują na telefonach fałszywe uzupełnienia.
   - Odpowiedzi identyczne z poprawną (po normalizacji i aliasach) są odrzucane z komunikatem „to jest prawda, wymyśl kłamstwo”.
   - Potem głosowanie na prawdziwą odpowiedź spośród wymyślonych i prawdziwej, w losowej kolejności, bez autorów.
   - Punkty: za znalezienie prawdy oraz za każdego gracza, który zagłosował na twoje kłamstwo.
   - Po głosowaniu pokaż wyjaśnienie z bazy.

### Etap 2 — gry twórcze i refleks

7. **Rysunkowy głuchy telefon**:
   - Każdy zaczyna własny łańcuch jednocześnie: hasło → rysunek → podpis → rysunek → podpis itd.
   - 60 sekund na rysunek, 30 sekund na podpis. Trzy kolory, gumka, cofanie, czyszczenie. Bez narzędzia tekstowego i wypełniania.
   - Rysunki jako kreski wektorowe we współrzędnych znormalizowanych, przesyłane przez MQTT w rozsądnych paczkach; sprawdź rozmiar wiadomości przy gęstym rysowaniu i upraszczaj kreski, jeśli trzeba.
   - Przy 4 graczach dodatkowa runda rysowania, przy 5–6 łańcuch przechodzi przez całą ekipę.
   - Prezentacja łańcuchów etap po etapie na telewizorze, sterowana przez hosta.
   - Głosowanie na końcu: Największa katastrofa, Najlepszy rysunek, Najbardziej niezrozumiała interpretacja.
   - Obsłuż rozłączenie, powrót pod tą samą nazwą, pominięcie gracza i widza dołączającego w trakcie.
8. **Pixel Peek**:
   - Obraz na telewizorze stopniowo odzyskuje ostrość z mocnej pikselizacji. Obrazy własne/rysowane/emoji, bez cudzych grafik.
   - Wszyscy wpisują odpowiedź jednocześnie na telefonach, nie zgadują na głos. Wcześniejsza poprawna odpowiedź daje więcej punktów.
   - Zła próba blokuje gracza na 2 sekundy. Telefon prywatnie pokazuje „źle”, „blisko” albo „zgadnięte”. Telewizor nie pokazuje cudzych prób.
   - Rozpoznawanie: normalizacja tekstu, aliasy, tolerancja literówek jak w zasadach ogólnych. Host ma przycisk „zalicz mimo wszystko”.
9. **Czyje to zdanie?**:
   - Anonimowe osobiste odpowiedzi na prompt, potem zgadywanie autora każdej odpowiedzi.
   - Punkty za trafienie autora i za to, że nikt nie trafił twojej odpowiedzi.
10. **Refleks**:
    - Sygnał „TERAZ!” po losowym opóźnieniu, gracze wciskają wielki przycisk na telefonie.
    - Falstart karany blokadą w tej rundzie. 5 rund, punkty za miejsca.
    - Czas reakcji liczony względem sygnału hosta; uwzględnij opóźnienia sieci tak, żeby gra była uczciwa w obrębie jednej imprezy, i pokaż czasy w milisekundach.
11. **Zgodność par** (z sekcji `zgodnoscPar`):
    - Pary losowane co rundę; przy nieparzystej liczbie graczy jedna osoba jest sędzią albo gra z hostem.
    - Obie osoby niezależnie wpisują odpowiedź na ten sam prompt. Punkt tylko za zgodne odpowiedzi po normalizacji; host może zaliczyć ręcznie.
    - Telewizor ujawnia obie odpowiedzi.

### Etap 3 — Podłoga i finał wieczoru

12. **Podłoga**:
    - Siatka 4×4 pól z kategoriami na telewizorze. Dwie drużyny albo dwóch graczy; w trybie drużynowym pozostali głosują na telefonach.
    - Drużyna wybiera pole telefonem kapitana i odpowiada na pytanie z kategorii pola w 15 sekund, korzystając z sekcji `quiz`.
    - Poprawna odpowiedź zajmuje pole kolorem drużyny, błędna oddaje turę. Wygrywa linia 4 pól albo więcej pól po wyczerpaniu planszy.
    - Kategorie pól: Sylwester, Ciekawostki, Influencerzy, Polskie memy, Bydgoszcz, Muzyka, Sport, Geografia, Film i seriale, Internet. Pola oznaczaj tekstem i emoji, bez cudzych logo i zdjęć.
13. **Sylwestrowe odliczanie do północy**:
    - Host ręcznie uruchamia tryb odliczania, domyślnie do najbliższej północy czasu lokalnego hosta. Tryb testowy, np. 30 sekund. Ręczna korekta ±1 sekunda. Host jest źródłem prawdy dla czasu.
    - Ostatnia minuta: przyciemniony ekran, bardzo duże liczby. Cyfry i ksywki graczy rysowane fajerwerkami na canvasie.
    - Wibracje telefonów w ostatnich 10 sekundach, jeśli urządzenie pozwala.
    - O północy: nowy rok, imiona graczy, fajerwerki. Przez 60 sekund po północy dotykanie telefonu wystrzeliwuje na telewizorze fajerwerk w kolorze i z ksywką gracza.
    - Dźwięk opcjonalny i domyślnie wyłączony. Wake Lock, jeśli dostępny. Obsługa `prefers-reduced-motion`.
14. **Tablica wyników i nagrody wieczoru**: po każdej grze aktualizacja, na żądanie hosta ceremonia nagród z fajerwerkami i ksywkami graczy.

Jeśli zabraknie czasu, tnij od końca listy etapów, ale nie tnij testów ani obsługi rozłączeń. Lepiej trzy gry działające na żywo niż dziesięć, które wiszą na ekranie ładowania.

## Testy i kryteria gotowości

1. Tryb testowy z botami dla 4, 5 i 6 graczy przechodzi co najmniej jedną pełną rundę każdej wdrożonej gry.
2. Przetestuj: utratę żyć i odpadanie gracza, wyznaczanie przeciwnika, karty specjalne, remis, rozłączenie i powrót gracza pod tą samą nazwą, widza dołączającego w trakcie, pominięcie gracza przez hosta, import CSV i JSON, wyczerpanie puli pytań kategorii.
3. Po wdrożeniu przetestuj publiczną stronę GitHub Pages w prawdziwej przeglądarce: ładowanie bez błędów w konsoli, utworzenie pokoju, dołączenie telefonów (albo symulowanych klientów), rozpoczęcie każdej gry i przejście przez co najmniej jedną pełną rundę. Same testy jednostkowe nie wystarczą.
4. Sprawdź działanie na telefonie z Androidem i iPhonie: wielkie przyciski, brak przewijania w trakcie gry, wibracje, Wake Lock, zachowanie przy zablokowaniu ekranu i powrocie do gry.
5. W raporcie końcowym napisz wprost: co wdrożyłeś, co faktycznie przetestowałeś na publicznej stronie, czego nie przetestowałeś i dlaczego. Nie zgłaszaj gotowości na podstawie samych testów jednostkowych.

## Czego nie robić

- Nie osadzaj prawdziwego Kahoota w iframe i nie wysyłaj graczy poza wspólne lobby.
- Nie kopiuj pytań, tekstów, logo, grafik ani muzyki z Kahoota, Ekipy WK, Party Pit ani innych źródeł. Mechaniki tak, treść i identyfikacja nie.
- Nie dodawaj konta, analityki ani zewnętrznych serwisów poza istniejącą architekturą MQTT.
- Nie wysyłaj sekretów gry do widoków graczy, którzy nie mogą ich znać.
- Nie zmieniaj zasad istniejących gier Impostor i Kto najprędzej… bez wyraźnej potrzeby; jeśli musisz dotknąć wspólnego kodu, przetestuj je ponownie.
