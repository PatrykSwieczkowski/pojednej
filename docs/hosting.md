# Hosting dla kilku tysięcy graczy

Ten dokument opisuje, jak postawić pojednej.com tak, żeby kilka tysięcy osób mogło grać tego samego dnia, także w szczycie zaraz po północy.

## Architektura

| Warstwa                         | Gdzie                                      | Co robi                                                          |
| ------------------------------- | ------------------------------------------ | ---------------------------------------------------------------- |
| Strony (pulpit, tryby, archiwa) | Vercel, CDN                                | statyczny HTML z buildu, bez uruchamiania serwera przy wejściu   |
| Dane gry                        | Convex                                     | tytuły, zagadki, sprawdzanie odpowiedzi, wyniki innych graczy    |
| Kadry i okładki                 | Convex storage, optymalizator Next.js, CDN | obrazki są zmniejszane i trzymane w CDN, Convex wysyła je rzadko |
| Panel admina                    | Vercel (funkcje serwerowe), Convex         | akcje serwerowe z sekretem, nigdy z przeglądarki                 |

`npx next build` pokazuje, że `/`, `/movies`, `/games`, `/music` i `/archive/*` są statyczne (○). Dynamiczne są tylko obrazki podglądu linków (`opengraph-image`), które pobierają głównie boty serwisów społecznościowych.

## Szacunek ruchu

Jeden gracz w jednym trybie wykonuje mniej więcej:

| Wywołanie Convex    | Ile razy |
| ------------------- | -------- |
| `game:titles`       | 1        |
| `game:puzzle`       | do 7     |
| `game:checkGuess`   | do 6     |
| `game:result`       | 1        |
| `game:recordPlay`   | 1        |
| `game:distribution` | 2        |

To około 18 wywołań na tryb, czyli około 54 na gracza, który zagra we wszystkie trzy tryby. Przy 5000 graczy dziennie daje to około 270 tysięcy wywołań dziennie i około 8 milionów miesięcznie. Identyczne zapytania (te same tytuły, ta sama zagadka) Convex trzyma w pamięci podręcznej, więc większość z nich nie liczy się od nowa.

Dane w jednym wywołaniu są małe: baza tytułów trybu to 9 do 18 KB przed kompresją, reszta to pojedyncze rekordy. Najcięższe są kadry, ale idą przez CDN Vercela.

## Plany i koszty

Limity zmieniają się, więc przed startem sprawdź aktualne cenniki na [convex.dev/pricing](https://convex.dev/pricing) i [vercel.com/pricing](https://vercel.com/pricing).

- Convex: darmowy plan wystarczy do testów i małego ruchu. Przy kilku tysiącach graczy dziennie licz się z planem płatnym (Professional), bo miesięczna liczba wywołań przekroczy limity darmowego planu.
- Vercel: projekt komercyjny wymaga planu Pro. Strony są statyczne, więc głównym kosztem będzie optymalizacja obrazów (kilkanaście nowych kadrów dziennie mieści się w limitach Pro).

## Co już jest zrobione w kodzie

- Strony gry są statyczne, a cała logika działa w przeglądarce, więc wejście tysięcy osób naraz nie obciąża serwera Next.js.
- Odpowiedź nigdy nie trafia do przeglądarki przed końcem gry. Serwer sprawdza każdą próbę (`game:checkGuess`) i sam liczy wynik gracza przy zapisie (`game:recordPlay`).
- Zapis wyniku tylko dopisuje wiersz do tabeli `plays` i niczego wspólnego nie czyta, więc równoległe zapisy nie zderzają się ze sobą. Każda przeglądarka liczy się raz na zagadkę.
- Zliczaniem wyników zajmuje się zadanie w tle `game:countPlays` uruchamiane co minutę (`convex/crons.ts`). Sumuje nowe wiersze paczkami po 500 i, jeśli jest ich więcej, od razu planuje kolejną paczkę.
- Rozkład wyników jest pobierany jednorazowo po zakończeniu gry, a nie subskrybowany na żywo. Dzięki temu nowy wynik jednego gracza nie wysyła aktualizacji do tysięcy innych. Do rozkładu serwer dolicza własny wynik gracza, jeśli zadanie w tle jeszcze go nie policzyło.
- Kadry idą przez `next/image`, więc Vercel zmniejsza je do rozmiaru ekranu i trzyma w CDN.

## Test obciążenia

`scripts/load-test.mjs` udaje graczy, którzy przechodzą całą grę: pobierają tytuły, odsłaniają kadry, zgadują, pobierają wynik, zapisują go i pobierają rozkład.

```bash
node scripts/load-test.mjs --url http://127.0.0.1:3210 --players 3000 --concurrency 400
```

Skrypt zapisuje wyniki do bazy, więc domyślnie działa tylko na lokalnym backendzie. Na zdalnym wdrożeniu testowym dodaj `--allow-remote`. Nigdy nie uruchamiaj go na produkcji.

Wynik na laptopie z lokalnym backendem Convex: 3000 graczy, 400 jednocześnie, 47 716 wywołań w 22 sekundy (około 2200 na sekundę), 0 błędów, mediana zapisu wyniku 215 ms. Przed przeniesieniem zliczania do zadania w tle ten sam test przy 600 graczach dawał 271 błędów konfliktu zapisu.

## Wdrożenie krok po kroku

1. Convex: utwórz projekt produkcyjny i wdroż funkcje razem ze schematem i zadaniem w tle: `npx convex deploy`.
2. Ustaw sekret panelu: `npx convex env set ADMIN_SECRET <długi-losowy-ciąg> --prod`.
3. Wypełnij bazę tytułów: `npx convex run seed:run --prod`. Seed dodaje też po trzy przykładowe zagadki na tryb z kadrami zastępczymi. Na produkcji usuń je w panelu admina albo od razu zaplanuj prawdziwe zagadki na te dni.
4. Vercel: zaimportuj repozytorium i ustaw zmienne `NEXT_PUBLIC_CONVEX_URL` (adres produkcyjnego Convex), `NEXT_PUBLIC_SITE_URL` (`https://pojednej.com`), `ADMIN_PASSWORD` i ten sam `ADMIN_SECRET`. Żeby funkcje Convex wdrażały się razem ze stroną, dodaj `CONVEX_DEPLOY_KEY` (tylko dla środowiska Production). Komendę budowania ustawia już `vercel.json`.
5. Podepnij domenę pojednej.com w Vercelu.
6. Zaplanuj zagadki co najmniej na tydzień do przodu. Pulpit panelu pokazuje puste dni na czerwono.

## Wdrożenie jednym mergem

`vercel.json` ustawia komendę budowania: na produkcji z ustawionym `CONVEX_DEPLOY_KEY` najpierw wdraża funkcje i schemat Convex (`npx convex deploy`), a potem buduje stronę z adresem produkcyjnego Convex. Bez klucza, w podglądach PR i lokalnie robi zwykły `npm run build`. Klucz tworzy się w panelu Convex: projekt, wdrożenie Production, Settings, Generate Production Deploy Key. W Vercelu dodaj go w Settings, Environment Variables jako `CONVEX_DEPLOY_KEY` tylko dla środowiska Production. Od tej chwili każdy merge do `main` wdraża i Convex, i stronę. Jeśli wdrożenie Convex się nie uda (na przykład schemat nie pasuje do danych), Vercel przerwie build i zostawi poprzednią wersję strony.

## Szczyt o północy

O północy wszyscy dostają nową zagadkę naraz. Strony są statyczne, a nowe zapytania o zagadkę mają te same argumenty dla wszystkich graczy, więc Convex liczy je raz i rozsyła z pamięci podręcznej. Zapisy wyników rozkładają się w czasie, bo każdy kończy grę kiedy indziej.

## Monitoring

- Panel Convex: logi funkcji, czasy odpowiedzi, błędy i zużycie limitów planu. Warto ustawić powiadomienie o zbliżaniu się do limitu.
- Vercel: zakładka Usage (transfer, optymalizacja obrazów) i opcjonalnie Speed Insights.
- Kopie zapasowe: `npx convex export --prod --path kopia.zip` co jakiś czas albo automatyczne kopie w płatnym planie Convex.

## Co jeszcze można zrobić przy dużo większym ruchu

- Serwować bazę tytułów jako statyczny plik JSON z CDN zamiast zapytania Convex.
- Dodać ograniczenie liczby zapisów wyników z jednego adresu IP, jeśli ktoś zacznie sztucznie zawyżać statystyki (identyfikator gracza jest anonimowy i tworzy go przeglądarka).
- Zrobić podglądy linków statyczne, generując je przy buildzie.
- Dodać pełną politykę Content-Security-Policy. Strona już wysyła podstawowe nagłówki bezpieczeństwa (`next.config.ts`), a CSP trzeba ustawić ostrożnie, żeby nie zablokować połączenia z Convex (WebSocket) i obrazków z jego magazynu.
