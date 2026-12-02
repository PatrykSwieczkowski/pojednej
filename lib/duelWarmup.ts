"use client";

import { prepareDuelPools } from "@/app/movies/higher-lower/actions";

let pending: Promise<void> | null = null;

export function prepareDuelPoolsInBackground() {
  if (!pending) {
    pending = prepareDuelPools()
      .catch(() => undefined)
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}
