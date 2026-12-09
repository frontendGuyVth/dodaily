import { SiteHeader } from "@/components/site-header"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="auth-wrap">
        <section className="paper auth-card" aria-labelledby="auth-title">{children}</section>
      </main>
    </>
  )
}
