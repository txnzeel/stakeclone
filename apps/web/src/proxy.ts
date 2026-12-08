import { NextResponse, type NextRequest } from "next/server";

// When the API is reachable from the internet (Render's free plan has no private services), it only
// accepts requests carrying this shared key. The key is added here, on the server, to requests that
// next.config rewrites to the API, so it never reaches the browser. Any client-sent copy is replaced.
const PROXY_KEY_HEADER = "x-verdant-proxy-key";

export function proxy(request: NextRequest) {
  const key = process.env.PROXY_SECRET;
  if (!key) return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.set(PROXY_KEY_HEADER, key);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: "/v1/:path*",
};
