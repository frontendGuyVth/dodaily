const dayMs = 86_400_000
const ist = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })

export function istDay(date: Date) {
  return ist.format(date)
}

export function dayStart(day: string) {
  return new Date(day + "T00:00:00+05:30")
}

export type DayScore = { total: number; done: number; selected: number; selectedDone: number }

export function isSuccessfulDay({ total, done, selected, selectedDone }: DayScore) {
  return total > 0 && (done * 2 >= total || (selected > 0 && selectedDone === selected))
}

// Only completed IST days can consume a freeze. Frozen days preserve the length.
export function computeStreak(successfulDays: string[], today: string) {
  const successes = new Set(successfulDays.filter(day => day <= today))
  const days = [...successes].sort()
  if (!successes.has(today)) days.push(today)
  let current = 0
  let best = 0
  let freezesLeft = 2
  let month = ""
  let previous = Date.parse(days[0])

  function enterMonth(day: string) {
    if (month === day.slice(0, 7)) return
    month = day.slice(0, 7)
    freezesLeft = 2
  }

  for (const day of days) {
    const time = Date.parse(day)
    // Once a run breaks, skip directly to the next recorded day.
    for (let missed = previous + dayMs; current > 0 && missed < time; missed += dayMs) {
      enterMonth(new Date(missed).toISOString().slice(0, 10))
      if (freezesLeft > 0) freezesLeft--
      else current = 0
    }
    enterMonth(day)
    if (successes.has(day)) {
      current++
      best = Math.max(best, current)
    }
    previous = time
  }
  return { current, best, freezesLeft }
}
