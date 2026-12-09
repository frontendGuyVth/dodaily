import { WorkspaceNav } from "@/components/workspace-nav"
import { SiteHeader } from "@/components/site-header"

export const metadata = { title: "Your dashboard · DoDaily" }

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader view="dashboard" />
      <main className="workspace"><WorkspaceNav />{children}</main>
    </>
  )
}
