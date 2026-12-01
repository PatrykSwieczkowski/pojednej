import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, puzzleNumber, warsawDate } from "@/lib/date";

const actions = vi.hoisted(() => ({
  getOverview: vi.fn(),
  listPuzzles: vi.fn(),
  getPuzzle: vi.fn(),
  deletePuzzle: vi.fn(),
  savePuzzle: vi.fn(),
  discardUploads: vi.fn(),
  listTitles: vi.fn(),
  importTitles: vi.fn(),
  importCatalog: vi.fn(),
  gridBoards: vi.fn(),
  gridBuilderData: vi.fn(),
  rerollGrid: vi.fn(),
  setGridBoard: vi.fn(),
  detectiveDays: vi.fn(),
  rerollDetective: vi.fn(),
  setDetectiveFilm: vi.fn(),
  findStock: vi.fn(),
  saveTitle: vi.fn(),
  deleteTitle: vi.fn(),
  getUploadUrl: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), pathname: "/admin", search: "" }));
const upload = vi.hoisted(() => ({ uploadImage: vi.fn(), cropBottom: vi.fn(async (file: File) => file) }));

vi.mock("@/app/admin/actions", () => actions);
vi.mock("@/lib/admin/upload", () => upload);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  usePathname: () => nav.pathname,
  useSearchParams: () => new URLSearchParams(nav.search),
}));

const today = warsawDate();
const ok = <T,>(data: T) => Promise.resolve({ ok: true as const, data });
const fail = (error: string) => Promise.resolve({ ok: false as const, error });

const movieTitles = [
  { id: "t-matrix", title: "Matrix", originalTitle: "The Matrix", year: 1999, platform: undefined, puzzles: 1 },
  { id: "t-mis", title: "Miś", originalTitle: undefined, year: 1981, platform: undefined, puzzles: 0 },
];

const puzzleRows = [
  {
    id: "p2",
    titleId: "t-mis",
    mode: "movies",
    date: addDays(today, 1),
    number: puzzleNumber(addDays(today, 1)),
    title: "Miś",
    year: 1981,
    frameCount: 6,
    hasPoster: false,
    sample: false,
    published: false,
    players: 0,
    solved: 0,
    solvedPercent: null,
  },
  {
    id: "p1",
    titleId: "t-matrix",
    mode: "movies",
    date: today,
    number: puzzleNumber(today),
    title: "Matrix",
    year: 1999,
    frameCount: 6,
    hasPoster: true,
    sample: true,
    published: true,
    players: 40,
    solved: 22,
    solvedPercent: 55,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  nav.pathname = "/admin";
  nav.search = "";
  actions.listTitles.mockImplementation(() => ok(movieTitles));
  actions.listPuzzles.mockImplementation(() => ok(puzzleRows));
  actions.findStock.mockReset();
  actions.findStock.mockImplementation(() => ok(null));
  URL.createObjectURL = vi.fn(() => "blob:preview");
});

describe("Dashboard", () => {
  it("shows both modes, today's status and links empty days to a new puzzle", async () => {
    const { Dashboard } = await import("./Dashboard");
    const mode = { total: 3, scheduled: 1, titles: 400, lastScheduled: addDays(today, 1) };
    actions.getOverview.mockReturnValue(
      ok({
        today,
        movies: { ...mode, hasToday: true, dates: [today, addDays(today, 1)] },
        cast: { ...mode, hasToday: true, dates: [today] },
        plot: { ...mode, hasToday: true, dates: [today] },
        games: { ...mode, hasToday: false, lastScheduled: null, dates: [] },
        music: { ...mode, hasToday: true, dates: [today] },
      }),
    );
    render(<Dashboard />);
    expect(await screen.findAllByText("Dzisiejsza zagadka jest gotowa.")).toHaveLength(4);
    expect(screen.getByText(/Brak zagadki na dziś/)).toBeInTheDocument();
    expect(screen.getByText("Brak zaplanowanych zagadek.")).toBeInTheDocument();
    const empty = screen.getAllByRole("link", { name: /brak zagadki, dodaj/ })[0];
    expect(empty.getAttribute("href")).toMatch(/^\/admin\/puzzles\/movies\/new\?date=\d{4}-\d{2}-\d{2}$/);
    expect(screen.getAllByRole("link", { name: /zagadka gotowa/ })[0]).toHaveAttribute("href", "/admin/puzzles/movies");
  });

  it("shows an error", async () => {
    const { Dashboard } = await import("./Dashboard");
    actions.getOverview.mockReturnValue(fail("Sesja wygasła. Zaloguj się ponownie."));
    render(<Dashboard />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Sesja wygasła");
  });
});

describe("PuzzleList", () => {
  it("lists, filters and deletes puzzles", async () => {
    const user = userEvent.setup();
    const { PuzzleList } = await import("./PuzzleList");
    actions.deletePuzzle.mockReturnValue(ok(null));
    render(<PuzzleList mode="movies" />);
    expect(await screen.findByRole("link", { name: "Miś" })).toHaveAttribute("href", "/admin/puzzles/movies/p2");
    expect(screen.getByText("Zaplanowana")).toBeInTheDocument();
    expect(screen.getByText("Przykładowa")).toBeInTheDocument();
    expect(screen.getByText("(55% trafiło)")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Rozwiązali / gracze" })).toBeInTheDocument();
    expect(screen.getByText("22 / 40", { exact: false })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Szukaj zagadki"), "matrix");
    expect(screen.queryByRole("link", { name: "Miś" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Usuń Matrix" }));
    await user.click(await screen.findByRole("button", { name: "Usuń zagadkę" }));
    expect(actions.deletePuzzle).toHaveBeenCalledWith("p1");
    expect(await screen.findByText(/Usunięto zagadkę/)).toBeInTheDocument();
    expect(screen.getByText("Brak pasujących zagadek")).toBeInTheDocument();
  });

  it("shows an empty state and delete errors", async () => {
    const user = userEvent.setup();
    const { PuzzleList, PuzzleStatus } = await import("./PuzzleList");
    actions.deletePuzzle.mockReturnValue(fail("Nie udało się usunąć."));
    render(<PuzzleList mode="games" />);
    await user.click(await screen.findByRole("button", { name: "Usuń Miś" }));
    await user.click(await screen.findByRole("button", { name: "Usuń zagadkę" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nie udało się usunąć.");
    actions.listPuzzles.mockReturnValue(ok([]));
    render(<PuzzleList mode="games" />);
    expect(await screen.findByRole("link", { name: "Dodaj pierwszą zagadkę" })).toBeInTheDocument();
    render(<PuzzleStatus published sample={false} />);
    expect(screen.getByText("Opublikowana")).toBeInTheDocument();
  });
});

describe("TitlesPage and TitleDialog", () => {
  it("searches, adds, edits and deletes titles", async () => {
    const user = userEvent.setup();
    const { TitlesPage } = await import("./TitlesPage");
    actions.saveTitle.mockReturnValueOnce(fail("„Miś” (1981) jest już w bazie.")).mockReturnValue(ok("t-new"));
    actions.deleteTitle.mockReturnValueOnce(fail("Tego tytułu używa zagadka.")).mockReturnValue(ok(null));
    render(<TitlesPage mode="games" />);
    expect(await screen.findByText("Matrix")).toBeInTheDocument();
    expect(screen.getByText("2 z 2")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Szukaj tytułu"), "mis");
    expect(screen.queryByText("Matrix")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Nowy tytuł" }));
    const dialog = await screen.findByRole("dialog", { name: "Nowy tytuł" });
    await user.type(within(dialog).getByLabelText("Tytuł polski"), "Miś");
    await user.type(within(dialog).getByLabelText("Rok"), "1981");
    await user.type(within(dialog).getByLabelText("Platforma"), "PC");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj tytuł" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("jest już w bazie");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj tytuł" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(actions.saveTitle).toHaveBeenLastCalledWith({
      id: undefined,
      mode: "games",
      title: "Miś",
      originalTitle: "",
      year: 1981,
      platform: "PC",
    });
    expect(screen.getByText("Dodano tytuł.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edytuj Miś" }));
    const edit = await screen.findByRole("dialog", { name: "Edytuj tytuł" });
    expect(within(edit).getByLabelText("Tytuł polski")).toHaveValue("Miś");
    await user.click(within(edit).getByRole("button", { name: "Zapisz zmiany" }));
    expect(await screen.findByText("Zapisano „Miś”.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Usuń Miś" }));
    await user.click(await screen.findByRole("button", { name: "Usuń tytuł" }));
    expect(await screen.findByText("Tego tytułu używa zagadka.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Usuń Miś" }));
    await user.click(await screen.findByRole("button", { name: "Usuń tytuł" }));
    expect(await screen.findByText("Usunięto „Miś”.")).toBeInTheDocument();
  });

  it("fills the base from TMDB step by step and reports the totals", async () => {
    const user = userEvent.setup();
    const { TitlesPage } = await import("./TitlesPage");
    let release: () => void = () => {};
    actions.importCatalog.mockImplementation(
      (_mode: string, step: number) =>
        new Promise((resolve) => {
          const data = { added: 10, skipped: 2, done: step === 1 };
          if (step === 0) release = () => resolve({ ok: true, data });
          else resolve({ ok: true, data });
        }),
    );
    render(<TitlesPage mode="movies" />);
    await user.click(await screen.findByRole("button", { name: "Uzupełnij z TMDB" }));
    expect(screen.getByRole("button", { name: "Pobieram 0%" })).toBeDisabled();
    release();
    expect(await screen.findByText(/dodano 20, pominięto 4/)).toBeInTheDocument();
    expect(actions.importCatalog).toHaveBeenCalledTimes(2);
  });

  it("stops the catalog import on an error and hides it for music", async () => {
    const user = userEvent.setup();
    const { TitlesPage } = await import("./TitlesPage");
    actions.importCatalog
      .mockReturnValueOnce(ok({ added: 40, skipped: 0, done: false }))
      .mockReturnValueOnce(fail("RAWG odpowiedział błędem 500."));
    const { unmount } = render(<TitlesPage mode="games" />);
    await user.click(await screen.findByRole("button", { name: "Uzupełnij z RAWG" }));
    expect(await screen.findByText("RAWG odpowiedział błędem 500. Dodano dotąd 40 tytułów.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Uzupełnij z RAWG" })).toBeEnabled();
    unmount();
    render(<TitlesPage mode="music" />);
    await screen.findByText("Matrix");
    expect(screen.queryByRole("button", { name: /Uzupełnij z/ })).not.toBeInTheDocument();
  });

  it("closes the dialog with cancel and pages long lists", async () => {
    const user = userEvent.setup();
    const { TitlesPage } = await import("./TitlesPage");
    actions.listTitles.mockReturnValue(
      ok(Array.from({ length: 130 }, (_, i) => ({ id: `t${i}`, title: `Film ${i}`, year: 2000, puzzles: 0 }))),
    );
    render(<TitlesPage mode="movies" />);
    expect(await screen.findAllByRole("row")).toHaveLength(101);
    await user.click(screen.getByRole("button", { name: "Pokaż kolejne 30" }));
    expect(screen.getAllByRole("row")).toHaveLength(131);
    await user.type(screen.getByLabelText("Szukaj tytułu"), "zzz");
    expect(screen.getByText("Brak pasujących tytułów")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Nowy tytuł" }));
    await user.click(await screen.findByRole("button", { name: "Anuluj" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("PuzzleEditor", () => {
  it("offers IGDB screenshots for games and fills the game hints", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    actions.listTitles.mockReturnValue(
      ok([{ id: "t-hades", title: "Hades", originalTitle: undefined, year: 2020, platform: "PC", puzzles: 0 }]),
    );
    actions.findStock.mockReturnValue(
      ok({
        title: "Hades",
        year: 2020,
        details: ["Supergiant Games", "Roguelike"],
        clues: { studio: "Supergiant Games", genre: "Roguelike" },
        poster: null,
        stills: [],
      }),
    );
    render(<PuzzleEditor mode="games" initialDate={addDays(today, 6)} />);
    await user.type(await screen.findByLabelText("Szukaj tytułu odpowiedzi"), "hades");
    await user.click(screen.getByRole("button", { name: /Hades/ }));
    expect(await screen.findByText("IGDB, Steam ani RAWG nie mają zrzutów dla tej gry.")).toBeInTheDocument();
    expect(actions.findStock).toHaveBeenCalledWith("games", { title: "Hades", originalTitle: undefined, year: 2020 });
    expect(screen.getByLabelText("Studio")).toHaveValue("Supergiant Games");
    expect(screen.getByLabelText("Gatunek")).toHaveValue("Roguelike");
    expect(screen.getByText("Dane i zrzuty ekranu pochodzą z IGDB.com, sklepu Steam i RAWG.")).toBeInTheDocument();

    let counter = 0;
    upload.uploadImage.mockImplementation(async () => `g${counter++}`);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, blob: async () => new Blob(["x"], { type: "image/jpeg" }) })),
    );
    actions.findStock.mockReturnValue(
      ok({
        title: "Hades",
        year: 2020,
        details: [],
        clues: {},
        poster: null,
        stills: [{ thumb: "https://img.test/t.jpg", full: "https://img.test/f.jpg" }],
      }),
    );
    await user.click(screen.getByRole("button", { name: "Szukaj ponownie w IGDB, Steam i RAWG" }));
    await user.click(await screen.findByRole("button", { name: "Obraz z IGDB, Steam i RAWG 1" }));
    await user.click(screen.getByRole("checkbox", { name: /Przytnij znak wodny/ }));
    await user.click(screen.getByRole("button", { name: "Dodaj zaznaczone (1)" }));
    await waitFor(() => expect(upload.uploadImage).toHaveBeenCalledTimes(1));
    expect(upload.cropBottom).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("fills frames, the poster and hints from TMDB", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    let counter = 0;
    upload.uploadImage.mockImplementation(async () => `s${counter++}`);
    actions.findStock
      .mockReturnValueOnce(ok(null))
      .mockReturnValueOnce(fail("Brak klucza TMDB."))
      .mockReturnValue(
        ok({
          title: "Matrix",
          year: 1999,
          details: ["Warner Bros.", "reż. Lana Wachowski"],
          clues: { studio: "Warner Bros.", director: "Lana Wachowski" },
          poster: "https://img.test/p.jpg",
          stills: ["a", "b", "c"].map((name) => ({
            thumb: `https://img.test/small/${name}.jpg`,
            full: `https://img.test/${name}.jpg`,
          })),
        }),
      );
    const fetchMock = vi.fn<(url: string) => Promise<{ ok: boolean; blob: () => Promise<Blob> }>>(async () => ({
      ok: true,
      blob: async () => new Blob(["x"], { type: "image/jpeg" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    render(<PuzzleEditor mode="movies" initialDate={addDays(today, 5)} />);
    expect(await screen.findByRole("button", { name: "Pobierz kadry z TMDB" })).toBeDisabled();
    await user.type(screen.getByLabelText("Szukaj tytułu odpowiedzi"), "matrix");
    await user.click(screen.getByRole("button", { name: /Matrix/ }));
    expect(await screen.findByText(/TMDB nie zna tego tytułu/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pobierz kadry z TMDB" }));
    expect(await screen.findByText("Brak klucza TMDB.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Reżyseria"), "Ktoś");
    await user.click(screen.getByRole("button", { name: "Pobierz kadry z TMDB" }));
    expect(await screen.findByText(/Znaleziono:/)).toHaveTextContent(
      "Matrix (1999), Warner Bros., reż. Lana Wachowski",
    );
    await waitFor(() => expect(upload.uploadImage).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenLastCalledWith("https://img.test/p.jpg");
    expect(screen.queryByRole("button", { name: "Użyj plakatu z TMDB" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Usuń Plakat" }));
    expect(await screen.findByRole("button", { name: "Użyj plakatu z TMDB" })).toBeInTheDocument();
    expect(screen.getByLabelText("Studio")).toHaveValue("Warner Bros.");
    expect(screen.getByLabelText("Reżyseria")).toHaveValue("Ktoś");
    await user.click(screen.getByRole("button", { name: "Obraz z TMDB 2" }));
    await user.click(screen.getByRole("button", { name: "Obraz z TMDB 1" }));
    await user.click(screen.getByRole("button", { name: "Obraz z TMDB 1" }));
    await user.click(screen.getByRole("button", { name: "Obraz z TMDB 3" }));
    await user.click(screen.getByRole("button", { name: "Dodaj zaznaczone (2)" }));
    await waitFor(() => expect(upload.uploadImage).toHaveBeenCalledTimes(3));
    expect(fetchMock.mock.calls.slice(1).map(([url]) => url)).toEqual([
      "https://img.test/b.jpg",
      "https://img.test/c.jpg",
    ]);
    await user.click(screen.getByRole("button", { name: "Użyj plakatu z TMDB" }));
    await waitFor(() => expect(upload.uploadImage).toHaveBeenCalledTimes(4));
    expect(screen.queryByRole("button", { name: "Użyj plakatu z TMDB" })).not.toBeInTheDocument();
    fetchMock.mockResolvedValue({ ok: false, blob: async () => new Blob() });
    await user.click(screen.getByRole("button", { name: "Obraz z TMDB 1" }));
    await user.click(screen.getByRole("button", { name: "Dodaj zaznaczone (1)" }));
    expect(await screen.findByText("Nie udało się pobrać obrazu z TMDB.")).toBeInTheDocument();

    fetchMock.mockResolvedValue({ ok: true, blob: async () => new Blob(["x"], { type: "image/jpeg" }) });
    actions.findStock.mockReturnValue(
      ok({
        title: "Miś",
        year: 1981,
        details: ["Perspektywa"],
        clues: { studio: "Perspektywa", director: "Stanisław Bareja" },
        poster: "https://img.test/mis.jpg",
        stills: [],
      }),
    );
    actions.discardUploads.mockReturnValue(ok(null));
    await user.type(screen.getByLabelText("Szukaj tytułu odpowiedzi"), "mis");
    await user.click(screen.getByRole("button", { name: /Miś/ }));
    expect(await screen.findByText(/Znaleziono:/)).toHaveTextContent("Miś (1981), Perspektywa");
    expect(screen.getByLabelText("Studio")).toHaveValue("Perspektywa");
    expect(screen.getByLabelText("Reżyseria")).toHaveValue("Ktoś");
    expect(actions.discardUploads).toHaveBeenCalledWith(["s3"]);
    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith("https://img.test/mis.jpg"));
    vi.unstubAllGlobals();
  });

  it("picks the next free day, splits pasted lyrics, warns about a reused title and opens the next puzzle", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    actions.savePuzzle.mockReturnValue(ok("p-song"));
    render(<PuzzleEditor mode="music" />);
    await waitFor(() => expect(screen.getByLabelText("Data publikacji")).toHaveValue(addDays(today, 2)));
    await user.type(screen.getByLabelText("Szukaj tytułu odpowiedzi"), "mis");
    await user.click(screen.getByRole("button", { name: /Miś/ }));
    expect(screen.getByText(/Ten tytuł był już odpowiedzią w zagadce #/)).toBeInTheDocument();
    await user.click(screen.getByLabelText(/^Linijka 2/));
    await user.paste("druga\n\ntrzecia\r\nczwarta\npiąta\nszósta\nza dużo");
    expect(screen.getByLabelText(/^Linijka 2/)).toHaveValue("druga");
    expect(screen.getByLabelText(/^Linijka 6/)).toHaveValue("szósta");
    await user.click(screen.getByLabelText(/^Linijka 1/));
    await user.paste("pierwsza");
    expect(screen.getByLabelText(/^Linijka 1/)).toHaveValue("pierwsza");
    await user.click(screen.getByRole("button", { name: "Zapisz i dodaj następną" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith(`/admin/puzzles/music/new?date=${addDays(today, 3)}`));
  });

  it("fills empty frames from the clipboard and from several dropped files in name order", async () => {
    const { PuzzleEditor } = await import("./PuzzleEditor");
    let counter = 0;
    upload.uploadImage.mockImplementation(async () => `s${counter++}`);
    render(<PuzzleEditor mode="movies" initialDate={addDays(today, 4)} />);
    const grid = (await screen.findAllByText("Wgraj albo upuść plik"))[0].closest(".grid")!;
    const image = (name: string) => new File(["x"], name, { type: "image/png" });
    const paste = new Event("paste", { cancelable: true });
    Object.defineProperty(paste, "clipboardData", { value: { files: [image("zrzut.png"), new File(["t"], "a.txt")] } });
    window.dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(true);
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(1));
    const empty = new Event("paste", { cancelable: true });
    Object.defineProperty(empty, "clipboardData", { value: { files: [] } });
    window.dispatchEvent(empty);
    expect(empty.defaultPrevented).toBe(false);
    fireEvent.drop(grid, { dataTransfer: { files: [image("k10.png"), image("k2.png"), image("k1.png")] } });
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(4));
    expect(upload.uploadImage.mock.calls.map(([file]) => (file as File).name)).toEqual([
      "zrzut.png",
      "k1.png",
      "k2.png",
      "k10.png",
    ]);
  });

  it("builds a music puzzle from six lyric lines", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    actions.savePuzzle.mockReturnValue(ok("p-song"));
    render(<PuzzleEditor mode="music" initialDate={addDays(today, 9)} />);
    await user.type(await screen.findByLabelText("Szukaj tytułu odpowiedzi"), "mis");
    await user.click(screen.getByRole("button", { name: /Miś/ }));
    expect(screen.queryByRole("button", { name: "Wgraj kilka naraz" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Zapisz zagadkę" }));
    expect(screen.getByRole("alert")).toHaveTextContent("wpisz wszystkie linijki (0/6)");
    for (let i = 1; i <= 6; i++) await user.type(screen.getByLabelText(new RegExp(`^Linijka ${i}`)), ` linijka ${i} `);
    expect(screen.getByText("(najłatwiejsza)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Zapisz zagadkę" }));
    expect(await screen.findByText(/Zapisano zagadkę #/)).toBeInTheDocument();
    expect(actions.savePuzzle).toHaveBeenLastCalledWith({
      id: undefined,
      mode: "music",
      date: addDays(today, 9),
      titleId: "t-mis",
      frames: [],
      lines: Array.from({ length: 6 }, (_, i) => `linijka ${i + 1}`),
      clues: {},
      poster: undefined,
    });
  });

  it("loads the cast and the plot clues from TMDB for the cast and plot modes", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    upload.uploadImage.mockResolvedValue("s-poster");
    const match = (lines: { cast: string[]; plot: string[] }, poster: string | null) =>
      ok({ title: "Matrix", year: 1999, details: [], clues: { studio: "Warner Bros." }, poster, stills: [], lines });
    const eight = ["G", "F", "E", "D", "C", "B", "A", "Keanu Reeves"];
    actions.findStock
      .mockReturnValueOnce(match({ cast: eight, plot: [] }, "https://img.test/p.jpg"))
      .mockReturnValueOnce(match({ cast: ["Jedna", "Druga"], plot: [] }, null))
      .mockReturnValueOnce(ok(null))
      .mockReturnValueOnce(fail("Brak klucza TMDB."));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, blob: async () => new Blob(["x"], { type: "image/jpeg" }) })),
    );
    actions.savePuzzle.mockReturnValue(ok("p-cast"));
    render(<PuzzleEditor mode="cast" initialDate={addDays(today, 11)} />);
    expect(await screen.findByRole("button", { name: "Wczytaj z TMDB" })).toBeDisabled();
    await user.type(screen.getByLabelText("Szukaj tytułu odpowiedzi"), "matrix");
    await user.click(screen.getByRole("button", { name: /Matrix/ }));
    expect(await screen.findByText(/Wczytano z TMDB/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Aktor 8/)).toHaveValue("Keanu Reeves");
    expect(screen.getAllByText("(widać na starcie)")).toHaveLength(3);
    expect(screen.getByText("(po 5. próbie)")).toBeInTheDocument();
    expect(screen.getByLabelText("Studio")).toHaveValue("Warner Bros.");
    await waitFor(() => expect(upload.uploadImage).toHaveBeenCalled());
    await user.click(screen.getByRole("button", { name: "Wczytaj z TMDB" }));
    expect(await screen.findByText(/TMDB dało tylko 2 z 8/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Aktor 1/)).toHaveValue("Jedna");
    await user.clear(screen.getByLabelText(/^Aktor 1/));
    await user.type(screen.getByLabelText(/^Aktor 1/), "Własny");
    await user.click(screen.getByRole("button", { name: "Wczytaj z TMDB" }));
    expect(await screen.findByText(/TMDB nie zna tego filmu/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Wczytaj z TMDB" }));
    expect(await screen.findByText("Brak klucza TMDB.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Aktor 1/)).toHaveValue("Własny");
    vi.unstubAllGlobals();
  });

  it("keeps edited plot clues when TMDB is asked again", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    const plot = [
      "Gatunek: akcja. Lata 90.",
      "Zdanie 1",
      "Zdanie 2",
      "Zdanie 3",
      "Zdanie 4",
      "Bohaterowie: Neo",
      "Reżyseria: X",
    ];
    const source = { label: "Wikipedia: Matrix", url: "https://pl.wikipedia.org/wiki/Matrix" };
    actions.findStock.mockReturnValue(
      ok({
        title: "Matrix",
        year: 1999,
        details: [],
        clues: {},
        poster: null,
        stills: [],
        lines: { cast: [], plot },
        source,
        rewritten: true,
        plot: { title: "Matrix", originalTitle: null, year: 1999, heroes: ["Neo"], story: "Haker odkrywa prawdę." },
      }),
    );
    actions.savePuzzle.mockReturnValue(ok("p-new"));
    render(<PuzzleEditor mode="plot" initialDate={addDays(today, 12)} />);
    expect(await screen.findByText(/Fabułę bierzemy z polskiej Wikipedii/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Szukaj tytułu odpowiedzi"), "matrix");
    await user.click(screen.getByRole("button", { name: /Matrix/ }));
    expect(await screen.findByLabelText(/^Wskazówka 7/)).toHaveValue("Reżyseria: X");
    expect(screen.getByLabelText(/^Wskazówka 2/)).toHaveValue("Zdanie 1");
    expect(screen.getAllByText("(widać na starcie)")).toHaveLength(2);
    expect(screen.getByRole("link", { name: "Wikipedia: Matrix" })).toHaveAttribute("href", source.url);
    expect(screen.getByText(/fabułę prostym językiem przepisał Claude/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Kopiuj polecenie dla Claude" })).toBeInTheDocument();
    await user.type(
      screen.getByLabelText("Odpowiedź Claude"),
      "Pierwsza prosta wskazówka.{enter}Druga prosta wskazówka.{enter}Trzecia prosta wskazówka.{enter}Czwarta prosta wskazówka.",
    );
    await user.click(screen.getByRole("button", { name: "Wstaw wskazówki" }));
    expect(screen.getByLabelText(/^Wskazówka 2/)).toHaveValue("Pierwsza prosta wskazówka.");
    expect(screen.getByLabelText(/^Wskazówka 5/)).toHaveValue("Czwarta prosta wskazówka.");
    expect(screen.getByLabelText(/^Wskazówka 6/)).toHaveValue("Bohaterowie: Neo");
    await user.type(screen.getByLabelText(/^Wskazówka 2/), " i więcej");
    await user.click(screen.getByRole("button", { name: "Wczytaj z TMDB" }));
    await waitFor(() => expect(actions.findStock).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText(/^Wskazówka 2/)).toHaveValue("Pierwsza prosta wskazówka. i więcej");
    await user.click(screen.getAllByRole("button", { name: /^Zapisz/ })[0]);
    await waitFor(() =>
      expect(actions.savePuzzle).toHaveBeenCalledWith(expect.objectContaining({ mode: "plot", source })),
    );
  });

  it("imports a pasted list of titles", async () => {
    const user = userEvent.setup();
    const { TitlesPage } = await import("./TitlesPage");
    actions.listTitles.mockReturnValue(ok([]));
    actions.importTitles.mockReturnValueOnce(fail("Brak dostępu.")).mockReturnValue(ok({ added: 2, skipped: 1 }));
    render(<TitlesPage mode="music" />);
    await user.click(await screen.findByRole("button", { name: "Wklej listę" }));
    const dialog = await screen.findByRole("dialog", { name: "Wklej listę tytułów" });
    await user.click(within(dialog).getByRole("button", { name: "Dodaj tytuły" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Wklej co najmniej jedną linię.");
    await user.type(within(dialog).getByLabelText("Lista tytułów"), "Bez roku");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj tytuły" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Linia 1");
    await user.clear(within(dialog).getByLabelText("Lista tytułów"));
    await user.type(within(dialog).getByLabelText("Lista tytułów"), "Imagine; 1971; John Lennon");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj tytuły" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Brak dostępu.");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj tytuły" }));
    expect(await screen.findByText("Dodano 2, pominięto 1 (już były w bazie).")).toBeInTheDocument();
    expect(actions.importTitles).toHaveBeenLastCalledWith("music", [
      { title: "Imagine", year: 1971, artist: "John Lennon", originalTitle: undefined, platform: undefined },
    ]);
  });

  it("adds songs with their artist", async () => {
    const user = userEvent.setup();
    const { TitlesPage } = await import("./TitlesPage");
    actions.listTitles.mockReturnValue(
      ok([{ id: "s1", title: "Wonderwall", year: 1995, artist: "Oasis", puzzles: 1 }]),
    );
    actions.saveTitle.mockReturnValue(ok("s-new"));
    render(<TitlesPage mode="music" />);
    expect(await screen.findByRole("heading", { name: "Piosenki" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Oasis" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Nowy tytuł" }));
    const dialog = await screen.findByRole("dialog", { name: "Nowy tytuł" });
    await user.type(within(dialog).getByLabelText("Tytuł polski"), "Imagine");
    await user.type(within(dialog).getByLabelText("Rok"), "1971");
    await user.type(within(dialog).getByLabelText("Wykonawca"), "John Lennon");
    await user.click(within(dialog).getByRole("button", { name: "Dodaj tytuł" }));
    await waitFor(() =>
      expect(actions.saveTitle).toHaveBeenLastCalledWith(
        expect.objectContaining({ mode: "music", title: "Imagine", artist: "John Lennon", platform: undefined }),
      ),
    );
  });

  it("builds and saves a new puzzle", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    let counter = 0;
    upload.uploadImage.mockImplementation(async () => `s${counter++}`);
    actions.savePuzzle.mockReturnValueOnce(fail("Na ten dzień jest już zagadka.")).mockReturnValue(ok("p-new"));
    actions.discardUploads.mockReturnValue(ok(null));
    render(<PuzzleEditor mode="movies" initialDate={today} />);

    await user.click(await screen.findByRole("button", { name: "Zapisz zagadkę" }));
    expect(screen.getByRole("alert")).toHaveTextContent("wybierz odpowiedź");
    expect(screen.getByText(/Na ten dzień jest już zagadka w tym trybie/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("Szukaj tytułu odpowiedzi"), "zzz");
    expect(screen.getByText(/Nie ma takiego tytułu w bazie/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Szukaj tytułu odpowiedzi"));
    await user.type(screen.getByLabelText("Szukaj tytułu odpowiedzi"), "mis");
    await user.click(screen.getByRole("button", { name: /Miś/ }));
    expect(screen.getByText(/Odpowiedź:/)).toHaveTextContent("Miś");

    await user.click(screen.getByRole("button", { name: /Najbliższy wolny dzień/ }));
    expect(screen.getByLabelText("Data publikacji")).toHaveValue(addDays(today, 2));
    await user.type(screen.getByLabelText("Studio"), "Perspektywa");

    const files = Array.from({ length: 7 }, (_, i) => new File([`x${i}`], `k${i}.png`, { type: "image/png" }));
    await user.upload(screen.getByLabelText("Wgraj kilka kadrów naraz"), files);
    expect(await screen.findByRole("alert")).toHaveTextContent("Wolnych miejsc: 6");
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(6));
    await user.click(screen.getByRole("button", { name: "Przesuń Kadr 1 dalej" }));
    await user.click(screen.getByRole("button", { name: "Przesuń Kadr 2 wcześniej" }));
    await user.upload(screen.getByLabelText("Plik: Plakat"), files[6]);
    await waitFor(() => expect(screen.getAllByRole("img")).toHaveLength(7));
    await user.click(screen.getByRole("button", { name: "Usuń Plakat" }));

    await user.click(screen.getByRole("button", { name: "Zapisz zagadkę" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Na ten dzień jest już zagadka.");
    await user.click(screen.getByRole("button", { name: "Zapisz zagadkę" }));
    expect(await screen.findByText(/Zapisano zagadkę #/)).toBeInTheDocument();
    expect(actions.savePuzzle).toHaveBeenLastCalledWith({
      id: undefined,
      mode: "movies",
      date: addDays(today, 2),
      titleId: "t-mis",
      frames: ["s0", "s1", "s2", "s3", "s4", "s5"],
      clues: { studio: "Perspektywa" },
      poster: undefined,
    });
    expect(nav.replace).toHaveBeenCalledWith("/admin/puzzles/movies/p-new");
  });

  it("edits an existing puzzle, reports upload errors, cancels and deletes", async () => {
    const user = userEvent.setup();
    const { PuzzleEditor } = await import("./PuzzleEditor");
    upload.uploadImage
      .mockRejectedValueOnce(new Error("Plik jest za duży. Limit to 15 MB."))
      .mockResolvedValue("s-new");
    actions.discardUploads.mockReturnValue(ok(null));
    actions.deletePuzzle.mockReturnValueOnce(fail("Brak dostępu.")).mockReturnValue(ok(null));
    actions.getPuzzle.mockReturnValue(
      ok({
        ...puzzleRows[1],
        titleId: "t-matrix",
        frames: Array.from({ length: 6 }, (_, i) => ({ id: `f${i}`, url: `http://x/${i}`, svg: false })),
        lines: [],
        poster: { id: "poster", url: "http://x/poster", svg: false },
      }),
    );
    render(<PuzzleEditor mode="movies" id="p1" />);
    expect(await screen.findByText(/Gracze już widzą tę zagadkę/)).toBeInTheDocument();
    expect(screen.getByLabelText("Data publikacji")).toHaveValue(today);
    await user.upload(screen.getByLabelText("Plik: Kadr 3"), new File(["x"], "a.png", { type: "image/png" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Plik jest za duży");
    await user.upload(screen.getByLabelText("Plik: Kadr 3"), new File(["x"], "a.png", { type: "image/png" }));
    await user.click(screen.getByRole("button", { name: "Usuń Kadr 6" }));
    await user.click(screen.getByRole("button", { name: "Zapisz zagadkę" }));
    expect(screen.getByRole("alert")).toHaveTextContent("wgraj wszystkie kadry (5/6)");

    await user.click(screen.getByRole("button", { name: "Usuń" }));
    await user.click(await screen.findByRole("button", { name: "Usuń zagadkę" }));
    expect(await screen.findByText("Brak dostępu.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Usuń" }));
    await user.click(await screen.findByRole("button", { name: "Usuń zagadkę" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/admin/puzzles/movies"));

    await user.click(screen.getByRole("button", { name: "Wróć do listy" }));
    expect(actions.discardUploads).toHaveBeenCalledWith(["s-new"]);
  });

  it("explains a missing puzzle and finds the next free day", async () => {
    const { PuzzleEditor, firstFreeDate } = await import("./PuzzleEditor");
    actions.getPuzzle.mockReturnValue(ok(null));
    render(<PuzzleEditor mode="games" id="gone" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Ta zagadka już nie istnieje.");
    expect(firstFreeDate(["2026-12-01", "2026-12-02"], "2026-12-01")).toBe("2026-12-03");
  });
});

describe("ImageSlot", () => {
  it("accepts a dropped file", async () => {
    const { ImageSlot } = await import("./ImageSlot");
    const onFile = vi.fn();
    render(<ImageSlot label="Kadr 1" image={null} busy={false} onFile={onFile} onRemove={() => {}} />);
    const zone = screen.getByRole("button", { name: "Wgraj albo upuść plik" }).parentElement!;
    const file = new File(["x"], "a.png", { type: "image/png" });
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.dragOver(zone);
    fireEvent.dragLeave(zone);
    fireEvent.drop(zone, { dataTransfer: { files: [file] } });
    expect(onFile).toHaveBeenCalledWith(file);
  });
});

describe("LoginForm and AdminLayout", () => {
  it("passes the return path to the login action", async () => {
    nav.search = "next=/admin/titles/games";
    const { LoginForm } = await import("./LoginForm");
    actions.login.mockResolvedValue({ error: "Nieprawidłowe hasło." });
    const user = userEvent.setup();
    const { container } = render(<LoginForm />);
    expect(container.querySelector('input[name="next"]')).toHaveValue("/admin/titles/games");
    await user.type(screen.getByLabelText("Hasło"), "zle");
    await user.click(screen.getByRole("button", { name: "Zaloguj się" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nieprawidłowe hasło.");
  });

  it("marks the current section and toggles the theme", async () => {
    nav.pathname = "/admin/titles/games/x";
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }) as unknown as typeof window.matchMedia;
    const { AdminLayout, sectionTitle } = await import("./AdminLayout");
    const user = userEvent.setup();
    render(
      <AdminLayout>
        <p>treść panelu</p>
      </AdminLayout>,
    );
    expect(screen.getByText("treść panelu")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Detektyw" })).toHaveAttribute("href", "/admin/detective");
    expect(screen.getByRole("link", { name: "Tytuły gier" })).toHaveAttribute("data-active", "true");
    expect(sectionTitle("/admin")).toBe("Pulpit");
    expect(sectionTitle("/elsewhere")).toBe("Panel");
    await user.click(screen.getByRole("button", { name: "Włącz jasny motyw" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    await user.click(screen.getByRole("button", { name: "Włącz ciemny motyw" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});

describe("GridBoards", () => {
  const genre = (value: string) => ({ kind: "genre" as const, value, label: `gatunek: ${value}` });
  const actor = (value: string, label: string) => ({ kind: "actor" as const, value, label });
  const period = { kind: "era" as const, value: "from-2020", label: "od 2020 r." };
  const studio = { kind: "studio" as const, value: "Marvel", label: "studio: Marvel" };
  const board = (prefix: string) => ({
    rows: [genre(`${prefix}1`), genre(`${prefix}2`), genre(`${prefix}3`)],
    cols: [genre(`${prefix}4`), genre(`${prefix}5`), genre(`${prefix}6`)],
  });

  it("lists upcoming boards and rerolls one", async () => {
    const user = userEvent.setup();
    const { GridBoards } = await import("./GridBoards");
    actions.gridBoards.mockReturnValue(
      ok([
        { date: "2026-12-01", ...board("a") },
        { date: "2026-12-02", rows: null, cols: null },
      ]),
    );
    actions.rerollGrid
      .mockReturnValueOnce(fail("Ktoś już gra na tej planszy, nie można jej przelosować."))
      .mockReturnValue(ok({ date: "2026-12-01", ...board("z") }));
    render(<GridBoards />);
    expect(await screen.findByText("gatunek: a1")).toBeInTheDocument();
    expect(screen.getByText(/Nie udało się ułożyć planszy/)).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Przelosuj" });
    await user.click(buttons[0]);
    expect(await screen.findByText(/Ktoś już gra/)).toBeInTheDocument();
    await user.click(buttons[0]);
    expect(await screen.findByText("gatunek: z1")).toBeInTheDocument();
    expect(screen.getByText(/Przelosowano planszę/)).toBeInTheDocument();
    expect(actions.rerollGrid).toHaveBeenLastCalledWith("2026-12-01");
  });

  it("filters categories by shared movies and saves a manual layout", async () => {
    const user = userEvent.setup();
    const rows = [actor("10", "z udziałem: Tom Holland"), actor("11", "z udziałem: Zendaya")];
    const cols = [period, studio];
    const categories = [...rows, ...cols, { kind: "decade" as const, value: "1980", label: "lata 80." }];
    const matches = rows.flatMap((row) => [
      { row: `actor:${row.value}`, col: "era:from-2020", answers: 12 },
      { row: `actor:${row.value}`, col: "studio:Marvel", answers: 8 },
      { row: "era:from-2020", col: `actor:${row.value}`, answers: 12 },
      { row: "studio:Marvel", col: `actor:${row.value}`, answers: 8 },
    ]);
    matches.push({ row: "studio:Marvel", col: "era:from-2020", answers: 8 });
    matches.push({ row: "era:from-2020", col: "studio:Marvel", answers: 8 });
    const gridOptions = { rows: categories, cols: categories, matches };
    const selectedBoard = { date: today, rows, cols };
    actions.gridBoards.mockReturnValue(ok([{ ...selectedBoard }]));
    actions.gridBuilderData.mockReturnValue(ok(gridOptions));
    actions.setGridBoard.mockReturnValue(ok(selectedBoard));
    const { GridBoards } = await import("./GridBoards");
    render(<GridBoards />);
    await user.click(await screen.findByRole("button", { name: "Ustaw" }));
    const firstRow = await screen.findByLabelText("Wiersz 1");
    expect(within(firstRow).getByRole("option", { name: "Studio: Marvel" })).toBeInTheDocument();
    expect(
      within(screen.getByLabelText("Kolumna 1")).getByRole("option", { name: "Aktor: Tom Holland" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Kolumna 1")).toHaveValue("");
    expect(screen.getByLabelText("Kolumna 2")).toHaveValue("");
    await user.selectOptions(firstRow, "");
    await user.selectOptions(firstRow, "actor:10");
    await user.selectOptions(screen.getByLabelText("Wiersz 2"), "actor:11");
    const firstColumn = screen.getByLabelText("Kolumna 1");
    expect(within(firstColumn).getByRole("option", { name: "Studio: Marvel" })).toBeInTheDocument();
    expect(within(firstColumn).getByRole("option", { name: "Okres: od 2020 r." })).toBeInTheDocument();
    expect(within(firstColumn).queryByRole("option", { name: "Dekada: lata 80." })).not.toBeInTheDocument();
    await user.selectOptions(firstColumn, "studio:Marvel");
    await user.selectOptions(screen.getByLabelText("Kolumna 2"), "era:from-2020");
    await user.click(screen.getByRole("button", { name: "Zapisz układ" }));
    expect(actions.setGridBoard).toHaveBeenCalledWith(today, rows, [studio, period]);
    expect(await screen.findByText(/Zapisano układ planszy/)).toBeInTheDocument();
  });
});

describe("DetectiveDays", () => {
  it("allows changing a started case", async () => {
    const user = userEvent.setup();
    const { DetectiveDays } = await import("./DetectiveDays");
    actions.detectiveDays.mockReturnValue(
      ok([
        { date: "2026-12-01", titleId: "t-matrix", title: "Matrix", year: 1999, poster: null, played: false },
        { date: "2026-12-02", titleId: "t-toy-story", title: "Toy Story", year: 1995, poster: null, played: true },
      ]),
    );
    actions.rerollDetective.mockImplementation((date: string) =>
      ok({ date, titleId: "t-inception", title: "Incepcja", year: 2010, poster: null, played: false }),
    );
    render(<DetectiveDays />);
    expect(await screen.findByText("Matrix (1999)")).toBeInTheDocument();
    expect(screen.getByText("Rozpoczęta")).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "Losuj ponownie" });
    expect(buttons[1]).toBeEnabled();
    await user.click(buttons[1]);
    expect(actions.rerollDetective).toHaveBeenCalledWith("2026-12-02");
    await user.click(buttons[0]);
    expect(await screen.findAllByText("Incepcja (2010)")).toHaveLength(2);
    expect(screen.getByText(/Wylosowano film/)).toBeInTheDocument();
    expect(actions.rerollDetective).toHaveBeenCalledWith("2026-12-01");
    actions.setDetectiveFilm.mockReturnValue(
      ok({ date: "2026-12-01", titleId: "t-matrix", title: "Matrix", year: 1999, poster: null, played: false }),
    );
    await user.click(screen.getAllByRole("button", { name: "Zmień film" })[0]);
    await user.type(screen.getByRole("textbox"), "Matrix");
    await user.click(await screen.findByRole("button", { name: /Matrix/ }));
    await user.click(screen.getByRole("button", { name: "Ustaw film" }));
    expect(await screen.findByText("Matrix (1999)")).toBeInTheDocument();
    expect(screen.getByText(/Ustawiono film/)).toBeInTheDocument();
    expect(actions.setDetectiveFilm).toHaveBeenCalledWith("2026-12-01", "t-matrix");
  });
});
