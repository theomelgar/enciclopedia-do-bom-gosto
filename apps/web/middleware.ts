import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseCookieOptions } from "@/lib/supabase-cookie-options";

const PUBLIC_PATHS = new Set(["/login", "/callback", "/update-password", "/icon", "/icon-192", "/apple-icon"]);

function redirectWithSessionCookies(
  request: NextRequest,
  pathname: string,
  sessionResponse: NextResponse,
  searchParams?: Record<string, string>,
) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  if (searchParams) {
    Object.entries(searchParams).forEach(([key, value]) => url.searchParams.set(key, value));
  }

  const redirect = NextResponse.redirect(url);
  // Se o getClaims renovou a sessão, os cookies novos precisam ir também
  // no redirect; sem isso o navegador fica com o refresh token antigo.
  sessionResponse.cookies.getAll().forEach((cookie) => {
    redirect.cookies.set(cookie);
  });
  ["cache-control", "expires", "pragma"].forEach((header) => {
    const value = sessionResponse.headers.get(header);
    if (value) redirect.headers.set(header, value);
  });
  return redirect;
}

export async function middleware(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Sem env não derruba o site inteiro: o guard do cliente e a API com
  // Bearer continuam protegendo os dados. Em produção as envs existem.
  if (!supabaseUrl || !supabaseAnonKey) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookieOptions: supabaseCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
      },
    },
  });

  // Não colocar código entre createServerClient e getClaims: é esta chamada
  // que valida/renova a sessão e dispara a escrita dos cookies acima.
  const { data } = await supabase.auth.getClaims();
  const isAuthenticated = Boolean(data?.claims);
  const { pathname, search } = request.nextUrl;

  if (pathname === "/") {
    return redirectWithSessionCookies(request, isAuthenticated ? "/home" : "/login", response);
  }

  if (!isAuthenticated && !PUBLIC_PATHS.has(pathname)) {
    return redirectWithSessionCookies(request, "/login", response, {
      next: `${pathname}${search}`,
    });
  }

  if (isAuthenticated && pathname === "/login") {
    return redirectWithSessionCookies(request, "/home", response);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|v1/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|json)$).*)",
  ],
};
