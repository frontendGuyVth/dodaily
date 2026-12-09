import { AuthForm } from "@/components/auth-form"

export const metadata = { title: "Sign in · DoDaily" }
export default async function SignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  return <AuthForm callbackError={(await searchParams).error === "callback"} />
}
