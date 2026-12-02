"use client";

import { createContext, Suspense, useContext, useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ModeCopy } from "@/lib/modes";
import type { Mode } from "@/lib/search";
import { MODES } from "@/lib/modes";

export type Locale = "pl" | "en";

export const LocaleContext = createContext<Locale>("pl");

function LocalizedDocument({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  useEffect(() => {
    if (locale === "en") {
      const path = pathname.replace(/^\/en(?=\/|$)/, "") || "/";
      const archive = path.match(/^\/archive\/(movies|cast|plot|games|music)(?:\/\d+)?$/);
      const page = archive
        ? {
            title: `Archive: ${MODE_NAME_EN[archive[1]]}`,
            description: `Play past ${MODE_NAME_EN[archive[1]].toLowerCase()} puzzles.`,
          }
        : PAGE_META[path];
      if (page) {
        document.title = page.title;
        document.querySelector('meta[name="description"]')?.setAttribute("content", page.description);
      }
    }
  }, [locale, pathname]);
  return null;
}

export function LocaleProvider({ children, locale }: { children: ReactNode; locale: Locale }) {
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  return (
    <LocaleContext.Provider value={locale}>
      <Suspense fallback={null}>
        <LocalizedDocument locale={locale} />
      </Suspense>
      {children}
    </LocaleContext.Provider>
  );
}

const PAGE_META: Record<string, { title: string; description: string }> = {
  "/": {
    title: "pojednej.com: Guess movies, games and songs",
    description:
      "Daily guessing games: identify a movie from a still, a game from a screenshot, or a song from its lyrics.",
  },
  "/movies": {
    title: "Movies: Guess the film from one still",
    description: "A daily movie guessing game. Six stills, six attempts, a new screening every midnight.",
  },
  "/games": {
    title: "Games: Guess the game from a screenshot",
    description: "A daily game guessing challenge. Identify the game from gameplay screenshots.",
  },
  "/movies/cast": {
    title: "Cast: Guess the movie from its credits",
    description: "Guess a movie from its cast, revealed from supporting roles to the star.",
  },
  "/movies/plot": {
    title: "Plot: Guess the movie from its story",
    description: "Guess a movie from clues about its plot, revealed from broad to specific.",
  },
  "/movies/higher-lower": {
    title: "Higher or lower: Compare movies",
    description: "Compare movies by their release year, audience rating and box office.",
  },
  "/movies/detective": {
    title: "Movie Detective: Solve today's case",
    description: "Guess the movie of the day from clues about its year, genre, cast and box office.",
  },
  "/movies/grid": {
    title: "Movie Grid: Find a movie for every square",
    description: "Fill today's movie grid by matching each movie to its row and column.",
  },
  "/music": {
    title: "Music: Guess the song from its lyrics",
    description: "A daily song guessing game. Identify a song from a short lyric excerpt.",
  },
  "/not-found": {
    title: "Page not found | pojednej.com",
    description: "This address does not lead to a puzzle. Return to today's games.",
  },
};

const MODE_NAME_EN: Record<string, string> = {
  movies: "Movies",
  cast: "Cast",
  plot: "Plot",
  games: "Games",
  music: "Music",
};

export function useLocale() {
  return useContext(LocaleContext);
}

const EN: Record<string, string> = {
  "pojednej.com, strona główna": "pojednej.com, home",
  "Jak grać": "How to play",
  Archiwum: "Archive",
  Statystyki: "Statistics",
  Ustawienia: "Settings",
  "Wróć do archiwum": "Back to archive",
  Ciemny: "Dark",
  Jasny: "Light",
  "Jak w systemie": "Use system setting",
  Ograniczone: "Reduced",
  Pełne: "Full",
  Motyw: "Theme",
  Animacje: "Animations",
  "Ustawienia zapisujemy tylko w tej przeglądarce.": "Settings are saved in this browser only.",
  Rozegrane: "Played",
  Wygrane: "Wins",
  Seria: "Streak",
  "Najdłuższa seria": "Longest streak",
  "Wygrane według próby": "Wins by attempt",
  "Rozkład wygranych według numeru próby": "Wins by attempt number",
  Przegrane: "Losses",
  "Statystyki liczą tylko codzienne zagadki i zapisują się w tej przeglądarce. Archiwum nie zmienia serii.":
    "Statistics include daily puzzles only and are saved in this browser. Archive games do not affect your streak.",
  "Tryb statystyk": "Statistics mode",
  "Dane i kadry filmów: TMDB. Ten produkt korzysta z API TMDB, ale nie jest wspierany ani certyfikowany przez TMDB. Część zrzutów z gier:":
    "Movie data and stills: TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Some game screenshots: ",
  "Dane i kadry filmów: TMDB. Ten produkt korzysta z API TMDB, ale nie jest wspierany ani certyfikowany przez TMDB. Część zrzutów z gier: ":
    "Movie data and stills: TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Some game screenshots: ",
  Zaczynam: "Let's play",
  "Pomiń kadr": "Skip frame",
  "Pomiń wskazówkę": "Skip clue",
  "Pomiń linijkę": "Skip line",
  "Nie ma takiej zagadki": "Puzzle not found",
  "Ta zagadka nie istnieje albo nie została jeszcze opublikowana.":
    "This puzzle does not exist or has not been published yet.",
  "Nie ma zagadki na dziś. Zajrzyj trochę później.": "There is no puzzle today. Check back later.",
  "Wolne połączenie, wciąż wczytuję zagadkę": "Slow connection. Still loading the puzzle.",
  "Przykładowa zagadka": "Sample puzzle",
  "Przykładowa zagadka z tekstem zastępczym": "Sample puzzle with placeholder lyrics",
  "Przykładowa zagadka z kadrami zastępczymi": "Sample puzzle with placeholder frames",
  "Nie udało się sprawdzić odpowiedzi. Sprawdź połączenie i spróbuj ponownie.":
    "Could not check your answer. Check your connection and try again.",
  "Nie udało się wczytać podpowiedzi. Sprawdź połączenie i spróbuj ponownie.":
    "Could not load the hint. Check your connection and try again.",
  "Koniec prób. Odsłaniam tytuł.": "No attempts left. Revealing the answer.",
  "Dzisiejsze zagadki": "Today's puzzles",
  "dzisiejsze zagadki": "today's puzzles",
  "Dzisiejsze wyniki. Trafione:": "Today's results. Solved:",
  "Kopiuj wszystkie wyniki": "Copy all results",
  Skopiowano: "Copied",
  "Więcej gier z filmami": "More movie games",
  Aktorskie: "Live action",
  Animowane: "Animated",
  Detektyw: "Detective",
  Siatka: "Grid",
  "Następna zagadka:": "Next puzzle:",
  "Nowe zagadki za": "New puzzles in",
  "Nowa zagadka już wkrótce": "A new puzzle is coming soon",
  "Tym razem się nie udało": "Not this time",
  "Dzisiejsza zagadka czeka": "Today's puzzle is ready",
  "Graj dalej": "Continue",
  "Zobacz wynik": "View result",
  Zagraj: "Play",
  Graj: "Play",
  "Wypełniono planszę w": "Grid completed in",
  próbach: "attempts",
  "Sprawa rozwiązana po": "Case solved in",
  akcjach: "guesses",
  "Trafione w": "Solved in attempt",
  "W trakcie, wykorzystane próby:": "In progress, attempts used:",
  "Wpisz tytuł filmu": "Enter a movie title",
  "Wpisz tytuł gry": "Enter a game title",
  "Wpisz tytuł piosenki albo wykonawcę": "Enter a song title or artist",
  "Koniec prób": "Out of attempts",
  Połączony: "Connected",
  Wszystkie: "All",
  Filmy: "Movies",
  Kadry: "Stills",
  Obsada: "Cast",
  Fabuła: "Plot",
  Gry: "Games",
  Zrzuty: "Screenshots",
  Muzyka: "Music",
  Tekst: "Lyrics",
  Seans: "Screening",
  "Następny seans za": "Next screening in",
  "Następna obsada za": "Next cast puzzle in",
  "Następna fabuła za": "Next plot puzzle in",
  Sesja: "Session",
  "Następna sesja za": "Next session in",
  Utwór: "Song",
  "Następny utwór za": "Next song in",
  "KONIEC SEANSU": "SCREENING ENDED",
  "KONIEC NAPISÓW": "CREDITS ENDED",
  "KONIEC OPOWIEŚCI": "STORY ENDED",
  "KONIEC SESJI": "SESSION ENDED",
  "KONIEC UTWORU": "SONG ENDED",
  "Kadr z filmu": "Movie still",
  "Obsada filmu": "Movie cast",
  "Wskazówki o fabule filmu": "Clues about the movie plot",
  "Zrzut ekranu z gry": "Game screenshot",
  "Fragment tekstu piosenki": "Song lyric excerpt",
  "Dzisiejszy seans jeszcze się nie zaczął": "Today's screening has not started yet",
  "Dzisiejsza obsada jeszcze nie dotarła": "Today's cast list is not ready yet",
  "Dzisiejsza fabuła jeszcze się nie zaczęła": "Today's plot puzzle has not started yet",
  "Dzisiejsza sesja jeszcze się nie zaczęła": "Today's session has not started yet",
  "Dzisiejszy utwór jeszcze nie zabrzmiał": "Today's song is not available yet",
  "Wygraj pierwszy seans, a tu pojawi się rozkład prób.":
    "Solve your first screening to see your attempt breakdown here.",
  "Odgadnij pierwszy film po obsadzie, a tu pojawi się rozkład prób.":
    "Guess your first movie from its cast to see your attempt breakdown here.",
  "Odgadnij pierwszy film po fabule, a tu pojawi się rozkład prób.":
    "Guess your first movie from its plot to see your attempt breakdown here.",
  "Wygraj pierwszą sesję, a tu pojawi się rozkład prób.":
    "Solve your first session to see your attempt breakdown here.",
  "Wygraj pierwszy utwór, a tu pojawi się rozkład prób.": "Solve your first song to see your attempt breakdown here.",
  "Seria: ": "Streak: ",
  "Archiwum: ": "Archive: ",
  "Statystyki: ": "Statistics: ",
  "Dzisiejsze zagadki,": "Today's puzzles,",
  "Wybierz język": "Choose language",
  "Język strony": "Page language",
  Polski: "Polish",
  Angielski: "English",
  "Wyżej czy niżej": "Higher or lower",
  "Porównuj filmy pod względem wieku i zarobków.": "Compare movies by release year and box office.",
  "Zgadnij film po napisach końcowych": "Guess the movie from its closing credits",
  "Zgadnij film po opisie z maszyny do pisania": "Guess the movie from a typewritten plot summary",
  "Zgadnij film po poszlakach z kolejnych prób": "Guess the movie from clues revealed with each guess",
  "Dziewięć kratek, dziewięć pasujących filmów": "Nine squares, nine matching movies",
  "Koniec seansu": "End of screening",
  Odsłonięto: "Revealed",
  Pominięto: "Skipped",
  Źle: "Incorrect",
  Podpowiedź: "Hint",
  "Podsumowanie dnia": "Daily summary",
  "Zgadnij film po jednym kadrze. Codziennie o północy nowa zagadka w każdym trybie, ta sama dla wszystkich.":
    "Guess the movie from a still. A new puzzle arrives at midnight every day, and everyone gets the same one.",
  "Zgadnij film po kadrze. Codziennie o północy nowa zagadka w każdym trybie, ta sama dla wszystkich.":
    "Guess the movie from a still. A new puzzle arrives at midnight every day, and everyone gets the same one.",
  "Pokaż kolejny kadr": "Reveal the next still",
  "Pudło odsłania więcej": "Wrong guesses reveal more",
  "Pomyłka albo pominięcie pokazuje kolejny, łatwiejszy kadr. Masz 6 prób.":
    "A wrong guess or a skip reveals the next, easier still. You have 6 attempts.",
  "Zgadnij grę po zrzucie ekranu. Codziennie nowy fragment rozgrywki, sześć prób.":
    "Guess the game from a screenshot. A new gameplay still every day, with six attempts.",
  "Zgadnij film po aktorach z napisów końcowych.": "Guess the movie from actors in its closing credits.",
  "Na start widać trzy osoby. Każda próba odsłania kolejną.":
    "Three names are shown at first. Each guess reveals another.",
  "Zgadnij film po fabule. Codziennie nowa historia do odkrycia.":
    "Guess the movie from its plot. Discover a new story every day.",
  "Wskazówki odsłaniają się od ogółu do szczegółu.": "Clues go from general to specific.",
  "Zgadnij piosenkę po tekście. Codziennie nowy utwór.": "Guess the song from its lyrics. A new song every day.",
  "Każda próba odsłania kolejny wers.": "Each guess reveals another line.",
  "Codzienna siatka 3 na 3. Każda kratka łączy osobę z wiersza z cechą z kolumny.":
    "A daily 3 by 3 grid. Each square combines a person from its row with a category from its column.",
  "Wybierz kratkę": "Choose a square",
  "Na przykład wiersz „Aktor: Hugh Jackman” i kolumna „Dekada: lata 2010.”.":
    "For example, the row “Actor: Hugh Jackman” and the column “Decade: 2010s.”",
  "Wpisz pasujący film": "Enter a matching movie",
  "Film musi pasować do obu kategorii. Każdego filmu użyjesz raz. Masz 9 prób na całą planszę.":
    "The movie must match both categories. You can use each movie once. You have 9 guesses for the whole grid.",
  "Celuj w rzadkie filmy": "Find an uncommon match",
  "Po grze zobaczysz, ilu graczy wybrało to samo. Mniej znany wybór to większa satysfakcja.":
    "After the game, see how many players picked the same movie. A less obvious choice feels even better.",
  "Zgadnij film dnia po poszlakach. Każda próba to dowolny film, a akta pokażą, w czym zgadza się z szukanym.":
    "Guess today's movie from clues. Enter any movie and the case file will show how it compares with the answer.",
  "Sześć poszlak: rok, gatunek, kraj, reżyseria, obsada, zarobki":
    "Six clues: year, genre, country, director, cast and box office",
  "Wpisz podejrzany film": "Enter a movie to investigate",
  "Dowolny film z bazy. Wystarczy fragment tytułu.": "Any movie in the database. A partial title is enough.",
  "Czytaj poszlaki": "Read the clues",
  "Zielone zgadza się, żółte jest blisko albo pasuje częściowo, ciemne to pudło. Strzałka mówi, czy szukany film jest nowszy albo zarobił więcej. Masz 8 prób.":
    "Green means a match, yellow means close or a partial match, and dark means no match. The arrow shows whether the answer is newer or earned more. You have 8 guesses.",
  "Który film jest starszy albo więcej zarobił? Gra bez limitu, tyle rund, ile dasz radę.":
    "Which movie is older or earned more? Keep playing for as many rounds as you can.",
  "Dwa plakaty do wyboru": "Choose between two movie posters",
  "Wybierz plakat": "Choose a poster",
  "Kliknij film, który pasuje do pytania nad plakatami.":
    "Choose the movie that answers the question above the posters.",
  "Trafienie to punkt": "A correct answer earns a point",
  "Za każdą dobrą odpowiedź dostajesz punkt i nową parę. Pierwsza pomyłka kończy grę.":
    "Each correct answer earns a point and brings a new pair. The first wrong answer ends the game.",
  "Wpisz się do rankingu": "Join the leaderboard",
  "Wynik z top 10 możesz podpisać nickiem. Filmy aktorskie i animowane mają osobne rankingi i rekordy.":
    "Add a nickname to a top 10 score. Live-action and animated movies have separate leaderboards and records.",
  Rok: "Year",
  Gatunek: "Genre",
  Kraj: "Country",
  Reżyseria: "Director",
  Zarobki: "Box office",
  Zamknij: "Close",
  "Wpisz tytuł filmu lub gry": "Enter a movie or game title",
  "Wpisz film, którego szukasz": "Enter a movie to investigate",
  "Pokaż wskazówkę": "Reveal a hint",
  Odpowiedź: "Answer",
  "Spróbuj ponownie": "Try again",
  "Który film jest starszy?": "Which movie is older?",
  "Który film jest nowszy?": "Which movie is newer?",
  "Który film ma wyższą ocenę widzów?": "Which movie has a higher audience rating?",
  "Który film ma niższą ocenę widzów?": "Which movie has a lower audience rating?",
  "Który film oceniło więcej widzów?": "Which movie has more audience ratings?",
  "Który film oceniło mniej widzów?": "Which movie has fewer audience ratings?",
  "Który film zarobił więcej w kinach?": "Which movie earned more at the box office?",
  "Który film zarobił mniej w kinach?": "Which movie earned less at the box office?",
  "Który film miał większy budżet?": "Which movie had the bigger budget?",
  "Który film miał mniejszy budżet?": "Which movie had the smaller budget?",
  "Który film przyniósł większy zysk?": "Which movie made more profit?",
  "Który film bardziej zwrócił swój budżet?": "Which movie had the higher return on its budget?",
  "Który film jest dziś popularniejszy?": "Which movie is more popular today?",
  "Najlepsi gracze": "Top players",
  "Wczytuję ranking": "Loading leaderboard",
  "Ranking jest pusty. Zdobądź punkt i wpisz się pierwszy.":
    "The leaderboard is empty. Score a point and be the first to join.",
  "Nie udało się połączyć z grą. Spróbuj ponownie za chwilę.":
    "Could not connect to the game. Please try again in a moment.",
  "Nie udało się wczytać filmów. Spróbuj ponownie za kilka minut.":
    "Could not load the movies. Please try again in a few minutes.",
  "Ta gra już się skończyła. Zacznij nową.": "This game has ended. Start a new one.",
  "Nie udało się połączyć ze śledztwem. Spróbuj ponownie za chwilę.":
    "Could not connect to the case. Please try again in a moment.",
  "Ta zagadka jest już zamknięta. Wróć na dzisiejszą.": "This puzzle is closed. Return to today's case.",
  "Nie udało się wybrać filmu na dziś. Spróbuj za kilka minut.":
    "Could not pick today's movie. Please try again in a few minutes.",
  "Sprawa jest już zamknięta.": "This case is already closed.",
  "Tego filmu użyto już w tej sprawie.": "This movie has already been used in this case.",
  "Wybierz film z listy podpowiedzi.": "Choose a movie from the suggestions.",
  "Wszystkie poszlaki są już znane.": "All clues have already been revealed.",
  "Najpierw dokończ śledztwo.": "Finish the case first.",
  "Nie udało się połączyć z siatką. Spróbuj ponownie za chwilę.":
    "Could not connect to the grid. Please try again in a moment.",
  "Ta plansza jest już zamknięta. Wróć na dzisiejszą.": "This grid is closed. Return to today's grid.",
  "Nie udało się ułożyć planszy na dziś. Spróbuj za kilka minut.":
    "Could not set up today's grid. Please try again in a few minutes.",
  "Nie ma takiej kratki.": "That square does not exist.",
  "Wykorzystano już wszystkie próby.": "No guesses left.",
  "Tego filmu użyto już w tej grze.": "This movie has already been used in this game.",
  "Nie mamy danych o tym filmie. Wybierz inny.": "We do not have data for this movie. Choose another.",
  "Najpierw dokończ grę.": "Finish the game first.",
  Aktorski: "Live action",
  "Typ filmu": "Movie type",
  Dekada: "Decade",
  Okres: "Era",
  Produkcja: "Production",
  Nagroda: "Award",
  "Type filmu": "Movie type",
  "Zgadnij tytuł": "Guess the title",
  "Wczytuję filmy": "Loading movies",
  "Zacznij nową grę": "Start a new game",
  "Udostępnij wynik": "Share result",
  "Kopiuj wynik": "Copy result",
  "Zagraj w poprzednie zagadki. Wyniki z archiwum zapisują się osobno i nie zmieniają serii ani statystyk.":
    "Play previous puzzles. Archive results are saved separately and do not affect your streak or statistics.",
  Podpowiedzi: "Hints",
  "Wczytuję reklamę": "Loading ad",
  Reklama: "Ad",
  "Tu wyświetli się reklama": "Your ad will appear here",
  "Gotowe, możesz odebrać podpowiedź.": "Ready. You can claim your hint.",
  "Odbierz podpowiedź": "Claim hint",
  Studio: "Studio",
  "Rok wydania": "Release year",
  "Rok premiery": "Release year",
  Reżyser: "Director",
  "Wybierz tytuł z listy podpowiedzi.": "Choose a title from the suggestions.",
  "Wpisz tytuł albo pomiń kadr.": "Enter a title or skip the still.",
  "Wpisz tytuł filmu.": "Enter a movie title.",
  "Ten tytuł już padł. Spróbuj innego.": "That title has already been used. Try another.",
  "Podpowiedzi tytułów": "Title suggestions",
  "Wczytuję tytuły": "Loading titles",
  Zgadnij: "Guess",
  Pomiń: "Skip",
  "Napisy końcowe, odsłonięte role": "Closing credits, revealed roles",
  "Wskazówki o fabule, odsłonięte": "Plot clues, revealed",
  "jeszcze zakryte": "still covered",
  "Odsłonięte kadry": "Revealed stills",
  "Pokaż kadr": "Show still",
  "Wpisz tytuł": "Enter a title",
  "Wystarczy fragment, literówki i brak polskich znaków nie przeszkadzają.":
    "A partial title is enough. Typos and missing Polish diacritics are fine.",
  "Pochwal się wynikiem": "Share your result",
  "Bez zdradzania tytułu:": "Without revealing the answer:",
  "Zgadnij grę po zrzucie ekranu. Codziennie o północy nowa zagadka, ta sama dla wszystkich.":
    "Guess the game from a screenshot. A new puzzle arrives at midnight every day, and everyone gets the same one.",
  "Sześć zrzutów, od najtrudniejszego": "Six screenshots, from hardest to easiest",
  "Pomyłka albo pominięcie pokazuje kolejny, łatwiejszy zrzut. Pierwszy bywa mocno przybliżony. Masz 6 prób.":
    "A wrong guess or a skip reveals the next, easier screenshot. The first one may be heavily cropped. You have 6 attempts.",
  "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: studio, rok wydania albo gatunek. Nie zabiera próby.":
    "Stuck? Reveal a hint above the answer field: the studio, release year or genre. It does not use an attempt.",
  "Zgadnij film po obsadzie, jak z napisów końcowych. Codziennie o północy nowa zagadka.":
    "Guess the movie from its cast, like reading the closing credits. A new puzzle every day at midnight.",
  "8 aktorów, od epizodów do gwiazdy": "8 actors, from bit parts to the star",
  "Każde pudło to kolejny aktor": "Each wrong guess reveals another actor",
  "Na starcie widać 3 aktorów z drugiego planu. Pomyłka albo pominięcie odsłania następnego, aż do gwiazdy filmu. Masz 6 prób.":
    "You start with 3 supporting actors. A wrong guess or a skip reveals another, until the star appears. You have 6 attempts.",
  "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: studio, rok premiery albo reżysera. Nie zabiera próby.":
    "Stuck? Reveal a hint above the answer field: the studio, release year or director. It does not use an attempt.",
  "Zgadnij film po fabule, od ogółu do szczegółu. Codziennie o północy nowa zagadka.":
    "Guess the movie from its plot, from broad clues to details. A new puzzle every day at midnight.",
  "7 wskazówek o fabule": "7 clues about the plot",
  "Każde pudło to więcej fabuły": "Each wrong guess reveals more of the plot",
  "Na starcie widać gatunek i pierwszy fragment fabuły. Każde pudło dopisuje kolejny fragment. Imiona i nazwy są zakryte. Masz 6 prób.":
    "You start with the genre and the first plot excerpt. Each wrong guess reveals another excerpt. Names are hidden. You have 6 attempts.",
  "Na starcie widać pierwszą wskazówkę. Każde pudło dopisuje kolejny fragment. Imiona i nazwy są zakryte. Masz 6 prób.":
    "You start with the first clue. Each wrong guess reveals another excerpt. Names are hidden. You have 6 attempts.",
  "7 linijek tekstu, od najtrudniejszej": "7 lines of lyrics, from hardest to easiest",
  "Wpisz tytuł piosenki": "Enter a song title",
  "Pomyłka albo pominięcie pokazuje kolejną, łatwiejszą linijkę. Masz 6 prób.":
    "A wrong guess or a skip reveals the next, easier line. You have 6 attempts.",
  "Utknąłeś? Nad polem odpowiedzi odblokujesz podpowiedź: rok wydania, gatunek albo wykonawcę. Nie zabiera próby.":
    "Stuck? Reveal a hint above the answer field: the release year, genre or artist. It does not use an attempt.",
  "Kratka łączy wiersz i kolumnę": "Each square combines a row and a column",
  "Sześć kadrów, od najtrudniejszego": "Six stills, from hardest to easiest",
  Próba: "Attempt",
};

const MODES_EN: Record<Mode, Partial<ModeCopy>> = {
  movies: {
    label: "Movies",
    tab: "Stills",
    tagline: "Guess the movie from a single still",
    show: "Screening",
    next: "Next screening in",
    ended: "SCREENING ENDED",
    placeholder: "Enter a movie title",
    frameAlt: "Movie still",
    missing: "Today's screening has not started yet",
    firstWin: "Solve your first screening to see your attempt breakdown here.",
  },
  cast: {
    label: "Cast",
    tab: "Cast",
    tagline: "Guess the movie from its cast",
    show: "Cast",
    next: "Next cast puzzle in",
    ended: "CREDITS ENDED",
    placeholder: "Enter a movie title",
    frameAlt: "Movie cast",
    missing: "Today's cast list is not ready yet",
    firstWin: "Guess your first movie from its cast to see your attempt breakdown here.",
  },
  plot: {
    label: "Plot",
    tab: "Plot",
    tagline: "Guess the movie from its plot",
    show: "Plot",
    next: "Next plot puzzle in",
    ended: "STORY ENDED",
    placeholder: "Enter a movie title",
    frameAlt: "Clues about the movie plot",
    missing: "Today's plot puzzle has not started yet",
    firstWin: "Guess your first movie from its plot to see your attempt breakdown here.",
  },
  games: {
    label: "Games",
    tab: "Screenshots",
    tagline: "Guess the game from a screenshot",
    show: "Session",
    next: "Next session in",
    ended: "SESSION ENDED",
    placeholder: "Enter a game title",
    frameAlt: "Game screenshot",
    missing: "Today's session has not started yet",
    firstWin: "Solve your first session to see your attempt breakdown here.",
  },
  music: {
    label: "Music",
    tab: "Lyrics",
    tagline: "Guess the song from its lyrics",
    show: "Song",
    next: "Next song in",
    ended: "SONG ENDED",
    placeholder: "Enter a song title or artist",
    frameAlt: "Song lyric excerpt",
    missing: "Today's song is not available yet",
    firstWin: "Solve your first song to see your attempt breakdown here.",
  },
};

export function tr(value: string, locale: Locale) {
  if (locale === "pl") return value;
  const exact = EN[value];
  if (exact) return exact;
  const patterns: [RegExp, (match: RegExpMatchArray) => string][] = [
    [/^Trafione w (\d+)\. próbie$/, (m) => `Solved on attempt ${m[1]}`],
    [/^Wypełniono planszę w (\d+) próbach$/, (m) => `Grid completed in ${m[1]} attempts`],
    [/^Sprawa rozwiązana po (\d+) akcjach$/, (m) => `Case solved in ${m[1]} guesses`],
    [/^W trakcie, wykorzystane próby: (\d+) z (\d+)$/, (m) => `In progress, attempts used: ${m[1]} of ${m[2]}`],
    [/^Seria: (\d+) dni$/, (m) => `Streak: ${m[1]} days`],
    [/^\d+\. próba: /, (m) => m[0].replace(". próba: ", " attempt: ")],
    [/^Próba (\d+): (\d+)$/, (m) => `Attempt ${m[1]}: ${m[2]}`],
    [/^Archiwum zagadek: (\d+)$/, (m) => `Puzzle archive: ${m[1]}`],
  ];
  for (const [pattern, format] of patterns) {
    const match = value.match(pattern);
    if (match) return format(match);
  }
  return value;
}

export function modeCopy(mode: Mode, locale: Locale): ModeCopy {
  return locale === "pl" ? MODES[mode] : { ...MODES[mode], ...MODES_EN[mode] };
}
