import Image from "next/image";
import type { ReactNode } from "react";

export type SceneName = "cinema" | "room" | "music";

export const SCENES: Record<SceneName, { label: string; back: string; front?: string }> = {
  cinema: { label: "Sala kinowa", back: "/cinema/hall.png", front: "/cinema/hall-front.png" },
  room: { label: "Pokój gracza przy starym komputerze", back: "/cinema/room.png", front: "/cinema/room-front.png" },
  music: { label: "Pokój z gramofonem", back: "/cinema/music.png" },
};

export function CinemaHall({
  scene = "cinema",
  lights,
  screen,
  strip,
  ticket,
  note,
  hint,
}: {
  scene?: SceneName;
  note?: string;
  hint?: string | null;
  lights: "dim" | "up";
  screen: ReactNode;
  strip: ReactNode;
  ticket: ReactNode;
}) {
  const art = SCENES[scene];
  return (
    <section className="cinema" data-scene={scene} data-lights={lights} aria-label={art.label}>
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
        {(note || hint) && (
          <div className="cinema-notes">
            {note && <p className="cinema-note">{note}</p>}
            {hint && (
              <p className="cinema-note cinema-hint" role="status">
                {hint}
              </p>
            )}
          </div>
        )}
      </div>
      {ticket && <div className="cinema-ticket">{ticket}</div>}
    </section>
  );
}
