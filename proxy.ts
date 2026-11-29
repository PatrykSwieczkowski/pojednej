import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/admin/session";
import { isMode, isPuzzleNumber, isReleased } from "./lib/modes";

const METADATA_IMAGES = new Set(["opengraph-image", "twitter-image"]);

function invalidArchivePath(pathname: string) {
  const [, , mode, segment, ...rest] = pathname.split("/");
  if (!isMode(mode) || rest.length > 0) return true;
  if (segment === undefined || segment === "" || METADATA_IMAGES.has(segment)) return false;
  return !isPuzzleNumber(segment);
}

function invalidAdminModePath(pathname: string) {
  const [, , section, mode] = pathname.split("/");
  return (section === "puzzles" || section === "titles") && mode !== undefined && !isMode(mode);
}

function notFound(request: NextRequest) {
  return NextResponse.rewrite(new URL("/_not-found-page", request.url), { status: 404 });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const [, first, second] = pathname.split("/");
  const mode = first === "archive" ? second : first;
  if (first !== "admin" && isMode(mode) && !isReleased(mode)) return NextResponse.redirect(new URL("/", request.url));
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
  matcher: ["/admin", "/admin/:path*", "/archive/:path*", "/music"],
};
