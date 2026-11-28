# pojednej.com

Codzienna gra w zgadywanie filmu po jednym kadrze i gry wideo po zrzucie ekranu. Sześć kadrów, sześć prób, nowa zagadka o północy czasu Europe/Warsaw.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Convex: baza zagadek i tytułów, przechowywanie kadrów, sprawdzanie odpowiedzi po stronie serwera
- Vitest + Testing Library + convex-test

## Uruchomienie lokalne

```bash
npm install
CONVEX_AGENT_MODE=anonymous npx convex dev
```

Pierwsze uruchomienie `npx convex dev` tworzy lokalny backend i zapisuje adresy w `.env.local`. Zostaw go włączonego w osobnym terminalu. Jeśli masz konto Convex, możesz pominąć `CONVEX_AGENT_MODE=anonymous` i połączyć projekt z chmurą.

W drugim terminalu wypełnij bazę danymi startowymi i uruchom stronę:

```bash
npx convex run seed:run
npm run dev
```

Seed dodaje bazę tytułów z `data/movies.json` i `data/games.json` oraz po trzy przykładowe zagadki na tryb (dziś i dwa poprzednie dni) z kadrami zastępczymi.

## Panel admina

Panel jest pod `/admin` i chroni go hasło. Skopiuj `.env.example` do `.env.local` (albo dopisz brakujące zmienne) i ustaw:

- `ADMIN_PASSWORD`: hasło do logowania w panelu,
- `ADMIN_SECRET`: długi losowy ciąg, co najmniej 32 znaki, np. z `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

Ten sam `ADMIN_SECRET` musi znać Convex, bo każda funkcja panelu go sprawdza:

```bash
npx convex env set ADMIN_SECRET <ten-sam-ciąg>
```

Sekret zostaje na serwerze: przeglądarka dostaje tylko podpisane ciasteczko sesji `httpOnly`, a zapis do Convex idzie przez akcje serwerowe Next.js.

### Jak dodać zagadkę

1. Zaloguj się na `/admin`. Pulpit pokazuje najbliższe 14 dni dla filmów i gier, a puste dni prowadzą prosto do nowej zagadki na ten dzień.
2. W sekcji „Odpowiedź” wyszukaj tytuł. Jeśli go nie ma, dodaj go przyciskiem „Nowy tytuł”.
3. Ustaw datę publikacji albo kliknij „Najbliższy wolny dzień”. Numer zagadki wynika z daty.
4. Wgraj 6 kadrów, od najtrudniejszego (1) do najłatwiejszego (6). Możesz wgrać wszystkie naraz, przeciągnąć plik na miejsce kadru i zmieniać kolejność strzałkami. Przeglądarka zmniejsza zdjęcia do 1920 px i zapisuje je jako WebP.
5. Opcjonalnie dodaj plakat albo okładkę, które gracze zobaczą po zakończeniu gry.
6. Zapisz. Zagadka pojawi się o północy czasu polskiego w wybranym dniu.

Bazę podpowiedzi edytujesz w „Tytuły filmów” i „Tytuły gier”. Tytułu użytego w zagadce nie da się usunąć.

## Polecenia

| Polecenie               | Opis                      |
| ----------------------- | ------------------------- |
| `npm run dev`           | serwer deweloperski       |
| `npm run build`         | build produkcyjny         |
| `npm test`              | testy jednostkowe         |
| `npm run test:coverage` | testy z raportem pokrycia |
| `npm run lint`          | ESLint                    |
| `npm run format:check`  | sprawdzenie formatowania  |

## Jak działa ochrona odpowiedzi

Klient dostaje tylko adresy kadrów, które już odsłonił, oraz jeden kolejny do wczytania z wyprzedzeniem. Odpowiedź sprawdza zapytanie `game:checkGuess` na serwerze, a tytuł, rok i plakat zwraca `game:result` dopiero po wygranej albo po 6 próbach. Gra nie ma kont, więc zdeterminowana osoba może sprawdzać tytuły jeden po drugim przez API, tak samo jak w innych grach tego typu.
