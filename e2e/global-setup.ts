import { execSync } from "node:child_process";

export default function globalSetup() {
  execSync("npx convex run seed:run", { stdio: "ignore", env: process.env });
}
