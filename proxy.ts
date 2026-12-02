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

function requestHeaders(request: NextRequest, locale: "pl" | "en") {
  const headers = new Headers(request.headers);
  headers.set("x-locale", locale);
  return headers;
}

function finish(response: NextResponse, locale: "pl" | "en") {
  response.cookies.set("locale", locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return response;
}

export async function proxy(request: NextRequest) {
  const incomingPath = request.nextUrl.pathname;
  const explicitLocale =
    incomingPath === "/en" || incomingPath.startsWith("/en/")
      ? "en"
      : incomingPath === "/pl" || incomingPath.startsWith("/pl/")
        ? "pl"
        : undefined;
  const locale = explicitLocale ?? (request.cookies.get("locale")?.value === "en" ? "en" : "pl");
  const pathname = explicitLocale ? incomingPath.slice(explicitLocale.length + 1) || "/" : incomingPath;
  if (locale === "en" && !explicitLocale && request.method === "GET") {
    const localized = new URL(request.url);
    localized.pathname = `/en${pathname === "/" ? "" : pathname}`;
    return finish(NextResponse.redirect(localized), locale);
  }
  const [, first, second] = pathname.split("/");
  const mode = first === "archive" ? second : first;
  const headers = requestHeaders(request, locale);
  if (first !== "admin" && isMode(mode) && !isReleased(mode))
    return finish(NextResponse.redirect(new URL(locale === "en" ? "/en" : "/", request.url)), locale);
  if (pathname.startsWith("/archive")) {
    const response = invalidArchivePath(pathname)
      ? NextResponse.rewrite(new URL("/_not-found-page", request.url), { request: { headers }, status: 404 })
      : explicitLocale
        ? NextResponse.rewrite(new URL(pathname + request.nextUrl.search, request.url), { request: { headers } })
        : NextResponse.next({ request: { headers } });
    return finish(response, locale);
  }
  if (pathname === "/admin/login") {
    const response = explicitLocale
      ? NextResponse.rewrite(new URL(pathname + request.nextUrl.search, request.url), { request: { headers } })
      : NextResponse.next({ request: { headers } });
    return finish(response, locale);
  }
  if (first !== "admin") {
    const response = explicitLocale
      ? NextResponse.rewrite(new URL(pathname + request.nextUrl.search, request.url), { request: { headers } })
      : NextResponse.next({ request: { headers } });
    return finish(response, locale);
  }
  const valid = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value, process.env.ADMIN_SECRET);
  if (valid) {
    const response = invalidAdminModePath(pathname)
      ? NextResponse.rewrite(new URL("/_not-found-page", request.url), { request: { headers }, status: 404 })
      : explicitLocale
        ? NextResponse.rewrite(new URL(pathname + request.nextUrl.search, request.url), { request: { headers } })
        : NextResponse.next({ request: { headers } });
    return finish(response, locale);
  }
  const login = new URL("/admin/login", request.url);
  if (pathname !== "/admin") login.searchParams.set("next", pathname);
  return finish(NextResponse.redirect(login), locale);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
