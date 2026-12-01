import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { warsawDate } from "@/lib/date";
import { makeBoard, type Board } from "./grid";
import { loadGridPool } from "./gridPool";

function connect() {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const secret = process.env.ADMIN_SECRET;
  if (!url || !secret) throw new Error("missing configuration");
  return { client: new ConvexHttpClient(url), secret };
}

export async function ensureBoard(date: string, create: boolean): Promise<Board | null> {
  const { client, secret } = connect();
  const existing = await client.query(api.grid.getBoard, { secret, date });
  if (existing) {
    if (date >= warsawDate() && existing.rows.some((row) => row.kind === "director")) {
      const hasProgress = await client.query(api.grid.hasProgress, { secret, date });
      if (!hasProgress) {
        const updated = await rerollBoard(date);
        if (updated) return updated;
      }
    }
    return { rows: existing.rows, cols: existing.cols };
  }
  if (!create) return null;
  const board = makeBoard(await loadGridPool(), date);
  if (!board) return null;
  const saved = await client.mutation(api.grid.saveBoard, { secret, date, ...board, replace: false });
  return { rows: saved.rows, cols: saved.cols };
}

export async function rerollBoard(date: string) {
  const { client, secret } = connect();
  const board = makeBoard(await loadGridPool(), `${date}:${Date.now()}`);
  if (!board) return null;
  const saved = await client.mutation(api.grid.saveBoard, { secret, date, ...board, replace: true });
  return { rows: saved.rows, cols: saved.cols };
}
