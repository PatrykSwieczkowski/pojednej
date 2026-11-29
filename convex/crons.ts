import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("count finished games", { minutes: 1 }, internal.game.countPlays, {});

crons.interval("remove old higher or lower runs", { hours: 6 }, internal.duel.cleanupRuns, {});

export default crons;
