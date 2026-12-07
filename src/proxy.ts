import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

import { clerkConfigured } from "@/lib/env";
import { playbookRedirectPath } from "@/lib/playbook-redirects";

/**
 * Everything not listed here requires a signed-in user.
 *
 * `/api/search` stays public so the landing page's ticker autocomplete works for
 * visitors; it only resolves symbol names and exposes no market data.
 */
const isPublicRoute = createRouteMatcher([
  "/",
  "/blog(.*)",
  "/playbook(.*)",
  "/about",
  "/company",
  "/privacy",
  "/terms",
  "/tools/options-calculator",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/following(.*)",
  "/api/cron/following-sync",
  "/api/following/nav",
  "/api/search",
  "/api/quote",
  "/lab(.*)",
  "/perspective/(.*)",
  "/robots.txt",
  "/sitemap.xml",
]);

/** Auth screens and the unlisted lab stay reachable, but they are not for a search index. */
const isNoindexPublic = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)", "/lab(.*)"]);

const NOINDEX = "noindex, nofollow";

const AUTH_NOT_CONFIGURED_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Service unavailable | Plutox</title>
</head>
<body>
<main>
<h1>Service unavailable</h1>
<p>Auth is not configured.</p>
</main>
</body>
</html>
`;

function withNoindex(response: NextResponse) {
  response.headers.set("X-Robots-Tag", NOINDEX);
  return response;
}

/**
 * The research view used to live at `/?ticker=`. Keep those links working
 * here so the landing page itself can be statically prerendered.
 */
function redirectLegacyPlaybook(request: NextRequest): NextResponse | null {
  const destination = playbookRedirectPath(request.nextUrl.pathname);
  if (!destination) return null;
  const url = request.nextUrl.clone();
  url.pathname = destination;
  return NextResponse.redirect(url, 308);
}

function redirectLegacyTicker(request: NextRequest): NextResponse | null {
  const ticker = request.nextUrl.searchParams.get("ticker");
  if (request.nextUrl.pathname !== "/" || !ticker) return null;

  const url = request.nextUrl.clone();
  url.pathname = "/dashboard";
  url.search = "";
  url.searchParams.set("ticker", ticker);
  return withNoindex(NextResponse.redirect(url));
}

/**
 * Same route split as the Clerk handler, without calling Clerk.
 * Public pages pass through. Protected routes fail closed.
 */
function proxyWithoutClerk(request: NextRequest): NextResponse {
  const redirected = redirectLegacyTicker(request) ?? redirectLegacyPlaybook(request);
  if (redirected) return redirected;

  if (isPublicRoute(request)) {
    if (isNoindexPublic(request)) return withNoindex(NextResponse.next());
    return NextResponse.next();
  }

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return withNoindex(
      NextResponse.json({ error: "auth not configured" }, { status: 503 })
    );
  }

  return withNoindex(
    new NextResponse(AUTH_NOT_CONFIGURED_PAGE, {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8" },
    })
  );
}

const clerkProxy = clerkMiddleware(async (auth, request) => {
  const redirected = redirectLegacyTicker(request) ?? redirectLegacyPlaybook(request);
  if (redirected) return redirected;

  if (isPublicRoute(request)) {
    if (isNoindexPublic(request)) {
      return withNoindex(NextResponse.next());
    }
    return;
  }

  // Data endpoints answer with JSON so callers don't have to parse a sign-in page.
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const { userId } = await auth();
    if (!userId) {
      return withNoindex(NextResponse.json({ error: "Unauthorized" }, { status: 401 }));
    }
    return withNoindex(NextResponse.next());
  }

  await auth.protect();
  return withNoindex(NextResponse.next());
});

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!clerkConfigured()) {
    return proxyWithoutClerk(request);
  }
  return clerkProxy(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|wasm|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
