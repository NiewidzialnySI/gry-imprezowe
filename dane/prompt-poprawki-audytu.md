# Prompt dla Claude'a: poprawki bazy pytań po audycie

Pracujesz nad repozytorium `NiewidzialnySI/gry-imprezowe`. Twoim zadaniem jest wyłącznie zastosowanie poprawek z audytu `dane/audyt-2026-12-29.md` do pliku `dane/baza-pytan.json` oraz, tylko jeśli to konieczne do obsługi poprawionych danych, minimalna zmiana kodu gry. Po każdej zmianie JSON-a uruchom `node dane/zbuduj.js`, żeby wygenerować aktualny `dane/baza-pytan.js`, i dołącz oba pliki do commita. Nie edytuj `dane/baza-pytan.js` ręcznie. Nie wdrażaj w tym zadaniu nowych gier ani funkcji spoza audytu.

Audyt sprawdził wszystkie 360 pozycji bazy: quiz 200/200, blef 40/40, piecSekund 80/80, zgodnoscPar 40/40. Zawiera 171 zgłoszeń w tabelach `id | problem | poprawka | link do źródła`, w kolejności:

1. Błędne odpowiedzi, wyjaśnienia, nieaktualność i wieloznaczność (quiz i blef) — 32 zgłoszenia, w tym 6 twardych błędów odpowiedzi.
2. Aliasy (blef i quiz) — 22 zgłoszenia.
3. piecSekund za trudne / niejasne / sporne w 5 sekund — 28 zgłoszeń na 80.
4. zgodnoscPar z małą szansą na tę samą odpowiedź — 23 zgłoszenia na 40.
5. Duplikaty semantyczne — 46 grup.
6. Błędy językowe i redakcyjne — 18 zgłoszeń.
7. Inne: przewidywalny układ `correctIndex` w quiz-31–quiz-40 oraz pozycja niepewna quiz-39.

## Zasady pracy

1. Zastosuj każde zgłoszenie z audytu. Nie pomijaj zgłoszeń dlatego, że wydają się drobne. Jeśli zgłoszenie dotyczy pozycji występującej w kilku sekcjach audytu, zastosuj wszystkie poprawki dotyczące tego `id`.
2. Trzymaj się poprawki podanej w audycie. Nie wymyślaj własnych faktów, odpowiedzi ani wyjaśnień. Jeśli poprawka z audytu jest niejednoznaczna albo sprzeczna z inną poprawką dla tego samego `id`, zatrzymaj się przy tej pozycji, oznacz ją w raporcie jako wymagającą decyzji i przejdź do pozostałych.
3. Pozycje oznaczone w audycie jako „niepewne” (m.in. quiz-39, blef-19, syl-40) usuń z bazy, chyba że audyt podaje dla nich konkretną poprawkę ze źródłem. Nie zostawiaj w bazie faktów bez wiarygodnego potwierdzenia.
4. Jeśli audyt każe usunąć pozycję, usuń ją i zaktualizuj liczby w `meta`. Nie zastępuj usuniętych pozycji nowymi pytaniami własnego autorstwa. Wyjątek: jeśli audyt podaje gotowe zastępcze sformułowanie polecenia piecSekund albo pytania zgodnoscPar, użyj go.
5. Zachowaj istniejący schemat JSON i nazwy pól. Jedyna dopuszczalna zmiana schematu: opcjonalne pole `options` (lista 3–4 krótkich opcji) w sekcji `zgodnoscPar`, jeśli audyt proponuje zawężenie pytania do wyboru. Jeśli dodasz `options`, zaktualizuj kod gry Zgodność par tak, aby pokazywał opcje jako przyciski, a pytania bez `options` nadal działały jak dotychczas.
6. Po poprawkach każde pytanie quiz ma dokładnie 4 różne odpowiedzi i dokładnie jedną poprawną, a `correctIndex` (liczony od 0) wskazuje poprawną odpowiedź. Przemieszaj układ odpowiedzi w quiz-31–quiz-40 zgodnie z audytem i sprawdź, czy w całej sekcji quiz rozkład `correctIndex` nie jest przewidywalny.
7. Aliasy dopisuj dokładnie tak, jak proponuje audyt: bez polskich znaków, warianty pisowni, liczby słownie i cyframi, synonimy i typowe odmiany. Nie usuwaj istniejących poprawnych aliasów.
8. Duplikaty semantyczne rozstrzygaj według audytu: zostaw wersję wskazaną w audycie, pozostałe usuń albo przeredaguj dokładnie według poprawki. Zwróć szczególną uwagę na fakty powtarzające się między quiz i blef.
9. Poprawki językowe zastosuj dosłownie. Nie zmieniaj stylu ani treści pozostałych pozycji.
10. Nie kopiuj pytań z Kahoota, teleturniejów, Ekipy WK ani innych gier. Źródła z audytu służą wyłącznie weryfikacji faktów.
11. Zaktualizuj `meta`: wersję bazy, datę oraz liczby pozycji w sekcjach i kategoriach, jeśli zmieniły się po usunięciach.

## Walidacja po poprawkach

Uruchom programową walidację poprawionej bazy i pokaż jej wynik:

- JSON parsuje się poprawnie.
- Liczby pozycji w sekcjach i kategoriach quiz zgadzają się z `meta`.
- Brak duplikatów `id` oraz duplikatów pytań/promptów/faktów po normalizacji tekstu (małe litery, bez polskich znaków, bez interpunkcji i zbędnych spacji).
- Każde pytanie quiz ma dokładnie 4 różne odpowiedzi i `correctIndex` w zakresie 0–3.
- Każdy fakt blef zawiera lukę `___`, niepustą `correctAnswer` i co najmniej jeden alias.
- Każde polecenie piecSekund zaczyna się od „Wymień 3”.
- Każde pytanie zgodnoscPar ma niepusty `prompt`; jeśli ma `options`, lista zawiera 3–4 różne, niepuste opcje.
- Żadna pozycja oznaczona w audycie jako niepewna nie została w bazie bez poprawki ze źródłem.

Jeśli gra ładuje bazę z `dane/baza-pytan.json`, przetestuj publiczną stronę w prawdziwej przeglądarce: ładowanie bez błędów w konsoli, utworzenie pokoju i rozpoczęcie co najmniej jednej gry korzystającej z bazy (quiz albo blef) oraz jednej pełnej rundy. Same testy jednostkowe nie wystarczą.

## Raport końcowy

W raporcie podaj:

1. Listę zastosowanych poprawek pogrupowaną według sekcji audytu, z liczbą zgłoszeń w każdej sekcji.
2. Listę usuniętych pozycji (`id` i powód z audytu).
3. Listę pozycji, których nie udało się poprawić, z powodem. Jeśli nie ma takich pozycji, napisz to wprost.
4. Wynik walidacji programowej i testu publicznej strony, w tym czego nie przetestowałeś i dlaczego.
5. Nowe liczby pozycji w sekcjach i kategoriach po poprawkach.

Pracuj na osobnej gałęzi i przygotuj pull request z opisem zawierającym powyższy raport. Nie zgłaszaj gotowości, dopóki walidacja nie przejdzie, a publiczna strona nie zostanie przetestowana.
