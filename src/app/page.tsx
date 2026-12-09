import { ArrowRight, CalendarDays, Check, Circle } from "lucide-react"
import Link from "next/link"
import { SiteHeader } from "@/components/site-header"

const sample = ["Plan the week", "Finish the project brief", "Review tomorrow’s priorities"]

export default function Home() {
  return (
    <>
      <SiteHeader view="home" />
      <main className="landing">
        <div className="landing-copy">
          <h1>Make time for<br className="hero-break" /> <em>what matters.</em></h1>
          <p className="intro">Bring your daily priorities, goals, and streaks into one workspace, on India Standard Time.</p>
          <Link className="action" href="/signup">
            Get started <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <aside className="preview" aria-label="Example of a daily plan">
          <div className="planner">
            <div className="planner-meta"><CalendarDays size={16} aria-hidden="true" /> Sample day</div>
            <h2>Today’s priorities</h2>
            <ul>
              {sample.map((item, index) => (
                <li key={item} className={index === 0 ? "sample-done" : undefined}>
                  <span className="sample-status">
                    {index === 0 ? <Check size={16} aria-label="Completed" /> : <Circle size={16} aria-label="Pending" />}
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="preview-progress">
              <div><span>Daily progress</span><strong>1 of 3 complete</strong></div>
              <progress value={1} max={3} aria-label="Daily progress" />
            </div>
          </div>
        </aside>
      </main>
    </>
  )
}
