import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { isAllowedEmail } from "@/lib/access";

/** Everybody can open the start page, the sign-in and a shared debate (its page checks the secret in the link). */
const isOpen = (pathname: string) =>
  pathname === "/" || pathname === "/sign-in" || /^\/shared\/[\w-]+$/.test(pathname);

/** Closes every other page and API by default. Pages and APIs check the user again near the data. */
const guard = auth((request) => {
  const { pathname } = request.nextUrl;
  const person = request.auth?.user;
  const isSignedIn = !!person?.id;
  if (isOpen(pathname) || (isSignedIn && isAllowedEmail(person.email))) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return isSignedIn
      ? NextResponse.json({ error: "forbidden" }, { status: 403 })
      : NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.redirect(new URL(isSignedIn ? "/" : "/sign-in", request.nextUrl));
}) as unknown as (request: NextRequest, event: NextFetchEvent) => Promise<Response>;

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  const response = await guard(request, event);
  // Auth.js renews the session cookie on every response. A prefetch that ends after a sign-out
  // would then sign the person in again, so only a real page load may renew it.
  const isPageLoad = request.method === "GET" && request.headers.get("sec-fetch-dest") === "document";
  if (!isPageLoad) response.headers.delete("set-cookie");
  return response;
}

export const config = {
  matcher: ["/((?!api/auth/|_next/static/|_next/image/|favicon\\.ico$).*)"],
};
