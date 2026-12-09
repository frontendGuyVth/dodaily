"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export async function signOut() {
  const { error } = await (await createClient()).auth.signOut({ scope: "local" })
  if (error) throw new Error("Could not sign out. Please try again.")
  redirect("/signin")
}
