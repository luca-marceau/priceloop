import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip locale handling for API routes
  if (pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  // Run next-intl middleware first (handles locale prefix, cookie)
  const intlResponse = intlMiddleware(request);

  // Layer Supabase auth on top
  return handleAuth(request, intlResponse);
}

async function handleAuth(request: NextRequest, response: NextResponse) {
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Detect locale prefix (fr / en-US). Preserve it across all redirects so
  // users stay on the same language they were browsing.
  const localeMatch = pathname.match(/^\/(fr|en-US)(?=\/|$)/);
  const localePrefix = localeMatch ? localeMatch[0] : "";
  const pathnameWithoutLocale = pathname.slice(localePrefix.length) || "/";

  const isAuthRoute = pathnameWithoutLocale.startsWith("/auth");
  const isPublicRoute =
    pathnameWithoutLocale === "/" ||
    pathnameWithoutLocale.startsWith("/landing");
  const isOnboardingRoute = pathnameWithoutLocale.startsWith("/onboarding");
  const isApiRoute = pathnameWithoutLocale.startsWith("/api");

  // Unauthenticated → login (locale-preserving)
  if (!user && !isAuthRoute && !isPublicRoute && !isApiRoute) {
    const url = request.nextUrl.clone();
    url.pathname = `${localePrefix}/auth/login`;
    return NextResponse.redirect(url);
  }

  // Authenticated on auth page → dashboard (locale-preserving)
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = `${localePrefix}/dashboard`;
    return NextResponse.redirect(url);
  }

  // Check onboarding
  if (
    user &&
    !isAuthRoute &&
    !isPublicRoute &&
    !isOnboardingRoute &&
    !isApiRoute
  ) {
    const { data: pharmacyUser } = await supabase
      .from("pharmacy_users")
      .select("pharmacy_id")
      .eq("user_id", user.id)
      .single();

    if (pharmacyUser) {
      const { data: pharmacy } = await supabase
        .from("pharmacies")
        .select("onboarding_completed")
        .eq("id", pharmacyUser.pharmacy_id)
        .single();

      if (pharmacy && !pharmacy.onboarding_completed) {
        const url = request.nextUrl.clone();
        url.pathname = `${localePrefix}/onboarding`;
        return NextResponse.redirect(url);
      }
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
