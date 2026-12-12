import { measureWorkspace } from "@/lib/workspace-timing"
import { Prisma } from "@prisma/client"
import { cache } from "react"
import { redirect } from "next/navigation"
import { db } from "@/lib/db"
import { createClient } from "@/lib/supabase/server"

export const verifiedUser = cache(async () => {
  const { data: { user } } = await measureWorkspace("auth", async () => (await createClient()).auth.getUser())
  if (!user?.email) redirect("/signin")
  return { id: user.id, email: user.email, metadata: user.user_metadata }
})

export const requireProfile = cache(async () => {
  const user = await verifiedUser()
  const { email } = user
  const current = await measureWorkspace("db.profile-streak", () => db.user.findUnique({ where: { supabaseUid: user.id }, include: { streak: true } }))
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
  const profile = await measureWorkspace("db.profile-id", () => db.user.findUnique({ where: { supabaseUid: user.id }, select: { id: true, email: true } }))
  if (profile?.email === user.email) return profile.id
  return (await requireProfile()).id
}

// Read a view and its owner together. Only new or out-of-sync accounts need the setup path.
export async function readWorkspaceView<T extends { email: string; streak?: unknown }>(
  operation: string, read: (uid: string) => Promise<T | null>,
) {
  const user = await verifiedUser()
  const load = () => measureWorkspace(operation, () => read(user.id))
  let view: T | null
  try {
    view = await load()
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !["P1001", "P1017"].includes(error.code)) throw error
    view = await load()
  }
  if (view && view.email === user.email && view.streak !== null) return view
  await requireProfile()
  const initialized = await load()
  if (!initialized) throw new Error("Could not load the workspace.")
  return initialized
}
