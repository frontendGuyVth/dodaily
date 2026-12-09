"use client"

import { CircleAlert, CircleCheck, Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { createClient } from "@/lib/supabase/client"

type Notice = { kind: "error" | "success"; text: string }

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.6c3.9-3.6 6.1-8.8 6.1-14.9Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.5-11.4-8.3H5.8v5.2A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4v-5.2H5.8a20 20 0 0 0 0 17.8l6.8-5.2Z" />
      <path fill="#EA4335" d="M24 12c3 0 5.6 1 7.7 3l5.8-5.7A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.2A12 12 0 0 1 24 12Z" />
    </svg>
  )
}

export function AuthForm({ signup = false, callbackError = false }) {
  const router = useRouter()
  const [pending, setPending] = useState<"google" | "email" | null>(null)
  const [visible, setVisible] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(callbackError
    ? { kind: "error", text: "Sign-in could not be completed. Please try again." }
    : null)

  async function authenticate(method: "google" | "email", fields?: FormData) {
    setPending(method)
    setNotice(null)
    try {
      const { auth } = createClient()
      const redirectTo = new URL("/auth/callback", window.location.origin).href

      if (method === "google") {
        const { error } = await auth.signInWithOAuth({ provider: "google", options: { redirectTo } })
        if (error) throw error
        return
      }

      const email = String(fields?.get("email")).trim()
      const password = String(fields?.get("password"))
      const result = signup
        ? await auth.signUp({ email, password, options: {
          emailRedirectTo: redirectTo, data: { name: String(fields?.get("name")).trim() },
        } })
        : await auth.signInWithPassword({ email, password })
      if (result.error) throw result.error
      if (result.data.session) {
        router.replace("/dashboard")
        return
      }
      setNotice({ kind: "success", text: "Check your inbox to confirm your email and finish signing up." })
    } catch (error) {
      setNotice({ kind: "error", text: error instanceof Error ? error.message : "Could not connect. Please try again." })
    }
    setPending(null)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const fields = new FormData(event.currentTarget)
    if (signup && !String(fields.get("name")).trim()) {
      setNotice({ kind: "error", text: "Enter your full name to continue." })
      event.currentTarget.querySelector("input")?.focus()
      return
    }
    void authenticate("email", fields)
  }

  return (
    <>
      <h1 id="auth-title">{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="intro">{signup ? "Set up your DoDaily workspace." : "Sign in to your DoDaily workspace."}</p>
      {notice && (
        <div className={`notice ${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
          {notice.kind === "error" ? <CircleAlert size={18} aria-hidden="true" /> : <CircleCheck size={18} aria-hidden="true" />}
          {notice.text}
        </div>
      )}
      <button type="button" disabled={pending !== null} className="provider" onClick={() => authenticate("google")}>
        <GoogleMark /> {pending === "google" ? "Opening Google…" : "Continue with Google"}
      </button>
      <button type="button" disabled className="provider provider-unavailable" aria-label="Continue with Microsoft, unavailable">
        <span className="microsoft-mark" aria-hidden="true"><i /><i /><i /><i /></span>
        Continue with Microsoft <span className="provider-status" aria-hidden="true">Unavailable</span>
      </button>
      <div className="divider">or use email</div>
      <form onSubmit={submit} className="fields" aria-busy={pending === "email"}>
        {signup && <label>Full name<input name="name" autoComplete="name" required maxLength={120} /></label>}
        <label>Email address<input type="email" name="email" autoComplete="email" required /></label>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="password-field">
            <input id="password" type={visible ? "text" : "password"} name="password"
              autoComplete={signup ? "new-password" : "current-password"} minLength={signup ? 6 : undefined}
              aria-describedby={signup ? "password-hint" : undefined} required />
            <button type="button" className="password-toggle" aria-label={visible ? "Hide password" : "Show password"}
              aria-controls="password" onClick={() => setVisible(value => !value)}>
              {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
            </button>
          </div>
          {signup && <p id="password-hint" className="hint">At least 6 characters</p>}
        </div>
        <button disabled={pending !== null} className="action">
          {pending === "email" ? (signup ? "Creating account…" : "Signing in…") : signup ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="switch">
        {signup ? "Already have an account?" : "New to DoDaily?"}{" "}
        <Link href={signup ? "/signin" : "/signup"}>{signup ? "Sign in" : "Create an account"}</Link>
      </p>
    </>
  )
}
