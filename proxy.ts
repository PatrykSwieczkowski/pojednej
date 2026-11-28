import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/admin/session";

const MODES = new Set(["movies", "games"]);

function invalidArchivePath(pathname: string) {
  const [, , mode, number, ...rest] = pathname.split("/");
  if (!MODES.has(mode) || rest.length > 0) return true;
  return number !== undefined && number !== "" && !/^[1-9]\d{0,5}$/.test(number);
}

function invalidAdminModePath(pathname: string) {
  const [, , section, mode] = pathname.split("/");
  return (section === "puzzles" || section === "titles") && mode !== undefined && !MODES.has(mode);
}

function notFound(request: NextRequest) {
  return NextResponse.rewrite(new URL("/_not-found-page", request.url), { status: 404 });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/archive")) {
    return invalidArchivePath(pathname) ? notFound(request) : NextResponse.next();
  }
  if (pathname === "/admin/login") return NextResponse.next();
  const valid = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, process.env.ADMIN_SECRET);
  if (valid) return invalidAdminModePath(pathname) ? notFound(request) : NextResponse.next();
  const login = new URL("/admin/login", request.url);
  if (pathname !== "/admin") login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/archive/:path*"],
};
