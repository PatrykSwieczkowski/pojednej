import { MODES } from "@/lib/modes";
import type { Mode, TitleMode } from "@/lib/search";
import Image from "next/image";
import type { ReactNode } from "react";
import { useLocale } from "@/lib/i18n";

export type SceneName = "cinema" | "room" | "music" | "desk";

export const SCENES: Record<SceneName, { label: string; back: string; front?: string }> = {
  cinema: { label: "Sala kinowa", back: "/cinema/hall.png", front: "/cinema/hall-front.png" },
  room: { label: "Pokój gracza przy starym komputerze", back: "/cinema/room.png", front: "/cinema/room-front.png" },
  music: { label: "Pokój z gramofonem", back: "/cinema/music.png" },
  desk: { label: "Biurko scenarzysty z maszyną do pisania", back: "/cinema/desk.png" },
};

export function sceneOf(mode: Mode): SceneName {
  if (mode === "plot") return "desk";
  const scenes: Record<TitleMode, SceneName> = { movies: "cinema", games: "room", music: "music" };
  return scenes[MODES[mode].group];
}

export function CinemaHall({
  scene = "cinema",
  lights,
  screen,
  strip,
  ticket,
  note,
  hints,
  overlay,
}: {
  scene?: SceneName;
  note?: string;
  hints?: ReactNode;
  overlay?: ReactNode;
  lights: "dim" | "up";
  screen: ReactNode;
  strip: ReactNode;
  ticket: ReactNode;
}) {
  const locale = useLocale();
  const art = SCENES[scene];
  const label =
    locale === "en"
      ? (
          {
            cinema: "Movie theater",
            room: "Gamer's room with an old computer",
            music: "Room with a record player",
            desk: "Screenwriter's desk with a typewriter",
          } as const
        )[scene]
      : art.label;
  return (
    <section className="cinema" data-scene={scene} data-lights={lights} aria-label={label}>
      <div className="cinema-view">
        <div className="cinema-scene">
          <Image
            className="cinema-layer"
            src={art.back}
            alt=""
            aria-hidden="true"
            fill
            unoptimized
            preload
            draggable={false}
          />
          <div className="cinema-screen">{screen}</div>
          {art.front && (
            <Image
              className="cinema-layer"
              src={art.front}
              alt=""
              aria-hidden="true"
              fill
              unoptimized
              preload
              draggable={false}
            />
          )}
          <div className="cinema-lights" aria-hidden="true" />
          <div className="cinema-strip">{strip}</div>
        </div>
        {(note || hints) && (
          <div className="cinema-notes">
            {note && <p className="cinema-note">{note}</p>}
            {hints}
          </div>
        )}
      </div>
      {ticket && <div className="cinema-ticket">{ticket}</div>}
      {overlay}
    </section>
  );
}
