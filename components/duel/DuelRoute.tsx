import { DuelPage } from "@/components/AppShell";
import { loadDuelPool } from "@/lib/duelPool";

export async function DuelRoute() {
  const pool = await loadDuelPool();
  return <DuelPage pool={pool} />;
}
