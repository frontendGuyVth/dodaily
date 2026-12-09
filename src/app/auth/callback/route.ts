import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code")
  const result = code && await (await createClient()).auth.exchangeCodeForSession(code)
  const path = result && !result.error ? "/dashboard" : "/signin?error=callback"
  return new NextResponse(null, { status: 303, headers: { Location: path, "Cache-Control": "private, no-store" } })
}
