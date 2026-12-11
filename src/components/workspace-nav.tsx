"use client"

import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import { CalendarDays, CalendarRange, ListTodo } from "lucide-react"

const views = [
  { label: "Daily", href: "/dashboard", icon: ListTodo },
  { label: "Monthly", href: "/dashboard/goals", icon: CalendarDays },
  { label: "Yearly", href: "/dashboard/goals/yearly", icon: CalendarRange },
]

function TabLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus()
  return <span data-pending={pending || undefined} aria-busy={pending}>{label}</span>
}

export function WorkspaceNav() {
  const path = usePathname()
  return <nav className="workspace-tabs" aria-label="Workspace views">
    {views.map(({ label, href, icon: Icon }) => {
      const active = path === href || (label === "Daily" && path === "/dashboard/tasks")
      return <Link key={href} href={href} aria-current={active ? "page" : undefined}>
        <Icon size={17} aria-hidden="true" /><TabLabel label={label} />
      </Link>
    })}
  </nav>
}
