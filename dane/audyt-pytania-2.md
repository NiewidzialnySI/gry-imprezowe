# Audyt pytań quizowych spoza bazy — gry/pytania.js

Data audytu: 2026-12-29
Repozytorium: https://github.com/NiewidzialnySI/gry-imprezowe
Plik: `gry/pytania.js`, gałąź `main`, commit `4f95c97093613e71b32f0f3383ec2044f34709b3`
Zakres: kategorie Bydgoszcz, Muzyka, Sport, Geografia, Film i seriale, Internet, Wiedza ogólna — pytania własne z pliku, niepochodzące z `dane/baza-pytan.json`. Kategorie Sylwester, Ciekawostki, Influencerzy i Polskie memy pochodzą z `dane/baza-pytan.js` i są poza zakresem tego audytu. Wszystkie siedem kategorii z zakresu istnieje w pliku. Kodu nie zmieniano, pull requesta nie robiono.

Każde pytanie zweryfikowano w internecie w źródłach pierwotnych lub wiarygodnych (m.in. bydgoszcz.pl i instytucje miejskie, GUS, gov.pl, Britannica, federacje sportowe, oficjalne strony artystów, firm i franczyz), stan na 2026-12-29. Szukano błędnej zaznaczonej odpowiedzi, dwóch poprawnych odpowiedzi, nieaktualności, wieloznaczności i błędów językowych.

## Podsumowanie

| Kategoria | Pytań | OK | Z problemami | Niepewne |
|---|---:|---:|---:|---:|
| Bydgoszcz | 11 | 7 | 4 | 0 |
| Muzyka | 10 | 10 | 0 | 0 |
| Sport | 10 | 5 | 5 | 0 |
| Geografia | 10 | 6 | 4 | 0 |
| Film i seriale | 10 | 9 | 1 | 0 |
| Internet | 11 | 10 | 1 | 0 |
| Wiedza ogólna | 11 | 11 | 0 | 0 |
| **Razem** | **73** | **58** | **15** | **0** |

Sprawdzono wszystkie 73 pytania z zakresu; żadnego nie pominięto i żadne nie zostało oznaczone jako niepewne. Najpoważniejsze znaleziska: w Bydgoszczy pytanie o rzekę ma dwie poprawne odpowiedzi (Brda i Wisła), a rzeźba „Przechodzący przez rzekę” jest przypisana Igorowi Mitorajowi zamiast Jerzemu Kędziorze; w Geografii Egipt też dopuszcza dwie obronne odpowiedzi, a długość Wisły w wyjaśnieniu jest nieaktualna. Żadna inna zaznaczona odpowiedź nie jest wprost fałszywa; reszta problemów to wieloznaczności, nieścisłe wyjaśnienia i nieaktualne nazwy.

## Tabela problemów

### Bydgoszcz

| Pytanie (treść + zaznaczona odpowiedź) | Problem | Poprawka | Link do źródła |
|---|---|---|---|
| „Jaka rzeka płynie przez Bydgoszcz?” — zaznaczona: **Brda** (błędne m.in. Wisła); wyjaśnienie: „Wisła jest tuż obok, ale przez centrum płynie Brda.” | **Dwie poprawne odpowiedzi i błędne wyjaśnienie.** Przez Bydgoszcz przepływają i Brda (ok. 26 km w granicach miasta), i Wisła (ok. 14 km, wschodnia granica miasta, przy Fordonie). Wisła nie jest więc „tuż obok” miasta — jest jego rzeką graniczną, a od 1973 r. (włączenie Fordonu) płynie wzdłuż bydgoskich dzielnic. Gracz wybierający Wisłę ma rację. | Doprecyzować pytanie, np.: „Jaka rzeka płynie przez centrum Bydgoszczy?” albo „Która rzeka jest osią Starego Miasta w Bydgoszczy?” — wtedy Brda jest jedyną poprawną odpowiedzią. Wyjaśnienie zmienić na: „Przez centrum płynie Brda; Wisła wyznacza wschodnią granicę miasta przy Fordonie.” | https://pl.wikipedia.org/wiki/Mosty_w_Bydgoszczy oraz https://czasopisma.ukw.edu.pl/index.php/kronika-bydgoska/article/download/1208/1303 |
| „Jak nazywa się rzeźba Igora Mitoraja nad Brdą w Bydgoszczy?” — zaznaczona: **Przechodzący przez rzekę** | **Błędny autor w treści pytania.** Tytuł rzeźby jest poprawny, ale jej autorem nie jest Igor Mitoraj, tylko częstochowski rzeźbiarz **Jerzy Kędziora** (rzeźba balansująca odsłonięta 1 maja 2004 r., w dniu wejścia Polski do UE). Pytanie uczy fałszywego faktu, nawet jeśli zaznaczona odpowiedź jest właściwa. | Zmienić treść na: „Jak nazywa się rzeźba Jerzego Kędziory balansująca na linie nad Brdą w Bydgoszczy?” Odpowiedź i wyjaśnienie mogą zostać. | https://www.artbalance.pl/szlak-bydgoszcz-przechodzacy-przez-rzeke oraz https://pl.wikipedia.org/wiki/Przechodz%C4%85cy_przez_rzek%C4%99 |
| „Jak nazywa się bydgoska hala widowiskowo-sportowa nad Brdą?” — zaznaczona: **Łuczniczka** | **Nieaktualna/niepełna nazwa.** Od 2019 r. hala nosi nazwę sponsorską **Immobile Łuczniczka** i pod taką nazwą figuruje nadal w materiałach Bydgoskiego Centrum Sportu (zarządcy obiektu) oraz w oficjalnym serwisie turystycznym miasta. Sama „Łuczniczka” to nazwa potoczna/historyczna; wśród podanych opcji jest jedyną sensowną, więc pytanie działa, ale jako pytanie o nazwę jest nieprecyzyjne. | Zmienić poprawną odpowiedź na „Immobile Łuczniczka” (ewentualnie dodać w wyjaśnieniu, że potocznie mówi się „Łuczniczka”, od posągu Łuczniczki). | https://www.bcsbydgoszcz.pl/luczniczka-obiekt oraz https://www.bydgoszcz.pl/aktualnosci/tresc/hala-luczniczka-z-nowa-nazwa/ |
| „Do jakiego włoskiego miasta bywa porównywana Bydgoszcz przez nadbrzeżne spichlerze?” — zaznaczona: **Do Wenecji**; wyjaśnienie: „Mówi się o niej «Wenecja Północy».” | **Odpowiedź poprawna, ale przesłanka pytania myląca.** Bydgoszcz rzeczywiście bywa nazywana „Wenecją Północy”, lecz z powodu układu wodnego (Brda, Wisła, Młynówka, Kanał Bydgoski), a „Wenecja Bydgoska” to zwyczajowa nazwa XIX- i XX-wiecznych **kamienic** nad Młynówką w pobliżu Wyspy Młyńskiej — nie spichlerzy. Spichrze nad Brdą to osobny symbol miasta. | Zmienić treść na: „Do jakiego włoskiego miasta porównywana jest Bydgoszcz, nazywana «Wenecją Północy»?” albo „Jak nazywa się zespół kamienic nad Młynówką, od którego Bydgoszcz zyskała porównanie do Wenecji?” (odpowiedź: Wenecja Bydgoska). | https://www.bydgoszcz.pl:443/kategoria/tresc/estetyczne-zmiany-w-bydgoskiej-wenecji/ oraz https://www.polska.travel/wp-content/uploads/2025/10/WSZYSTKO-CO._PL.pdf |

### Muzyka i Sport

| Pytanie (kategoria, treść + zaznaczona odpowiedź) | Problem | Poprawka | Link do źródła |
|---|---|---|---|
| Sport: „Ilu zawodników jednej drużyny jest na boisku w piłce nożnej?” — „Jedenastu” | Drobna nieścisłość: 11 to skład maksymalny / pełny. Przepisy mówią o drużynie liczącej **maksymalnie** 11 zawodników, a mecz może toczyć się w mniejszym składzie (np. po czerwonej kartce), byle nie mniej niż 7. Dosłownie pytanie sugeruje, że zawsze jest ich jedenastu. | „Ilu zawodników jednej drużyny gra w pełnym składzie w piłce nożnej?” albo „Ilu maksymalnie zawodników jednej drużyny może być na boisku…?”. Wyjaśnienie „Razem z bramkarzem” jest poprawne. | [IFAB, Laws of the Game 2016/17 (PDF)](https://theifab.com/downloads/laws-of-the-game-2016-17?l=es) — Law 3: „each with a maximum of eleven players; one must be the goalkeeper. A match may not start or continue if either team has fewer than seven players.” |
| Sport: „Ilu zawodników jednej drużyny jest na boisku w siatkówce?” — „Sześciu”; wyjaśnienie: „Sześciu na boisku, w tym libero.” | Odpowiedź poprawna, ale wyjaśnienie wprowadza w błąd: libero **nie zawsze** jest jednym z sześciu na boisku. Libero wchodzi tylko za zawodnika linii obrony, nie gra w linii ataku i nie może być na boisku przez cały mecz; w danym momencie na boisku może nie być żadnego libero (a zgłoszonych może być dwóch, gra co najwyżej jeden). | Wyjaśnienie: „Sześciu na boisku; libero może zastępować zawodnika linii obrony, ale nie jest siódmym graczem.” | [FIVB — Basic Rules](https://www.fivb.com/volleyball/the-game/basic-rules/) — sześciu graczy na boisku; libero zastępuje gracza linii obrony i „cannot be on the court for the whole game”. |
| Sport: „Ile punktów daje rzut za linią w koszykówce?” — „Trzy”; wyjaśnienie: „Rzut za linią sześć i siedemdziesiąt pięć.” | Wieloznaczność i błąd językowy w wyjaśnieniu. Pytanie nie mówi, za którą linią — chodzi o linię rzutów za trzy punkty, ale tego brakuje. Wyjaśnienie jest urwane (brak jednostki i sensu: „sześć i siedemdziesiąt pięć”) i nieprecyzyjne: 6,75 m to promień łuku w przepisach FIBA mierzony od punktu pod środkiem kosza, a przy liniach bocznych odległość wynosi 6,60 m; w NBA łuk ma 7,24 m. (W odmianie 3x3 rzut zza tej samej linii daje 2 punkty, więc warto doprecyzować „w koszykówce 5x5”.) | Pytanie: „Ile punktów daje celny rzut zza linii rzutów za trzy punkty w koszykówce?” Wyjaśnienie: „W przepisach FIBA łuk linii za trzy punkty ma promień 6,75 m od punktu pod środkiem kosza.” | [FIBA, Official Basketball Rules 2024 (PDF)](https://assets.fiba.basketball/image/upload/documents-corporate-fiba-official-rules-2024-v10a.pdf) — art. 2.5.4 (łuk 6,75 m, linie równoległe 0,90 m od linii bocznych) i art. 16.2.1 (rzut z obszaru za trzy punkty = 3 punkty). |
| Sport: „Który turniej tenisowy rozgrywa się na trawie w Londynie?” — „Wimbledon” | Sformułowanie sugeruje jedyny taki turniej, a to nieprawda: w Londynie na trawie rozgrywane są też Queen's Club Championships (obecnie HSBC Championships, West Kensington, ATP/WTA 500). Wśród podanych odpowiedzi Wimbledon jest jedyną poprawną, więc pytanie działa tylko dzięki zestawowi opcji. Wyjaśnienie o białych strojach jest poprawne (obowiązuje strój „prawie całkowicie biały”, z wyjątkiem ciemnych spodenek pod spódnicą u kobiet od 2023 r.). | „Który z tych turniejów wielkoszlemowych rozgrywa się na trawie w Londynie?” | [Queen's Club Championships](https://en.wikipedia.org/wiki/Queen's_Club_Championships) — turniej na kortach trawiastych w Queen's Club w Londynie; [Wimbledon — lokalizacje AELTC](https://jobs.wimbledon.com/branches) — korty trawiaste w SW19. |
| Sport: „Jaki kolor ma koszulka lidera Tour de France?” — „Żółty” | Wieloznaczność: Tour de France ma czterech liderów klasyfikacji i cztery koszulki lidera — żółtą (klasyfikacja generalna), zieloną (punktowa), białą (młodzieżowa) i białą w czerwone grochy (górska). Dwie błędne odpowiedzi („Zielony”, „Biały”) też są kolorami koszulek liderów, więc bez doprecyzowania pytanie ma więcej niż jedną obronną odpowiedź. | „Jaki kolor ma koszulka lidera klasyfikacji generalnej Tour de France?” Wyjaśnienie doprecyzować: „Żółta koszulka to symbol lidera klasyfikacji generalnej.” | [letour.fr — Four jerseys for four men](https://www.letour.fr/en/news/2023/four-jerseys-for-four-men/1316750) — żółta, biała, zielona i w grochy dla liderów czterech klasyfikacji. |

### Geografia i Film i seriale

| Pytanie (kategoria, treść + zaznaczona odpowiedź) | Problem | Poprawka | Link do źródła |
|---|---|---|---|
| Geografia: „Jaka jest najdłuższa rzeka w Polsce?” → Wisła; wyjaśnienie: „Wisła ma około 1047 kilometrów.” | Odpowiedź poprawna, ale wyjaśnienie nieaktualne według GUS: od 2010 r. oficjalna długość Wisły (bez delty, wg cyfrowej Mapy Podziału Hydrograficznego Polski) to 1022 km; 1047 km to dawna wartość, wciąż spotykana m.in. w materiałach edukacyjnych ZPE. | Wyjaśnienie: „Wisła ma według GUS około 1022 kilometry.” (ew. z dopiskiem o dawnej wartości 1047 km). | https://stat.gov.pl/files/gfx/portalinformacyjny/pl/defaultaktualnosci/5515/1/26/1/maly_rocznik_statystyczny_polski_2024.pdf |
| Geografia: „Które morze oblewa polskie wybrzeże?” → Bałtyckie; wyjaśnienie: „Polskie wybrzeże ma około 500 kilometrów.” | Odpowiedź poprawna, wyjaśnienie nieprecyzyjne: ok. 500 km to wybrzeże otwartego morza (bez zalewów Szczecińskiego i Wiślanego); całkowita polska linia brzegowa podawana jest jako ponad 770 km. Bez doprecyzowania liczba wprowadza w błąd. | Wyjaśnienie: „Polskie wybrzeże otwartego morza ma około 500 kilometrów, a cała linia brzegowa ponad 770 kilometrów.” albo usunąć liczbę. | https://www.gov.pl/attachment/9accd16e-931e-4ab0-acd2-ce890c6ba72d oraz https://www.climatechangepost.com/countries/poland/coastal-erosion/ |
| Geografia: „Jaka jest stolica Hiszpanii?” → Madryt; wyjaśnienie: „Barcelona jest większa kulturalnie, ale stolicą jest Madryt.” | Odpowiedź poprawna, wyjaśnienie wadliwe: „większa kulturalnie” jest subiektywne i nieweryfikowalne, a sugestia, że Barcelona jest „większa”, jest myląca — Madryt jest stolicą i największym miastem Hiszpanii (ok. 3,49 mln mieszkańców gminy wobec ok. 1,73 mln Barcelony, dane INE na 1.01.2026). | Wyjaśnienie: „Madryt jest stolicą i największym miastem Hiszpanii; Barcelona jest stolicą Katalonii.” | https://www.mappr.co/thematic-maps/biggest-cities-spain/ |
| Geografia: „Na którym kontynencie leży Egipt?” → „W Afryce”, błędna: „W Azji”; wyjaśnienie: „Część Egiptu, Synaj, leży w Azji.” | Dwie obronne odpowiedzi / wieloznaczność: Egipt jest państwem transkontynentalnym — większość terytorium leży w Afryce, ale Półwysep Synaj w Azji, co samo wyjaśnienie przyznaje. Odpowiedź „W Azji” nie jest jednoznacznie błędna przy tak postawionym pytaniu. | Zmienić pytanie na: „Na którym kontynencie leży większość terytorium Egiptu?” albo wymienić odpowiedź „W Azji” na inną (np. „W Australii i Oceanii”). | https://www.ebsco.com/research-starters/politics-and-government/egyptian-control-over-trade-routes/ |
| Film i seriale: „Jak ma na imię lew z „Króla Lwa”?” → Simba; błędne: Mufasa, Scar, Kovu; wyjaśnienie: „Mufasa to jego ojciec.” | Wieloznaczność / kilka poprawnych odpowiedzi: w filmie występuje kilka lwów — Simba jest głównym bohaterem, ale Mufasa (ojciec) i Scar (wuj) też są lwami z „Króla Lwa”, a Kovu jest lwem z kontynuacji („Król Lew II”). Pytanie nie wskazuje, o którego lwa chodzi. | Zmienić pytanie na: „Jak ma na imię główny bohater „Króla Lwa”, syn Mufasy?” | https://thedirect.com/article/the-lion-king-family-tree-mufasa-scar-simba |

### Internet i Wiedza ogólna

| Pytanie (kategoria, treść + zaznaczona odpowiedź) | Problem | Poprawka | Link do źródła |
|---|---|---|---|
| Internet: „Jak nazywa się znak # używany do oznaczania tematów w mediach społecznościowych?” → „Hasztag” | Drobna nieścisłość terminologiczna. W podstawowym znaczeniu hasztag to słowo lub wyrażenie poprzedzone znakiem # (np. #sylwester), a sam znak # to kratka (ang. hash). Słowniki angielskie dopuszczają też wtórne, metonimiczne użycie „hashtag” na sam znak, więc odpowiedź jest zrozumiała i wśród podanych opcji (Cudzysłów / Gwiazdka / Ukośnik) jednoznaczna — ale sformułowanie pytania jest nieprecyzyjne. | Przeformułować pytanie na: „Jak nazywamy słowo poprzedzone znakiem #, używane do oznaczania tematów w mediach społecznościowych?” Odpowiedź „Hasztag” zostaje bez zmian. | https://pl.wikipedia.org/wiki/Hasztag oraz https://www.merriam-webster.com:443/dictionary/hashtag |

## Pytania niepewne

Żadne pytanie nie zostało oznaczone jako niepewne; wszystkie fakty udało się potwierdzić lub obalić wiarygodnymi źródłami. Poniżej potwierdzenia per część audytu.

### Bydgoszcz

Brak. Każde z 11 pytań udało się potwierdzić lub obalić w wiarygodnych źródłach (oficjalne serwisy miasta i obiektów, muzeum, uczelnia/gov.pl, encyklopedia).

### Muzyka i Sport

Brak. Każde z 20 pytań udało się potwierdzić lub zakwestionować na podstawie wiarygodnych źródeł (federacje sportowe IFAB/FIVB/FIBA, EBU, WTA, Britannica, Narodowy Instytut Fryderyka Chopina, oficjalne strony artystów i organizatorów).

### Geografia i Film i seriale

Brak. Każde z 20 pytań udało się potwierdzić lub zakwestionować na podstawie wiarygodnych źródeł (dane instytucji państwowych: GUS, gov.pl, INE; encyklopedie: Britannica; oficjalne strony franczyz: harrypotter.com, starwars.com; bazy i katalogi filmowe).

### Internet i Wiedza ogólna

Brak. Wszystkie 22 pytania udało się potwierdzić wiarygodnymi źródłami; żadne nie wymaga oznaczenia „niepewne”.

## Pytania OK

### OK (7 pytań)

- „Jak nazywa się wyspa w centrum Bydgoszczy z dawnymi młynami i spichlerzami?” — **Wyspa Młyńska**. Potwierdza Muzeum Okręgowe: wyspa otoczona wodami Brdy, dawny ośrodek młynarstwa ze spichlerzami, dziś miejsce spacerów. Źródło: https://muzeum.bydgoszcz.pl/ludzie-i-technika/wyspa-mlynska/
- „Z którą rzeką Brdę łączy Kanał Bydgoski?” — **Z Notecią**. Kanał biegnie z Bydgoszczy (Okole) do Nakła nad Notecią; Warta i Odra są dalszymi ogniwami drogi wodnej Wisła–Odra, ale kanał bezpośrednio łączy Brdę z Notecią, więc odpowiedź jest jednoznaczna. Źródło: https://www.gov.pl/web/gddkia-bydgoszcz/znane-i-nieznane-ciekawe-miejsca-przy-drogach-krajowych-w-na-kujawach-i-pomorzu
- „Jak nazywa się gmach opery w Bydgoszczy?” — **Opera Nova**. Potwierdza oficjalna strona instytucji. Źródło: https://opera.bydgoszcz.pl/
- „W którym województwie leży Bydgoszcz?” — **Kujawsko-pomorskim**. Wyjaśnienie o wspólnym dzieleniu roli stolicy z Toruniem jest poprawnym uproszczeniem (wojewoda w Bydgoszczy, sejmik i marszałek w Toruniu). Źródło: https://zpe.gov.pl/a/mapa-administracyjna-polski/D14B88qSv
- „Jaki sport kojarzy się ze stadionem Polonii Bydgoszcz?” — **Żużel**. ŻKS Polonia Bydgoszcz to klub żużlowy grający na Stadionie Miejskim im. Marszałka Józefa Piłsudskiego przy ul. Sportowej 2; żadna z pozostałych opcji (siatkówka, hokej, szermierka) nie jest z tym stadionem kojarzona, więc odpowiedź jest jednoznaczna. Źródło: https://pl.wikipedia.org/wiki/Polonia_Bydgoszcz_(%C5%BCu%C5%BCel)
- „Jaka duża dzielnica Bydgoszczy leży nad Wisłą i była kiedyś osobnym miastem?” — **Fordon**. Oficjalny serwis miasta potwierdza: osobne miasteczko włączone do Bydgoszczy w 1973 r. Źródło: https://www.bydgoszcz.pl/rozwoj-i-srodowisko/rewitalizacja/aktualnosci/tresc/news/rewitalizacja-starego-fordonu-ciekawe-odkrycia-a/
- „Czyje imię nosi Uniwersytet w Bydgoszczy?” — **Kazimierza Wielkiego**. Uniwersytet Kazimierza Wielkiego w Bydgoszczy (UKW) to publiczna uczelnia w mieście; pozostałe opcje to patroni uczelni w innych miastach. Źródło: https://pl.wikipedia.org/wiki/Uniwersytet_Kazimierza_Wielkiego_w_Bydgoszczy

### Pytania OK

#### Muzyka (10)

1. „Kto śpiewał „Dancing Queen”?” — ABBA. ([źródło](https://en.wikipedia.org/wiki/Dancing_Queen))
2. „Ile strun ma standardowa gitara klasyczna?” — 6; wyjaśnienie ze strojem E A D G H E poprawne w polskiej notacji (H = B naturalne). ([Britannica](https://www.britannica.com/art/guitar))
3. „Kto skomponował „Cztery pory roku”?” — Antonio Vivaldi; cztery koncerty skrzypcowe, napisane ok. 1720 r. ([Britannica](https://www.britannica.com/topic/The-Four-Seasons-by-Vivaldi))
4. „Który polski kompozytor napisał Poloneza As-dur?” — Fryderyk Chopin (op. 53; istnieje też młodzieńczy Polonez As-dur WN 3, również Chopina, więc odpowiedź jednoznaczna). ([Narodowy Instytut Fryderyka Chopina](https://chopin.nifc.pl/pl/chopin/gatunki/6_polonezy))
5. „Który zespół wykonuje piosenkę „Last Christmas”?” — Wham!; wydana 3 grudnia 1984 r. ([źródło](https://en.wikipedia.org/wiki/Last_Christmas))
6. „W jakim zespole śpiewał Freddie Mercury?” — Queen; „Bohemian Rhapsody” to najlepiej sprzedający się singiel zespołu w Wielkiej Brytanii, więc wyjaśnienie o „największym hicie” jest obronne. ([oficjalna strona Freddiego Mercury'ego](https://freddiemercury.com/bio/), [Official Charts](https://www.officialcharts.com/chart-news/queens-bestselling-singles-on-the-official-uk-singles-chart__24760/))
7. „Który z tych instrumentów jest dęty blaszany?” — Trąbka; flet, klarnet i obój to instrumenty dęte drewniane. ([Britannica Kids](https://kids.britannica.com/kids/article/wind-instrument/600423))
8. „Kto wygrał Eurowizję Junior dla Polski w 2019 roku?” — Viki Gabor; Roksana Węgiel wygrała w 2018 r., zgodnie z wyjaśnieniem. ([EBU](https://www.ebu.ch/news/2019/11/poland-wins-17th-junior-eurovision-song-contest))
9. „Który instrument ma 88 klawiszy w standardowej wersji?” — Fortepian; standardowy manuał organów ma 61 klawiszy, więc żadna błędna odpowiedź nie konkuruje. ([Britannica](https://www.britannica.com/art/check-piano))
10. „Który zespół wydał album „Abbey Road”?” — The Beatles (1969); okładka z przejściem dla pieszych przed studiem EMI. ([źródło](https://en.wikipedia.org/wiki/Abbey_Road))

#### Sport (5)

1. „W którym mieście odbyły się Letnie Igrzyska Olimpijskie w 2024 roku?” — W Paryżu; Paryż gościł letnie igrzyska po raz trzeci (1900, 1924, 2024). ([źródło](https://en.wikipedia.org/wiki/2024_Summer_Olympics))
2. „W jakim sporcie sławę zdobył Adam Małysz?” — W skokach narciarskich; czterokrotny zdobywca Kryształowej Kuli (2000/2001, 2001/2002, 2002/2003, 2006/2007). ([lista zdobywców Pucharu Świata](https://pl.wikipedia.org/wiki/Lista_zdobywc%C3%B3w_Pucharu_%C5%9Awiata_w_skokach_narciarskich))
3. „W jakim sporcie jest znana Iga Świątek?” — W tenisie; wygrywała turnieje wielkoszlemowe (do końca 2026 r. sześć tytułów singlowych). ([WTA](https://www.wtatennis.com/players/326408/iga-swiatek/record))
4. „Z jakiego kraju pochodzi sumo?” — Z Japonii; określane jako japoński sport narodowy. ([źródło](https://en.wikipedia.org/wiki/Sumo))
5. „Ile trwa podstawowy czas meczu piłki nożnej (bez dogrywki)?” — 90 minut; dwie połowy po 45 minut (doliczenie czasu za przerwy nie zmienia podstawowego czasu). ([IFAB, Law 7](https://www.theifab.com/laws/latest/the-duration-of-the-match/))

### OK — Geografia (6)

- Jaka jest stolica Australii? (Canberra)
- Jaki jest najwyższy szczyt Polski? (Rysy — polski wierzchołek 2499 m n.p.m.; wyższy środkowy wierzchołek masywu leży na Słowacji, co nie podważa odpowiedzi)
- Które państwo jest najmniejsze na świecie? (Watykan — ok. 0,44–0,49 km², czyli „około pół kilometra kwadratowego”)
- Przez które miasto płynie Sekwana? (Przez Paryż)
- Jakie jest najgłębsze jezioro w Polsce? (Hańcza — ponad 100 m, wg GUS 108,5 m)
- Jaki jest największy ocean na Ziemi? (Spokojny — ok. jednej trzeciej powierzchni planety, NOAA)

### OK — Film i seriale (9)

- Kto wyreżyserował „Titanica”? (James Cameron, film z 1997 r.)
- Jak nazywa się główny bohater serii o czarodzieju z blizną na czole? (Harry Potter; autorka J.K. Rowling)
- Kto jest autorem książek o Wiedźminie? (Andrzej Sapkowski; bohater Geralt z Rivii — pytanie książkowe w kategorii filmowej, ale fakt poprawny)
- Jak nazywa się zielony ogr z kreskówki studia DreamWorks? (Shrek, pierwszy film 2001 r.)
- W którym serialu występuje chemik Walter White? (Breaking Bad, 2008–2013)
- Z jakiego filmu pochodzi zdanie „Niech Moc będzie z tobą”? (Z „Gwiezdnych wojen”)
- Który polski serial opowiada o rodzinie Mostowiaków? („M jak miłość”, emitowany od 2000 r., nadal w emisji)
- W którym filmie chłopiec zostaje sam w domu na święta i broni się przed włamywaczami? („Kevin sam w domu”, 1990 r.)
- Jak nazywają się bohaterowie kreskówki o kocie i myszy? (Tom i Jerry; Sylwester goni kanarka Tweety'ego, więc dystraktor nie tworzy drugiej poprawnej odpowiedzi)

### Lista OK

#### Internet (10)

1. „Co oznacza skrót WWW?” → World Wide Web. Wyjaśnienie o Timie Bernersie-Lee zgodne z faktami. Źródło: https://pl.wikipedia.org/wiki/World_Wide_Web
2. „Kto jest współzałożycielem Facebooka?” → Mark Zuckerberg. Facebook uruchomiono 4 lutego 2004 r.; pozostali dystraktorzy (Elon Musk, Jeff Bezos, Bill Gates) nie są współzałożycielami. Źródło: https://www.britannica.com/money/Mark-Zuckerberg
3. „Jak nazywał się serwis X przed zmianą nazwy w 2023 roku?” → Twitter. Rebranding nastąpił w lipcu 2023 r., wcześniejsze logo z niebieskim ptakiem — zgodnie z wyjaśnieniem. Źródło: https://blog.hootsuite.com/social-media-updates/twitter/goodbye-twitter-hello-x/
4. „Co oznacza skrót AI?” → Sztuczna inteligencja (ang. artificial intelligence). Źródło: https://pl.wikipedia.org/wiki/Sztuczna_inteligencja
5. „Co oznacza skrót DM w mediach społecznościowych?” → Wiadomość prywatna (ang. direct message). Źródło: https://www.oxfordlearnersdictionaries.com/us/definition/english/dm_1
6. „Jak nazywa się sklep z aplikacjami na telefonach Apple?” → App Store. Wyjaśnienie o Google Play dla Androida poprawne. Źródło: https://support.apple.com/guide/iphone/get-apps-iphc90580097/18.0/ios/18.0
7. „Jak nazywamy fałszywą, wprowadzającą w błąd wiadomość rozsyłaną w sieci?” → Fake news. Spam, cookie i pop-up nie spełniają definicji, więc nie ma drugiej poprawnej odpowiedzi. Źródło: https://pl.wikipedia.org/wiki/Fake_news
8. „Jak nazywa się mały obrazek wyrażający emocję, na przykład żółta buźka?” → Emoji. Wyjaśnienie o japońskim pochodzeniu słowa poprawne (e = obraz + moji = znak). Źródło: https://en.wikipedia.org/wiki/Emoji
9. „Do czego służy wyszukiwarka Google?” → Do szukania informacji w sieci. Wyjaśnienie „Najpopularniejsza wyszukiwarka na świecie” aktualne na 2026-12-29: według StatCounter Google miało ok. 91% udziału w globalnych przekierowaniach z wyszukiwarek w listopadzie 2026 r. Źródło: https://www.searchengines.net/guides/search-engine-statistics/
10. „Co oznacza „wi-fi” w potocznym języku?” → Bezprzewodowy dostęp do sieci. Sformułowanie „w potocznym języku” usprawiedliwia uproszczenie (technicznie Wi-Fi to technologia bezprzewodowych sieci lokalnych IEEE 802.11); zapis „wi-fi” małymi literami jest w polszczyźnie dopuszczalny. Źródło: https://britannica.com/technology/wi-fi

#### Wiedza ogólna (11)

1. „Ile dni ma rok przestępny?” → 366. Dodatkowy dzień 29 lutego — zgodnie z wyjaśnieniem (kalendarz gregoriański, obowiązujący w Polsce). Źródło: https://pl.wikipedia.org/wiki/Rok_przest%C4%99pny
2. „Kto napisał „Pana Tadeusza”?” → Adam Mickiewicz. Epopeja narodowa wydana w 1834 r. — zgodnie z wyjaśnieniem. Źródło: https://en.m.wikipedia.org/wiki/Pan_Tadeusz
3. „Jaki jest chemiczny symbol złota?” → Au, od łacińskiego aurum; Ag to srebro. Źródło: https://pl.wikipedia.org/wiki/Z%C5%82oto
4. „Która planeta jest największa w Układzie Słonecznym?” → Jowisz, gazowy olbrzym. Źródło: https://science.nasa.gov/jupiter/
5. „W którym roku wybuchła II wojna światowa?” → 1939, początek 1 września 1939 r. — zgodnie z wyjaśnieniem i konwencją historyczną. Źródło: https://eng.ipn.gov.pl/en/news/13593,87-years-ago-on-1-September-1939-Germany-invaded-Poland-marking-the-beginning-of.html
6. „Kto namalował „Mona Lisę”?” → Leonardo da Vinci. Obraz nadal znajduje się w Luwrze (sala 711, stan na grudzień 2026). Źródło: https://aesthete.tours/guides/leonardo-da-vinci-at-the-louvre
7. „W którym roku Polska weszła do Unii Europejskiej?” → 2004, dokładnie 1 maja 2004 r. — zgodnie z wyjaśnieniem. Źródło: https://www.gov.pl/web/diplomacy/fifteen-years-of-polands-membership-in-the-eu
8. „Ile wynosi pierwiastek kwadratowy z 144?” → 12, bo 12 × 12 = 144 (pierwiastek główny, nieujemny; −12 nie występuje wśród opcji). Źródło: https://klasa8.com/lekcja-37.html
9. „Kto w 1492 roku dotarł do Ameryki, płynąc na zachód z Hiszpanii?” → Krzysztof Kolumb. Wyjaśnienie „Sądził, że dopłynął do Indii” to standardowe szkolne uproszczenie (szukał zachodniej drogi do Azji Wschodniej/Indii Wschodnich) i nie wprowadza w błąd co do odpowiedzi. Źródło: https://pl.wikipedia.org/wiki/Krzysztof_Kolumb
10. „Ile boków ma sześciokąt?” → Sześć, z definicji wielokąta; porównanie do plastra miodu trafne. Źródło: https://pl.wikipedia.org/wiki/Sześciokąt
11. „Ile wynosi 7 razy 8?” → 56. Źródło: https://pomoczmatmy.pl/klasa-3/mnozenie-i-dzielenie/tabliczka-mnozenia-sposoby-na-zapamietanie

## 10 nowych pytań o Bydgoszczy

Tematy celowo inne niż w audytowanym zestawie (bez rzek/centrum, Wyspy Młyńskiej, Kanału, Opery Nova, hali, województwa, Wenecji, żużla, Fordonu i UKW).

### 1.
**Pytanie:** Który bydgoszczanin w grudniu 1932 r. jako pierwszy złamał szyfr niemieckiej maszyny Enigma?
- A. Alan Turing
- B. Marian Rejewski
- C. Stefan Banach
- D. Jan Czochralski

**Poprawna: B. Marian Rejewski**
**Wyjaśnienie:** Rejewski urodził się w Bydgoszczy przy ul. Wileńskiej 6; pracując w Biurze Szyfrów w Warszawie, rozwiązał szyfr Enigmy w grudniu 1932 r. Dziś jego imię nosi m.in. dworzec Bydgoszcz Główna.
**Źródło:** http://www.bydgoszcz.pl/aktualnosci/tresc/45-rocznica-smierci-mariana-rejewskiego-pamieta/

### 2.
**Pytanie:** Exploseum w Bydgoszczy mieści się w budynkach dawnej niemieckiej fabryki czego?
- A. Cukru
- B. Mydła
- C. Materiałów wybuchowych
- D. Rowerów

**Poprawna: C. Materiałów wybuchowych**
**Wyjaśnienie:** To oddział Muzeum Okręgowego w budynkach DAG Fabrik Bromberg; trasa zwiedzania prowadzi przez dawną strefę produkcji nitrogliceryny i podziemne tunele.
**Źródło:** https://muzeum.bydgoszcz.pl/exploseum/

### 3.
**Pytanie:** Co każdy uczestnik klasycznego zwiedzania Muzeum Mydła i Historii Brudu w Bydgoszczy robi własnoręcznie i zabiera do domu?
- A. Świecę sojową
- B. Własne mydełko
- C. Bombkę choinkową
- D. Kubek z gliny

**Poprawna: B. Własne mydełko**
**Wyjaśnienie:** Wizyta zaczyna się od warsztatów mydlanych — każdy wybiera kolor, zapach i dodatki, a gotowe mydełko zabiera jako pamiątkę.
**Źródło:** https://muzeummydla.pl/oferta/zwiedzanie-muzeum-warsztaty-mydlane

### 4.
**Pytanie:** Co produkuje bydgoska firma PESA, znana w całej Europie?
- A. Autobusy elektryczne
- B. Statki rzeczne
- C. Tramwaje i pociągi
- D. Samoloty pasażerskie

**Poprawna: C. Tramwaje i pociągi**
**Wyjaśnienie:** PESA Bydgoszcz wytwarza pojazdy szynowe — m.in. tramwaje Swing i pociągi Elf, dostarczane przewoźnikom w Polsce i za granicą.
**Źródło:** https://pesa.pl/en/the-prime-minister-mateusz-morawiecki-visits-pesa-today-this-company-is-like-a-pearl-for-bydgoszcz-and-for-polish-economy/

### 5.
**Pytanie:** Czyje imię nosi port lotniczy w Bydgoszczy (kod BZG)?
- A. Fryderyka Chopina
- B. Ignacego Jana Paderewskiego
- C. Feliksa Nowowiejskiego
- D. Leona Wyczółkowskiego

**Poprawna: B. Ignacego Jana Paderewskiego**
**Wyjaśnienie:** Cywilny port lotniczy nosi imię pianisty i polityka Ignacego Jana Paderewskiego od listopada 2004 r.
**Źródło:** https://pl.wikipedia.org/wiki/Port_Lotniczy_Bydgoszcz

### 6.
**Pytanie:** Kogo przedstawia monumentalna fontanna „Potop” w bydgoskim Parku Kazimierza Wielkiego?
- A. Rybaków wyciągających sieci
- B. Ludzi i zwierzęta uciekające przed biblijnym potopem
- C. Żołnierzy wracających z wojny
- D. Bogów olimpijskich

**Poprawna: B. Ludzi i zwierzęta uciekające przed biblijnym potopem**
**Wyjaśnienie:** Kompozycja pokazuje tych, którzy nie znaleźli schronienia w arce: m.in. mężczyznę ratującego kobietę, lwa, niedźwiedzicę z martwym niedźwiadkiem i człowieka walczącego z wężem morskim.
**Źródło:** https://pl.wikipedia.org/wiki/Fontanna_Potop

### 7.
**Pytanie:** Jak nazywa się rozległy leśny park w Bydgoszczy z ogrodem zoologicznym i botanicznym, określany jako największy park miejski w Polsce?
- A. Park Centralny
- B. Park im. Jana Kochanowskiego
- C. Myślęcinek
- D. Dolina Pięciu Stawów

**Poprawna: C. Myślęcinek**
**Wyjaśnienie:** Leśny Park Kultury i Wypoczynku Myślęcinek leży ok. 3 km od centrum i mieści m.in. zoo specjalizujące się w rodzimej faunie oraz ogród botaniczny.
**Źródło:** https://myslecinek.pl/

### 8.
**Pytanie:** Z czym kojarzą się dawne bydgoskie Zakłady Rowerowe Romet?
- A. Z rowerami i motorowerami
- B. Z telewizorami
- C. Z meblami
- D. Z butami sportowymi

**Poprawna: A. Z rowerami i motorowerami**
**Wyjaśnienie:** Romet, z siedzibą w Bydgoszczy, był przez dekady czołowym polskim producentem rowerów (m.in. składaki Wigry) i motorowerów.
**Źródło:** http://pl.wikipedia.org/wiki/Zak%C5%82ady_Rowerowe_Romet

### 9.
**Pytanie:** W jakiej dziedzinie Bydgoszcz dołączyła w 2023 r. do Sieci Miast Kreatywnych UNESCO?
- A. Literatury
- B. Gastronomii
- C. Filmu
- D. Muzyki

**Poprawna: D. Muzyki**
**Wyjaśnienie:** 31 października 2023 r. Bydgoszcz — jako jedyne polskie miasto w tamtym naborze — uzyskała tytuł Miasta Kreatywnego UNESCO w dziedzinie muzyki.
**Źródło:** https://www.bydgoszcz.pl:443/kategoria/tresc/bydgoszcz-miastem-muzyki/

### 10.
**Pytanie:** Który budynek jest najstarszym zachowanym budynkiem Bydgoszczy?
- A. Ratusz na Starym Rynku
- B. Katedra św. Marcina i Mikołaja
- C. Wieża ciśnień na Szwederowie
- D. Dworzec Bydgoszcz Główna

**Poprawna: B. Katedra św. Marcina i Mikołaja**
**Wyjaśnienie:** Gotycką farę wzniesiono w latach 1466–1502 (części murów są starsze); w ołtarzu głównym znajduje się obraz Matki Bożej Pięknej Miłości.
**Źródło:** https://www.visitbydgoszcz.pl/odkryj/trasy-zwiedzania/bydgoszcz-staropolska
