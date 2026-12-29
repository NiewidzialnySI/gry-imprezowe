// Pytania do „Zgodności par”: odpowiedź jedno–dwa słowa, własne, bez cudzych list.
if (typeof require !== 'undefined' && typeof BAZA === 'undefined') globalThis.BAZA = require('../dane/baza-pytan.js');
// 40 pytań z dane/baza-pytan.js (BAZA.zgodnoscPar) i własne dodatkowe.
const PARA_PYTANIA = [...BAZA.zgodnoscPar.map(x => x.prompt),
  'Co kupujemy na ostatnią chwilę przed Sylwestrem?', 'Jakie zwierzę najlepiej pasuje do tej ekipy?', 'Najgorszy dodatek do pizzy?', 'Co zawsze znika z lodówki po imprezie?',
  'Pierwsze skojarzenie z Bydgoszczą?', 'Najbardziej irytujący dźwięk telefonu?', 'Co zabierasz na bezludną wyspę?', 'Najlepsza pora dnia?', 'Kolor, który najbardziej lubisz?',
  'Co robisz, kiedy nie możesz zasnąć?', 'Najgorszy prezent świąteczny?', 'Jaka potrawa musi być na stole w Sylwestra?', 'Co mówisz, gdy ktoś pyta „co słychać?”',
  'Jaki aplikacja jest otwarta najczęściej na Twoim telefonie?', 'Najdziwniejsza rzecz w plecaku?', 'Co zamawiasz, gdy nie wiesz, co zjeść?', 'Pierwsza rzecz po przebudzeniu?',
  'Postanowienie noworoczne, którego nikt nie dotrzyma?', 'Co jest najlepszym dniem tygodnia?', 'Jaki napój do filmu?', 'Najgorsza pogoda?', 'Gdzie jedziesz na wymarzone wakacje?',
  'Co bierzesz do kina?', 'Najlepszy smak lodów?', 'Co się gubi najczęściej?', 'Co robisz w kolejce do sklepu?', 'Jaka pora roku jest najlepsza?', 'Najgorsza rzecz w poniedziałek?',
  'Jak nazwiesz swojego pierwszego psa?', 'Co jest największą stratą czasu?', 'Najlepszy sposób na kaca?', 'Na co najczęściej narzekamy?', 'Co zawsze się spóźnia?',
  'Jakiej piosenki słucha się w Sylwestra?', 'Co mówi każdy po północy?', 'Gdzie chowasz ważne rzeczy?', 'Jakie imię nosi najgłupszy kot w internecie?', 'Przedmiot, bez którego nie wychodzisz z domu?',
  'Co można zjeść o trzeciej w nocy?', 'Najbardziej wkurzająca rzecz w komunikacji miejskiej?', 'Jaki zawód byłby dla Ciebie najgorszy?', 'Co jest zawsze za drogie?', 'Najlepsza deska do gry w planszówkę?',
  'Jaki jest idealny prezent do 50 zł?', 'Co zostawiasz „na później”?', 'Co robimy, gdy zabraknie prądu?', 'Najgorsza rzecz na obiad?', 'Co się robi w windzie?', 'Czego nie mówi się na pierwszej randce?',
  'Co się psuje zawsze w najgorszym momencie?', 'Jakie jest najlepsze miejsce na spacer?', 'Co znajdziesz w każdej kuchni?', 'Gdzie schodzi się ekipa po imprezie?', 'Jaki jest najlepszy dodatek do frytek?',
  'Najgorsza rzecz w wypożyczonym samochodzie?', 'Co zawsze jest w kieszeni kurtki?', 'Co mówisz, gdy ktoś Cię zaskoczy?', 'Jakie zwierzę byłoby najgorszym współlokatorem?', 'Jaki deser zamawiasz w restauracji?',
  'Najlepszy film na zimowy wieczór?', 'Co kupisz, jak wygrasz 100 zł?', 'Czego się boisz w nocy w domu?', 'Najlepsze miejsce w autobusie?', 'Co się je na śniadanie w weekend?',
  'Co byś zmienił w swoim imieniu?', 'Czym płacisz za kawę?', 'Co robisz na nudnym spotkaniu?', 'Jaki film oglądasz co roku?', 'Najśmieszniejsze słowo po polsku?',
];
if (typeof module !== 'undefined') module.exports = PARA_PYTANIA;
