import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const client = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies, headers) {
        for (const { name, value } of cookies) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options)
        for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value)
      },
    },
  })
  const { data: { user } } = await client.auth.getUser()
  const dashboard = request.nextUrl.pathname.startsWith("/dashboard")
  const target = dashboard && !user ? "/signin" : !dashboard && user ? "/dashboard" : null
  if (target) {
    const redirect = NextResponse.redirect(new URL(target, request.url))
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
    redirect.headers.set("Cache-Control", "private, no-store")
    return redirect
  }
  return response
}

export const config = { matcher: ["/", "/signin", "/signup", "/dashboard/:path*"] }
