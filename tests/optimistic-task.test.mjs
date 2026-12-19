import test from 'node:test'
import assert from 'node:assert/strict'
import { applyTaskChange } from '../src/lib/optimistic-task.ts'

const original = { id: 'a', version: '1', title: 'Plan' }
const edit = { id: 'a', version: '1', row: { ...original, title: 'Plan Friday' } }
const saved = [{ ...edit.row, version: '2' }]

test('edits preview immediately and never resurrect a removed task', () => {
  assert.deepEqual(applyTaskChange([original], edit), [{ ...edit.row, saving: true }])
  assert.deepEqual(applyTaskChange([], edit), [])
})

test('newer server versions win over pending edits and deletes', () => {
  assert.equal(applyTaskChange(saved, edit), saved)
  assert.equal(applyTaskChange(saved, { ...edit, row: null }), saved)
  assert.deepEqual(applyTaskChange([original], { ...edit, row: null }), [])
})

test('a retried create keeps the acknowledged server row', () => {
  const create = { ...edit, version: null }
  assert.equal(applyTaskChange(saved, create), saved)
  assert.deepEqual(applyTaskChange([], create), [{ ...edit.row, saving: true }])
})
