import { mergeStock, type StockMatch } from "./stock";

type Source = PromiseSettledResult<StockMatch | null>;

export function combineGameSources({ igdb, steam, rawg }: { igdb: Source; steam: Source; rawg: Source }) {
  const value = (source: Source) => (source.status === "fulfilled" ? source.value : null);
  const errors = [igdb, steam, rawg].flatMap((source) => (source.status === "rejected" ? [source.reason] : []));
  const fromIgdb = value(igdb);
  const fromSteam = value(steam);
  const fromRawg = value(rawg);
  if (!fromIgdb && !fromSteam && !fromRawg && errors.length) throw errors[0];
  const details = mergeStock(fromIgdb, mergeStock(fromSteam, fromRawg));
  const cleanFirst = mergeStock(fromSteam, mergeStock(fromRawg, fromIgdb));
  return details && cleanFirst ? { ...details, stills: cleanFirst.stills } : details;
}
