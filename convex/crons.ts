import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("count finished games", { minutes: 1 }, internal.game.countPlays, {});

export default crons;
