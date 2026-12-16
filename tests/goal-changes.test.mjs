import test from 'node:test'
import assert from 'node:assert/strict'
import { applyGoalChange, changeChecklist, goalPeriod } from '../src/lib/goal-changes.ts'

const goal = { id: 'a', version: 'v1', title: 'Portfolio', period: '2026-12',
  milestones: ['Draft', 'Review', 'Review', 'Publish'], checked: [0, 2] }

test('removing an unchecked milestone keeps the second duplicate checked', () => {
  const next = changeChecklist(goal, { kind: 'remove', index: 1 })
  assert.deepEqual(next, { milestones: ['Draft', 'Review', 'Publish'], checked: [0, 1] })
  assert.deepEqual(goal.checked, [0, 2])
})
test('deleting checked and final milestones updates the numerator and denominator', () => {
  assert.deepEqual(changeChecklist(goal, { kind: 'remove', index: 0 }).checked, [1])
  assert.deepEqual(changeChecklist({ milestones: ['A'], checked: [0] }, { kind: 'remove', index: 0 }),
    { milestones: [], checked: [] })
})
test('renaming a completed milestone keeps its checkmark and validates the index', () => {
  const renamed = changeChecklist(goal, { kind: 'rename', index: 2, text: 'Approve' })
  assert.equal(renamed.milestones[2], 'Approve')
  assert.deepEqual(renamed.checked, goal.checked)
  assert.throws(() => changeChecklist(goal, { kind: 'remove', index: 4 }))
})
test('optimistic edits preserve the checklist and deletes remove only the selected goal', () => {
  const other = { ...goal, id: 'b' }
  const board = [goal, other]
  const edit = { kind: 'edit', title: 'New portfolio', period: '2027-03' }
  assert.deepEqual(applyGoalChange(board, { kind: 'modify', goal, change: edit }),
    [{ ...goal, title: edit.title, period: edit.period }, other])
  assert.deepEqual(applyGoalChange(board, { kind: 'modify', goal, change: { kind: 'delete' } }), [other])
})
test('an optimistic removal cannot be replayed over a newer server version', () => {
  const refreshed = [{ ...goal, version: 'v2' }]
  assert.deepEqual(applyGoalChange(refreshed, { kind: 'modify', goal, change: { kind: 'remove', index: 1 } }), refreshed)
})
test('periods have the correct IST boundaries for both goal types', () => {
  assert.equal(goalPeriod('YEARLY', '2027').startDate.toISOString(), '2026-12-31T18:30:00.000Z')
  assert.equal(goalPeriod('MONTHLY', '2028-02').endDate.toISOString(), '2028-02-29T18:29:59.999Z')
  assert.equal(goalPeriod('YEARLY', '2026-12'), null)
  assert.equal(goalPeriod('MONTHLY', '2026-13'), null)
})
