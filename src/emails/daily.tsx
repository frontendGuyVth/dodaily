import { render, toPlainText } from "@react-email/render"

export async function dailyMessage(type: "MIDDAY" | "EOD", total: number, done: number, streak: number, site: URL) {
  const midday = type === "MIDDAY"
  const subject = midday ? "Your midday DoDaily check-in" : "You earned a DoDaily streak day"
  const dashboard = new URL("/dashboard", site).href
  const html = await render(<html lang="en"><body style={{ fontFamily: "Arial, sans-serif", color: "#272235" }}>
    <main style={{ maxWidth: 480, margin: "32px auto", padding: 20 }}>
      <p>DoDaily</p><h1>{midday ? "Time for a quick check-in" : "You earned today’s streak day"}</h1>
      <p>You’ve completed {done} of {total} tasks due today.</p>
      <p>{midday ? "Choose your next task when you’re ready." : `Your current streak is ${streak} ${streak === 1 ? "day" : "days"}.`}</p>
      <p><a href={dashboard}>Open your workspace</a></p>
      <p><a href={dashboard + "#email-preferences"}>Manage daily emails</a></p>
    </main>
  </body></html>)
  return { subject, html, text: toPlainText(html) }
}
