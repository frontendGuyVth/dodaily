import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import pg from 'pg'
import { istDay, dayStart } from '../src/lib/streak.ts'

test('cron routes enforce eligibility, preferences and idempotent delivery', async t => {
  const url = new URL(process.env.EMAIL_TEST_DATABASE_URL)
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname))
  const pool = new pg.Pool({ connectionString: url.href })
  const ids = []
  t.after(async () => {
    try { await pool.query('DELETE FROM users WHERE id=ANY($1::text[])', [ids]) }
    finally { await pool.end() }
  })
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n, 0, 'Use an empty disposable database')
  const accepted = new Map()
  let loseAcknowledgment = true
  const provider = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const payload = JSON.parse(Buffer.concat(chunks))
    const key = req.headers['idempotency-key']
    assert.ok(key)
    if (accepted.has(key)) assert.deepEqual(payload, accepted.get(key))
    accepted.set(key, payload)
    const failed = loseAcknowledgment
    loseAcknowledgment = false
    res.writeHead(failed ? 503 : 200, { 'content-type': 'application/json' })
    res.end(JSON.stringify(failed ? { name: 'application_error', message: 'Temporary error' } : { id: key }))
  }).listen(0, '127.0.0.1')
  await once(provider, 'listening')
  t.after(() => provider.close())
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise(resolve => probe.close(resolve))
  const secret = randomUUID()
  const app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)], {
    env: { ...process.env, DATABASE_URL: url.href, RESEND_BASE_URL: 'http://127.0.0.1:' + provider.address().port,
      RESEND_API_KEY: 'test-only', CRON_SECRET: secret, APP_URL: 'https://example.test', EMAIL_FROM: 'daily@example.test' },
    stdio: 'ignore',
  })
  t.after(() => { app.kill() })
  const endpoint = 'http://127.0.0.1:' + port + '/api/cron/'
  for (let i = 0; i < 100; i++) {
    if (await fetch(endpoint + 'midday').catch(() => null)) break
    await delay(100)
  }
  const run = job => fetch(endpoint + job, { headers: { Authorization: 'Bearer ' + secret } })
  assert.equal((await fetch(endpoint + 'midday')).status, 401)
  assert.equal((await run('unknown')).status, 404)
  const date = dayStart(istDay(new Date()))
  const yesterday = new Date(date.getTime() - 86_400_000)
  async function fixture(total, done, enabled) {
    const id = randomUUID()
    ids.push(id)
    await pool.query('INSERT INTO users(id,"supabaseUid",email,"emailPrefs","updatedAt") VALUES($1,$1,$2,$3,now())', [id, id+'@example.test', enabled])
    await pool.query('INSERT INTO "dailyStats"(id,"userId",date,"totalTasks","completedTasks") VALUES($1,$2,$3,$4,$5)', [randomUUID(),id,date.toISOString(),total,done])
    return id
  }
  const midday = await fixture(4,1,true)
  const evening = await fixture(4,2,true)
  await fixture(0,0,true)
  await fixture(4,1,false)
  await fixture(4,4,false)
  await pool.query('INSERT INTO "dailyStats"(id,"userId",date,"totalTasks","completedTasks") VALUES($1,$2,$3,1,1)', [randomUUID(), evening, yesterday.toISOString()])
  assert.equal((await run('midday')).status,503)
  await pool.query('UPDATE "dailyStats" SET "totalTasks"=5 WHERE "userId"=$1',[midday])
  assert.equal((await run('midday')).status,200)
  assert.equal((await run('midday')).status,200)
  const eveningRuns = await Promise.all([run('eod'),run('eod')])
  assert.ok(eveningRuns.every(response => response.ok))
  assert.equal(accepted.size,2)
  for (const [key,email] of accepted) {
    assert.match(email.html,/Manage daily emails/)
    if (key.endsWith(midday)) assert.match(email.text,/1 of 4 tasks/)
    else { assert.ok(key.endsWith(evening)); assert.match(email.text,/2 days/) }
  }
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM "emailLogs" WHERE "sentAt" IS NOT NULL')).rows[0].n,2)
})
