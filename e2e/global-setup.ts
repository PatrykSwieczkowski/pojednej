import { execSync } from "node:child_process";

const SAFE_DEPLOYMENT = /^(anonymous|local|dev):/;

export function seedDecision(env: Record<string, string | undefined>) {
  if (env.E2E_BASE_URL) return { seed: false, reason: "E2E_BASE_URL wskazuje zdalną stronę, seed pominięty." };
  if (env.CONVEX_DEPLOY_KEY) {
    throw new Error("Testy end-to-end nie uruchamiają seeda z CONVEX_DEPLOY_KEY. Usuń klucz albo ustaw E2E_BASE_URL.");
  }
  const deployment = env.CONVEX_DEPLOYMENT ?? "";
  if (!SAFE_DEPLOYMENT.test(deployment)) {
    throw new Error(
      `CONVEX_DEPLOYMENT="${deployment}" nie jest lokalnym ani deweloperskim wdrożeniem. Seed działa tylko na anonymous:, local: i dev:.`,
    );
  }
  return { seed: true, reason: "" };
}

export default function globalSetup() {
  const decision = seedDecision(process.env);
  if (!decision.seed) {
    console.log(decision.reason);
    return;
  }
  try {
    execSync("npx convex run seed:run", { env: process.env, encoding: "utf8", stdio: "pipe" });
  } catch (error) {
    const output = error as { stderr?: string; stdout?: string };
    throw new Error(
      `Seed bazy nie powiódł się. Sprawdź, czy działa npx convex dev.\n${output.stderr || output.stdout || String(error)}`,
    );
  }
}
