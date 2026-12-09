import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { createClient } from "@/lib/supabase/server"

export async function requireProfile() {
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (!user?.email) redirect("/signin")
  const { email } = user
  const metadata: Record<string, unknown> = user.user_metadata
  const rawName = metadata.full_name ?? metadata.name
  return db.$transaction(async tx => {
    const profile = await tx.user.upsert({
      where: { supabaseUid: user.id },
      create: { supabaseUid: user.id, email, name: typeof rawName === "string" ? rawName : null },
      update: { email },
    })
    const streak = await tx.streak.upsert({ where: { userId: profile.id }, create: { userId: profile.id }, update: {} })
    return { ...profile, streak }
  })
}
