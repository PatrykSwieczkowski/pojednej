import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "pojednej-player-session";
const SESSION_AGE = 60 * 60 * 24 * 365;

function signature(id: string, secret: string) {
  return createHmac("sha256", secret).update(id).digest("base64url");
}

function validSession(value: string | undefined, secret: string) {
  if (!value) return null;
  const [id, supplied, extra] = value.split(".");
  if (extra !== undefined || !/^[0-9a-f-]{36}$/i.test(id ?? "") || !supplied) return null;
  const expected = Buffer.from(signature(id, secret));
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? id : null;
}

export async function playerSessionId() {
  const secret = process.env.ADMIN_SECRET?.trim();
  if (!secret) throw new Error("missing configuration");
  const store = await cookies();
  const current = validSession(store.get(COOKIE)?.value, secret);
  if (current) return current;
  const id = randomUUID();
  store.set(COOKIE, `${id}.${signature(id, secret)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_AGE,
  });
  return id;
}
