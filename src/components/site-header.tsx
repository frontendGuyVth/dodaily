import { Check, LogOut } from "lucide-react"
import Link from "next/link"
import { signOut } from "@/actions/auth"
import { ThemeControl } from "@/components/theme-control"

export function SiteHeader({ view = "auth" }: { view?: "auth" | "home" | "dashboard" }) {
  return (
    <header className="mast">
      <Link className="wordmark" href={view === "dashboard" ? "/dashboard" : "/"}>
        <span className="brand-icon"><Check size={18} strokeWidth={3} aria-hidden="true" /></span>
        DoDaily
      </Link>
      <div className="mast-actions">
        <ThemeControl />
        {view === "home" && <Link className="quiet" href="/signin">Sign in</Link>}
        {view === "dashboard" && (
          <form action={signOut}>
            <button className="quiet"><LogOut size={16} aria-hidden="true" />Sign out</button>
          </form>
        )}
      </div>
    </header>
  )
}
