"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import type { ReactNode } from "react";

const url = process.env.NEXT_PUBLIC_CONVEX_URL;
const client = url ? new ConvexReactClient(url) : null;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (!client) {
    return (
      <p className="p-6 text-text">
        Brak adresu backendu. Ustaw NEXT_PUBLIC_CONVEX_URL w pliku .env.local i uruchom npx convex dev.
      </p>
    );
  }
  return <ConvexProvider client={client}>{children}</ConvexProvider>;
}
