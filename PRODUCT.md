# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router), TypeScript, Tailwind CSS. Dane zagadek, baza tytułów i wgrane kadry w Convex (baza, file storage, funkcje serwerowe). Hosting frontendu: Vercel (założenie, użytkownik wskazał Convex jako backend, hosting Next.js nie został jawnie potwierdzony).

## Users

Polscy gracze, którzy codziennie wpadają na krótką zagadkę: kilka minut z telefonem w ręku (w tramwaju, przy kawie, w przerwie) albo przy biurku. Lubią kino i gry, chcą sprawdzić się w czymś, co znajomi też dziś rozwiązują, i pochwalić się wynikiem w czacie.

## Product Purpose

pojednej.com to codzienna gra w zgadywanie filmu po kadrach i gry wideo po zrzutach z rozgrywki. Jedna zagadka dziennie na tryb, taka sama dla wszystkich, zmienia się o północy Europe/Warsaw. Sukces: gracz wraca codziennie, buduje serię i udostępnia wynik.

## Positioning

Dwa tryby w jednym miejscu (Filmy i Gry), polski interfejs i polskie tytuły w wyszukiwarce obok oryginalnych, wyszukiwanie odporne na literówki i brak polskich znaków.

## Operating Context

- 6 kadrów na zagadkę, od najtrudniejszego do najłatwiejszego, 6 prób, „Pomiń” odsłania kolejny kadr.
- W trybie gier pierwszy kadr bywa mocno przybliżonym wycinkiem.
- Wynik udostępniany jako tekst z emoji w czatach (Messenger, WhatsApp, Discord).
- Statystyki i stan gry w localStorage, osobno dla każdego trybu. Archiwum bez wpływu na serię.
- Panel admina chroniony hasłem z .env do dodawania zagadek, wgrywania kadrów i ustawiania daty.

## Capabilities and Constraints

- Odpowiedź nie może trafić do klienta przed końcem gry: weryfikacja po stronie serwera.
- Interfejs w całości po polsku. Adresy stron i ścieżki API po angielsku.
- Baza tytułów do autouzupełniania: kilkaset popularnych światowych filmów i gier, z polskimi tytułami tam, gdzie istnieją, z rokiem (i platformą dla gier). Później możliwe podpięcie TMDB/IGDB.
- Obrazy optymalizowane (next/image, WebP), preload następnego kadru.
- SEO i Open Graph.

## Evidence on Hand

Brak prawdziwych kadrów i plakatów. Nie wolno pobierać ani scrapować obrazów z internetu. Na start generowane placeholdery z numerem kadru i 3 przykładowe zagadki na tryb, oznaczone jako przykładowe.

## Product Principles

1. Obraz jest bohaterem. Interfejs ustępuje kadrowi.
2. Jedna zagadka dziennie to rytuał: krótko, sprawiedliwie, tak samo dla wszystkich.
3. Wynik ma być przyjemny do udostępnienia i czytelny bez spoilera.
4. Wyszukiwarka wybacza: literówki, brak ogonków, tytuł polski albo oryginalny.

## Accessibility & Inclusion

WCAG AA: kontrasty, pełna obsługa klawiaturą (strzałki i Enter w autouzupełnianiu), widoczny focus, alt-teksty, prefers-reduced-motion.
