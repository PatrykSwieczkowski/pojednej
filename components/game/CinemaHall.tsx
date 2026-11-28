import Image from "next/image";
import type { ReactNode } from "react";

export const HALL_IMAGE = "/cinema/hall.png";
export const HALL_FRONT_IMAGE = "/cinema/hall-front.png";

export function CinemaHall({
  lights,
  screen,
  strip,
  ticket,
}: {
  lights: "dim" | "up";
  screen: ReactNode;
  strip: ReactNode;
  ticket: ReactNode;
}) {
  return (
    <section className="cinema" data-lights={lights} aria-label="Sala kinowa">
      <div className="cinema-view">
        <div className="cinema-scene">
          <Image
            className="cinema-layer"
            src={HALL_IMAGE}
            alt=""
            aria-hidden="true"
            fill
            unoptimized
            preload
            draggable={false}
          />
          <div className="cinema-screen">{screen}</div>
          <Image
            className="cinema-layer"
            src={HALL_FRONT_IMAGE}
            alt=""
            aria-hidden="true"
            fill
            unoptimized
            preload
            draggable={false}
          />
          <div className="cinema-lights" aria-hidden="true" />
          <div className="cinema-strip">{strip}</div>
        </div>
      </div>
      <div className="cinema-ticket">{ticket}</div>
    </section>
  );
}
