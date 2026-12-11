import { cache } from "react"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { createClient } from "@/lib/supabase/server"

export const verifiedUser = cache(async () => {
  const { data: { user } } = await (await createClient()).auth.getUser()
  if (!user?.email) redirect("/signin")
  return { id: user.id, email: user.email, metadata: user.user_metadata }
})

export const requireProfile = cache(async () => {
  const user = await verifiedUser()
  const { email } = user
  const current = await db.user.findUnique({ where: { supabaseUid: user.id }, include: { streak: true } })
  if (current?.streak && current.email === email) return current
  const metadata: Record<string, unknown> = user.metadata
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
})

export async function requireProfileId() {
  const user = await verifiedUser()
  const profile = await db.user.findUnique({ where: { supabaseUid: user.id }, select: { id: true, email: true } })
  if (profile?.email === user.email) return profile.id
  return (await requireProfile()).id
}
