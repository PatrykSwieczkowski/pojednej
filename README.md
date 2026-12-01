# pojednej.com

Codzienna gra w zgadywanie filmu po jednym kadrze i gry wideo po zrzucie ekranu. Każdego dnia o północy czasu polskiego startuje nowa zagadka w każdym trybie, taka sama dla wszystkich graczy.

## Jak działa gra

- Zagadka ma 6 kadrów, od najtrudniejszego do najłatwiejszego. Na start widać kadr 1.
- Gracz ma 6 prób. Zła odpowiedź albo „Pomiń” odsłania kolejny kadr, a do odsłoniętych kadrów można wracać.
- Podpowiedzi tytułów działają bez polskich znaków, z literówkami, po tytule polskim i oryginalnym.
- Po grze widać tytuł, rok, plakat i wszystkie kadry, a wynik można skopiować jako tekst z emoji.
- Statystyki, serie i stan gry zapisują się w przeglądarce, osobno dla filmów i gier.
- Archiwum pozwala zagrać w poprzednie zagadki bez wpływu na serię.

Strona główna (`/`) to pulpit z dzisiejszymi zagadkami wszystkich trybów. Tryby: Filmy (`/movies`), Obsada (`/movies/cast`), Fabuła (`/movies/plot`), Gry (`/games`) i Muzyka (`/music`). Archiwum każdego trybu jest pod `/archive/<tryb>`, np. `/archive/cast`. Panel admina: `/admin`.

Obsada i Fabuła zgadują tytuł z tej samej bazy filmów co Filmy. W Obsadzie na ekranie kina przewijają się napisy końcowe: rola po lewej, aktor po prawej, od epizodów do gwiazdy (linijka w formacie „Aktor jako Postać”). Zagadka ma 8 aktorów: na start widać trzech, każda próba odsłania kolejnego. Fabuła ma 7 wskazówek, z czego dwie widać od startu: metryczkę (gatunek, dekada, kraj), cztery fragmenty streszczenia z polskiej Wikipedii (sekcja „Fabuła” artykułu znalezionego przez Wikidata z TMDB, a gdy go brak, opis z TMDB), bohaterów i reżysera. Tytuł, imiona i nazwy własne w streszczeniu są zakryte jako ___, a po grze panel wyniku podaje źródło i licencję CC BY-SA (pole `source` zagadki). Starsze zagadki z 6 wskazówkami działają po staremu. Pod wskazówkami jest przycisk „Kopiuj polecenie dla Claude”: kopiuje gotowe polecenie ze streszczeniem, które wklejasz na claude.ai (w ramach subskrypcji, bez opłat za API), a 4 linijki odpowiedzi wklejasz z powrotem w pole „Odpowiedź Claude” i klikasz „Wstaw wskazówki”. Opcjonalnie, gdy ustawiony jest `ANTHROPIC_API_KEY`, panel przy wczytywaniu zagadki sam prosi Claude (`claude-opus-5-5`, `lib/admin/plotWriter.ts`) o przepisanie streszczenia na 4 krótkie wskazówki prostym językiem, bez imion i nazw. Jedno wczytanie kosztuje zwykle około 2-5 centów. Bez klucza, przy odmowie albo błędzie API panel wybiera zdania ze streszczenia automatycznie. Gra nigdy nie wywołuje Claude, robi to tylko panel. Fabuła ma własną scenę z biurkiem scenarzysty (`public/cinema/desk.png`, PixelLab): wskazówki od ogółu do szczegółu pojawiają się na kartce w maszynie do pisania, a próby na pikselowej fiszce (`public/cinema/card.png`). Każdy tryb ma własny kolor akcentu (Kadry bursztynowy, Obsada koralowy, Fabuła miętowy). Na pulpicie są osobnymi kartami w sekcji „Więcej gier z filmami” (obok „Wyżej czy niżej”) i są widoczne zawsze; gdy na dany dzień nie ma zagadki, karta pokazuje „Nowa zagadka już wkrótce” zamiast przycisku. W Fabule pole odpowiedzi wygląda jak kartka z maszyny do pisania z okrągłymi klawiszami.

## Stack

- Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind CSS 4
- Convex: baza zagadek i tytułów, przechowywanie kadrów, sprawdzanie odpowiedzi po stronie serwera
- shadcn/ui w panelu admina
- Vitest, Testing Library i convex-test do testów jednostkowych, Playwright i axe do testów na telefonie i desktopie

## Wymagania

- Node.js 22 lub nowszy
- Google Chrome (testy end-to-end używają zainstalowanej przeglądarki)

## Uruchomienie lokalne

```bash
npm install
cp .env.example .env.local
```

W pierwszym terminalu uruchom backend Convex i zostaw go włączonego:

```bash
CONVEX_AGENT_MODE=anonymous npx convex dev
```

To polecenie tworzy lokalny backend bez konta i uzupełnia adresy w `.env.local`. Jeśli masz konto Convex, uruchom `npx convex dev` bez zmiennej, a projekt połączy się z chmurą.

Ustaw sekret panelu w Convex (ten sam co `ADMIN_SECRET` w `.env.local`):

```bash
npx convex env set ADMIN_SECRET <twój-długi-losowy-ciąg>
```

W drugim terminalu wypełnij bazę i uruchom stronę:

```bash
npx convex run seed:run
npm run dev
```

Seed dodaje bazę tytułów z `data/movies.json` i `data/games.json` oraz po trzy przykładowe zagadki na tryb (dziś i dwa poprzednie dni) z kadrami zastępczymi. Uruchomiony ponownie dodaje tylko to, czego brakuje.

## Zmienne środowiskowe

| Zmienna                  | Gdzie            | Opis                                                 |
| ------------------------ | ---------------- | ---------------------------------------------------- |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js          | adres backendu Convex (uzupełnia `npx convex dev`)   |
| `CONVEX_DEPLOYMENT`      | Next.js          | nazwa wdrożenia Convex (uzupełnia `npx convex dev`)  |
| `NEXT_PUBLIC_SITE_URL`   | Next.js          | publiczny adres strony, używany w SEO i sitemapie    |
| `ADMIN_PASSWORD`         | Next.js          | hasło do panelu admina                               |
| `ADMIN_SECRET`           | Next.js i Convex | co najmniej 32 losowe znaki, ten sam w obu miejscach |

Sekret wygenerujesz poleceniem `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Nigdy nie commituj `.env.local`.

## Panel admina

Szybkie dodawanie zagadek:

- w filmach przycisk „Pobierz kadry z TMDB” szuka wybranej odpowiedzi w The Movie Database: pokazuje wszystkie dostępne kadry, najwyżej 200 (najpierw te bez napisów), zaznaczone w kolejności trafiają do wolnych miejsc na kadry, a studio i reżyseria same wpisują się do pustych pól podpowiedzi; jest też przycisk „Użyj plakatu z TMDB”. Wymaga darmowego klucza API z themoviedb.org/settings/api w zmiennej `TMDB_API_KEY` (działa zarówno klucz v3, jak i token v4). Klucz zostaje na serwerze. TMDB wymaga podania źródła, dlatego okno „Jak grać” ma odpowiednią informację; przy użyciu komercyjnym (reklamy) trzeba sprawdzić warunki API TMDB;
- w grach to samo robi przycisk „Pobierz zrzuty z IGDB, Steama i RAWG”: pokazuje same zrzuty z rozgrywki (bez grafik promocyjnych), najpierw ze sklepu Steam (zwykle bez znaku wodnego), potem z RAWG i z IGDB, wpisuje studio i gatunek, a okładka wgrywa się sama, jeśli zagadka jej nie ma. Każde źródło jest opcjonalne i gdy jedno nie odpowiada, reszta działa dalej. Steam nie wymaga klucza, ale jego API nie ma oficjalnej dokumentacji, więc może się kiedyś zmienić. RAWG potrzebuje darmowego klucza `RAWG_API_KEY` z rawg.io/apidocs i wymaga linku do RAWG na stronie (jest w oknie „Jak grać”). IGDB wymaga darmowej aplikacji Twitch z dev.twitch.tv/console (typ Confidential) i zmiennych `IGDB_CLIENT_ID` oraz `IGDB_CLIENT_SECRET`. Klucze zostają na serwerze. IGDB jest darmowe tylko do użytku niekomercyjnego, przy reklamach potrzebne jest partnerstwo (partner@igdb.com);
- nowa zagadka od razu dostaje najbliższy wolny dzień, a w pulpicie kliknięcie pustego dnia otwiera edytor z tą datą;
- zrzut ekranu ze schowka (Ctrl+V) trafia do pierwszego wolnego kadru, a kilka plików upuszczonych na sekcję kadrów układa się według nazw (`1.png`, `2.png`, …, `10.png`);
- tekst piosenki można wkleić w całości do pola linijki, kolejne linie trafią do kolejnych pól (puste linie są pomijane);
- edytor ostrzega, gdy wybrany tytuł był już odpowiedzią w innej zagadce;
- „Zapisz i dodaj następną” zapisuje zagadkę i od razu otwiera pusty edytor na kolejny wolny dzień.

W bazie tytułów przycisk „Wklej listę” dodaje wiele tytułów naraz: jeden w linii, pola rozdzielone średnikiem albo tabulatorem (filmy: tytuł polski; rok; tytuł oryginalny, gry: tytuł; rok; platforma, piosenki: tytuł; rok; wykonawca). Tytuły, które już są w bazie, są pomijane.

Panel jest pod `/admin` i chroni go hasło `ADMIN_PASSWORD`. Po zalogowaniu przeglądarka dostaje podpisane ciasteczko sesji `httpOnly` ważne 7 dni. Każda zmiana danych idzie przez akcje serwerowe Next.js, które przekazują `ADMIN_SECRET` do Convex, więc sekret nigdy nie trafia do przeglądarki.

### Jak dodać zagadkę

1. Zaloguj się na `/admin`. Pulpit pokazuje najbliższe 14 dni dla filmów i gier, a puste dni prowadzą prosto do nowej zagadki na ten dzień.
2. W sekcji „Odpowiedź” wyszukaj tytuł. Jeśli go nie ma, dodaj go przyciskiem „Nowy tytuł”.
3. Ustaw datę publikacji albo kliknij „Najbliższy wolny dzień”. Numer zagadki wynika z daty (zagadka nr 1 to 1 listopada 2026).
4. Wgraj 6 kadrów od najtrudniejszego (1) do najłatwiejszego (6). Możesz wgrać wszystkie naraz, przeciągnąć plik na miejsce kadru i zmieniać kolejność strzałkami. Przeglądarka zmniejsza zdjęcia do 1920 px szerokości i zapisuje je jako WebP.
5. Opcjonalnie dodaj plakat albo okładkę, którą gracze zobaczą po zakończeniu gry.
6. Zapisz. Zagadka pojawi się o północy czasu polskiego w wybranym dniu.

W Obsadzie wpisujesz 8 linijek, a w Fabule 7. Po wybraniu filmu panel sam wczytuje je z TMDB i Wikipedii (razem z plakatem i podpowiedziami), a przycisk „Wczytaj z TMDB” robi to ponownie bez nadpisywania Twoich poprawek. Sprawdź, czy zdania streszczenia są zrozumiałe i nie zdradzają tytułu.

Wskazówki do kadrów:

- Na stronie gry kadr leży pod kurtynami sali, które zachodzą na około 3% jego szerokości z każdej strony i trochę od góry. Nie umieszczaj kluczowych szczegółów przy samych krawędziach.

- W trybie gier pierwszy kadr może być mocno przybliżonym wycinkiem, a kolejne coraz szersze.
- Używaj tylko obrazów, do których masz prawa. Projekt nie pobiera obrazów z internetu.
- Zmiana opublikowanej zagadki jest od razu widoczna dla graczy.

### Baza tytułów

Podpowiedzi edytujesz w panelu w „Tytuły filmów” i „Tytuły gier”. Tytułu użytego w zagadce nie da się usunąć. Startowa baza jest w `data/*.json` w formacie wierszy `[tytuł polski, tytuł oryginalny, rok, platforma]` (pusty tytuł oryginalny oznacza, że jest taki sam jak polski).

Przycisk „Uzupełnij z TMDB” w „Tytuły filmów” dodaje 1500 najczęściej ocenianych filmów z TMDB (polski i oryginalny tytuł, rok), a „Uzupełnij z RAWG” w „Tytuły gier” 1500 najpopularniejszych gier z RAWG (rok i do trzech platform, bez dodatków i soundtracków). Import idzie porcjami po około 200 tytułów i trwa kilka sekund. Wymaga `TMDB_API_KEY` albo `RAWG_API_KEY`. Tytuł, który już jest w bazie pod polską lub oryginalną nazwą z rokiem różniącym się najwyżej o 1, zostaje pominięty, więc przycisk można bezpiecznie kliknąć ponownie, np. raz na kilka miesięcy, żeby dociągnąć tytuły, które w międzyczasie weszły do czołówki.

## Polecenia

| Polecenie               | Opis                                             |
| ----------------------- | ------------------------------------------------ |
| `npm run dev`           | serwer deweloperski                              |
| `npm run build`         | build produkcyjny                                |
| `npm start`             | uruchomienie buildu produkcyjnego                |
| `npm test`              | testy jednostkowe (Vitest)                       |
| `npm run test:coverage` | testy jednostkowe z raportem pokrycia            |
| `npm run test:e2e`      | testy na desktopie i telefonie (Playwright, axe) |
| `npm run lint`          | ESLint                                           |
| `npm run format`        | formatowanie (Prettier)                          |
| `npm run format:check`  | sprawdzenie formatowania                         |

Testy end-to-end potrzebują działającego `npx convex dev`. Przed startem uruchamiają seed, ale tylko na wdrożeniu lokalnym albo deweloperskim (`CONVEX_DEPLOYMENT` zaczyna się od `anonymous:`, `local:` lub `dev:`), a z ustawionym `CONVEX_DEPLOY_KEY` odmawiają startu. Serwer Next.js startują same, jeśli jeszcze nie działa. Żeby sprawdzić inną stronę, ustaw `E2E_BASE_URL`: wtedy testy nie uruchamiają lokalnego serwera ani seeda. Sprawdzają rozgrywkę, archiwum, kopiowanie wyniku, panel admina, kody 404, podgląd linków i audyt dostępności WCAG 2.1 AA w dwóch rozmiarach ekranu: desktop 1440 × 900 i Pixel 7.

## Struktura projektu

```
app/                  trasy Next.js: gra, archiwum, panel admina, obrazki OG, robots, sitemap
  admin/actions.ts    akcje serwerowe panelu (sesja i wywołania Convex z sekretem)
components/
  game/               kadr, numery kadrów, bilet z próbami, pole odpowiedzi, wynik
  archive/            lista archiwum
  modals/             jak grać, statystyki, ustawienia
  admin/              pulpit, listy, edytor zagadki, baza tytułów
  ui/                 komponenty shadcn/ui
convex/
  schema.ts           tabele titles i puzzles
  game.ts             zapytania gry (kadry, sprawdzanie odpowiedzi, wynik, archiwum)
  admin.ts            funkcje panelu chronione sekretem
  seed.ts             dane startowe i przykładowe zagadki
lib/                  daty w strefie Europe/Warsaw, wyszukiwarka, logika gry, localStorage, obrazki OG
data/                 startowa baza tytułów
e2e/                  testy Playwright
proxy.ts              ochrona panelu i kody 404 dla nieznanych adresów
```

## Wdrożenie

Pełny opis hostingu dla kilku tysięcy graczy, szacunek ruchu i test obciążenia są w [docs/hosting.md](docs/hosting.md).

1. Utwórz projekt w Convex i wdroż funkcje: `npx convex deploy`. Ustaw w nim `ADMIN_SECRET` (`npx convex env set ADMIN_SECRET ... --prod`).
2. Wdroż Next.js, na przykład na Vercel. Ustaw `NEXT_PUBLIC_CONVEX_URL` produkcyjnego wdrożenia Convex, `NEXT_PUBLIC_SITE_URL`, `ADMIN_PASSWORD` i ten sam `ADMIN_SECRET`.
3. Uruchom seed na produkcji (`npx convex run seed:run --prod`), jeśli chcesz zacząć od startowej bazy tytułów. Przykładowe zagadki usuniesz w panelu.

Obrazy z Convex optymalizuje `next/image` (AVIF i WebP), a kolejny kadr ładuje się z wyprzedzeniem.

## Jak działa ochrona odpowiedzi

Przeglądarka dostaje tylko adresy kadrów, które gracz już odsłonił, oraz jeden kolejny do wczytania z wyprzedzeniem. Odpowiedź sprawdza zapytanie `game:checkGuess` na serwerze, a tytuł, rok i plakat zwraca `game:result` dopiero po wygranej albo po 6 próbach. Gra nie ma kont, więc zdeterminowana osoba może sprawdzać tytuły jeden po drugim przez API, tak samo jak w innych grach tego typu.

## Tło sali kinowej

Pikselowe tło sali w `public/cinema/hall.png` (512 × 448 px) wygenerowano w PixelLab (model Pixen, seed 77) z opisu: „pixel art, symmetrical one-point perspective, interior of a dark movie theater seen from the middle seat of the audience, first person view, exactly one cinema screen perfectly centered, rows of red velvet cinema seats in the foreground getting smaller toward the screen, silhouettes of a few viewers heads, side walls with small warm wall sconce lamps converging toward a large blank bright white cinema screen in the upper center, red stage curtains framing the screen, faint projector light beam with dust, moody warm lighting, deep plum burgundy and amber palette”. Tryb Gry ma osobną scenę `public/cinema/room.png`: zbliżenie na stary monitor CRT na biurku gracza (PixelLab, Pixen, seed 90, opis: „pixel art, close-up first person view sitting right in front of a desk, one big beige old CRT computer monitor with a thick bulky back fills the center of the image, its large screen is blank and glowing bright white and takes up most of the monitor front, top of a beige keyboard at the bottom edge, desk lamp on the left, beige PC tower on the right, cozy 1990s bedroom, plain dark painted wall behind with a small shelf, night window with stars, warm and teal lighting, symmetrical, detailed, no posters, no pictures, no text, no letters, no words, no people, no faces”). Scena celowo nie ma napisów ani postaci, bo generator nie potrafi ich narysować wiarygodnie. Zrzuty z gier wyświetlają się na nim w całości, z czarnymi pasami i liniami skanowania jak na kineskopie. `public/cinema/hall-front.png` i `room-front.png` to te same grafiki z przezroczystym ekranem. Leży nad kadrem, więc lambrekin i obudowa monitora zachodzą na jego brzegi. W sali kinowej kadr jest trochę mniejszy niż prześwit między kurtynami (zmienne `--screen-*`), a resztę płótna przyciemnia cień wokół kadru, więc ani kurtyny nie zasłaniają kadru, ani kadr kurtyn. Karteczka samoprzylepna z próbami w trybie Gry to `public/cinema/note.png` (PixelLab, Pixen, 96 × 96 px, seed 47, opis: „pixel art, one single square yellow sticky note, post-it paper, straight front view, perfectly square, flat, faint ruled lines, slightly lifted and curled bottom right corner, slightly darker adhesive strip at the top, subtle paper shading, blank, no text, no letters, no writing, centered, filling most of the image, on a plain flat solid pure black background”), z usuniętym czarnym tłem i przyciętą do 70 × 69 px. Wpisy są ustawione na jej liniach w klasach `.sticky-note*` w `app/globals.css`. Tryb Muzyka ma scenę `public/cinema/music.png` (PixelLab, Pixen, seed 44, opis: „pixel art, cozy 1970s music room at night, straight front view, a large blank empty cream white paper sheet taped flat to the wall fills the upper center of the image, nothing written on it, below it a vintage wooden record player turntable with a black vinyl record on a low wooden cabinet in the lower center, a small wooden speaker on each side of the turntable, on the left a wooden bookcase, its middle shelf is tall and holds one very tall neat stack of eight hardcover books lying flat on top of each other reaching the shelf above, every book shows its long plain spine to the viewer, spines in burgundy, mustard, teal, brown, navy, olive, dark red and plum, other shelves with vinyl record sleeves, warm table lamp glow on the right, deep plum burgundy and amber palette, detailed, no text, no letters, no words, no people, no faces”). Tekst piosenki wyświetla się na arkuszu i nie ma przedniej warstwy. Próby są wypisane na grzbietach ośmiu książek na regale: na górnej numer utworu, na kolejnych sześciu próby, na dolnej data. Położenie grzbietów jest zapisane w `components/game/BookStack.tsx`; na telefonie ten sam fragment obrazu wyświetla się pod arkuszem. Po wymianie tła zaktualizuj położenie ekranu w zmiennych `--screen-*` sceny (`.cinema` i `.cinema[data-scene="room"]`) w `app/globals.css`.

## Licencje

Fonty Big Shoulders i Atkinson Hyperlegible Next w `assets/fonts` (używane w obrazkach podglądu linków) są na licencji SIL Open Font License 1.1.

## Muzyka i teksty piosenek

Tryb Muzyka nie jest jeszcze wypuszczony. Na pulpicie ma rozmyty kafelek z napisem „Soon”, a wejście na `/music` i `/archive/music` przekierowuje na stronę główną. Muzyka nie pojawia się też w mapie strony, statystykach, podsumowaniu dnia ani w linku do następnej zagadki. Panel admina działa normalnie, więc zagadki muzyczne można przygotowywać zawczasu. Żeby wypuścić tryb, usuń `"music"` z `UPCOMING_MODES` w `lib/modes.ts`.

Zagadka muzyczna to 6 linijek tekstu od najtrudniejszej do najłatwiejszej, wpisywanych w panelu admina. Teksty piosenek są chronione prawem autorskim, więc wpisuj tylko krótkie cytaty i sprawdź, czy masz prawo ich używać. Baza `data/music.json` zawiera tylko tytuł, rok i wykonawcę. Przykładowe zagadki z seeda mają linijki zastępcze, a nie prawdziwe teksty.

## Podpowiedzi za reklamę

Podczas gry nad sceną jest przycisk podpowiedzi. Każda kolejna odsłania się po obejrzeniu reklamy z nagrodą. Rok i wykonawcę bierzemy z odpowiedzi, a studio, reżyserię i gatunek wpisujesz w edytorze zagadki w panelu admina (puste pole jest pomijane). Wartość podpowiedzi przychodzi z serwera dopiero po kliknięciu, więc nie da się jej podejrzeć w kodzie strony. Wynik do skopiowania pokazuje liczbę wykorzystanych podpowiedzi (💡).

Reklamy obsługuje Google AdSense przez Ad Placement API (reklamy z nagrodą dla gier w przeglądarce). Żeby je włączyć, załóż konto AdSense, zgłoś domenę i ustaw `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-...` w zmiennych środowiska. Poza produkcją skrypt działa w trybie testowym. Bez tej zmiennej albo gdy sieć nie ma reklamy do pokazania, gracz widzi 5-sekundową zaślepkę „Tu wyświetli się reklama” i potem dostaje podpowiedź.

## Pomysły do wyłączenia

Dodatki, które łatwo wyłączyć, mają przełącznik w `lib/features.ts` (`true` włącza, `false` wyłącza). Każdy dodatek jest osobnym commitem, więc można go też usunąć przez `git revert`.

| Przełącznik                   | Co robi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `adHints`                     | gracz może odsłonić do trzech podpowiedzi, każdą po obejrzeniu reklamy (filmy: studio, rok, reżyseria; gry: studio, rok, gatunek; muzyka: rok, gatunek, wykonawca)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `celebration`                 | po trafieniu przez chwilę pada konfetti w kolorach trybu; przy ograniczeniu animacji nie pojawia się wcale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `vibration`                   | przy złej odpowiedzi telefon krótko wibruje (tam, gdzie przeglądarka to obsługuje)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `randomArchive`               | w archiwum przycisk „Losuj nierozegraną” przenosi do losowej starszej zagadki, w którą jeszcze nie grałeś                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `dailySummary`                | gdy rozwiążesz wszystkie trzy zagadki, pulpit pokazuje podsumowanie dnia i kopiuje jeden wspólny wynik ze wszystkich trybów                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `arrowKeys`                   | na komputerze strzałki w lewo i w prawo przełączają odsłonięte kadry, gdy kursor nie jest w polu odpowiedzi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `topMistake`                  | przy wykresie innych graczy pokazuje tytuł, który najczęściej wpisywano zamiast poprawnej odpowiedzi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `nativeShare`                 | na telefonie przycisk wyniku otwiera systemowe „Udostępnij” (Messenger, WhatsApp itd.) zamiast kopiować do schowka                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `nextMode`                    | po skończonej grze w pasku wyniku pojawia się link do następnej nierozegranej zagadki dnia                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `endScreen`                   | chwilę po trafieniu albo ostatniej próbie (i przy powrocie do rozwiązanej zagadki) pokazuje zakończenie: w Filmach zasuwa się aksamitna kurtyna (`public/cinema/curtain.png`, PixelLab), w Muzyce papierowa, a w Grach scena rozpada się na piksele i pojawia się ekran automatu na tle neonowej siatki (`public/cinema/arcade.png`, PixelLab) z „lepiej niż X% graczy” i licznikiem CONTINUE. Zawiera odpowiedź, rok, wynik, następną zagadkę dnia i liczbę nierozegranych zagadek w archiwum                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `higherLower`                 | karta „Wyżej czy niżej” na pulpicie i strona `/movies/higher-lower`: dwa plakaty w gablotach kinowego foyer i jedno z 15 pytań (m.in. starszy, wyżej oceniany, dłuższy, więcej zarobił, większy zysk, lepszy zwrot z budżetu, popularniejszy, także w wersjach „mniej”). Grę prowadzi serwer (akcje w `app/movies/higher-lower/actions.ts`, przebiegi w tabeli `duelRuns` w Convex): przeglądarka dostaje tylko tytuły i plakaty, a wartości dopiero po odpowiedzi. Gra ma dwa tryby wybierane przełącznikiem: „Aktorskie” (500 najczęściej ocenianych filmów bez animacji) i „Animowane” (300 najczęściej ocenianych filmów animowanych), każdy z osobnym rankingiem i rekordem. Wynik z top 10 można podpisać nickiem (tabela `duelScores`, nicki sprawdzane w `lib/duelName.ts`), ranking widać po kliknięciu „Ranking”. Filmy pobiera serwer z TMDB kluczem `TMDB_API_KEY` i trzyma we współdzielonym cache (`use cache: remote`) przez dobę |
| `detective` (zawsze włączony) | karta „Detektyw” na pulpicie i strona `/movies/detective`: codzienny film do zgadnięcia po poszlakach. Gracz wpisuje dowolne filmy z bazy, a każda próba pokazuje sześć pieczątek: rok, gatunek, kraj, reżyseria, wspólni aktorzy i zarobki (zielona zgadza się, żółta blisko albo częściowo, ciemna pudło, strzałka wskazuje kierunek). Film dnia wybiera serwer (`app/movies/detective/actions.ts`) spośród filmów z puli Wyżej czy niżej, które są w bazie tytułów, bez powtórek przez rok, i zapisuje go z faktami z TMDB w tabeli `detectiveDays`. Porównanie liczy serwer, więc tytuł nie trafia do przeglądarki przed końcem gry. 8 prób, seria i wynik do udostępnienia w przeglądarce gracza. Tło: `public/cinema/office.png` (PixelLab)                                                                                                                                                                                                |
| `grid` (zawsze włączony)      | karta „Siatka” na pulpicie i strona `/movies/grid`: codzienna plansza 3 na 3. Wiersze to aktorzy albo reżyserzy, kolumny to cechy filmu (dekada, gatunek, kraj produkcji, zarobki ponad 500 mln $). Gracz wybiera kratkę i wpisuje film pasujący do obu kategorii, ma 9 prób na całą planszę, a każdego filmu użyje raz. Plansze układa serwer (`lib/grid.ts`, `lib/gridBoard.ts`) z puli popularnych filmów z faktami z TMDB tak, żeby w każdej kratce pasowały co najmniej 3 filmy, i zapisuje je w tabeli `gridDays`. Trafienia liczone są w `gridPicks`, więc po grze widać, ilu graczy wybrało ten sam film, a w pustych kratkach przykładowe odpowiedzi. W panelu „Siatka” widać plansze na 7 dni i można je przelosować, dopóki nikt na nich nie zagrał. Tło: `public/cinema/casting.png` (PixelLab), ikona nagrody `public/cinema/trophy.png`                                                                                                                                          |
