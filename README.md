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
