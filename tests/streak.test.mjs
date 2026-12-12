import test from 'node:test'
import assert from 'node:assert/strict'
import { computeStreak, dayStart, isSuccessfulDay, istDay } from '../src/lib/streak.ts'

test('midnight IST changes the day at 18:30 UTC', () => {
  assert.equal(istDay(new Date('2026-12-31T18:29:59.999Z')), '2026-12-31')
  assert.equal(istDay(new Date('2026-12-31T18:30Z')), '2027-01-01')
  assert.equal(dayStart('2027-01-01').toISOString(), '2026-12-31T18:30:00.000Z')
})
test('success requires tasks and either half completed or all nonempty picks', () => {
  for (const [total, done, selected, selectedDone, expected] of [
    [0,0,0,0,false], [5,0,0,0,false], [5,2,0,0,false], [5,3,0,0,true],
    [6,3,2,1,true], [9,1,1,1,true], [9,2,3,2,false], [9,3,3,3,true],
  ]) assert.equal(isSuccessfulDay({ total, done, selected, selectedDone }), expected)
})
test('freezes preserve length, a third miss breaks it, and an open day never breaks it', () => {
  const days = ['2026-12-01','2026-12-02']
  assert.deepEqual(computeStreak(days,'2026-12-05'), {current:2,best:2,freezesLeft:0})
  assert.deepEqual(computeStreak(days,'2026-12-06'), {current:0,best:2,freezesLeft:0})
  assert.deepEqual(computeStreak([...days,'2026-12-06'],'2026-12-06'), {current:1,best:2,freezesLeft:0})
})
test('allowance resets at month boundary, including a new year', () => {
  assert.deepEqual(computeStreak(['2026-12-29','2027-01-02'],'2027-01-02'), {current:2,best:2,freezesLeft:1})
})
test('empty, duplicate, future and out-of-order days do not inflate streaks', () => {
  assert.deepEqual(computeStreak([], '2026-12-12'), {current:0,best:0,freezesLeft:2})
  assert.deepEqual(computeStreak(['2026-12-13','2026-12-11','2026-12-11','2026-12-10'],'2026-12-12'), {current:2,best:2,freezesLeft:2})
})
