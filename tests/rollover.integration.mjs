import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:net'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import pg from 'pg'

test('rollover carries only overdue open tasks once and preserves closed-day scores', async t => {
  const url = new URL(process.env.STEP3_TEST_DATABASE_URL)
  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname))
  const pool = new pg.Pool({ connectionString: url.href })
  const user = randomUUID()
  t.after(async () => {
    try { await pool.query('DELETE FROM users WHERE id=$1', [user]) } finally { await pool.end() }
  })
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n, 0, 'Use an empty disposable database')
  await pool.query('INSERT INTO users(id,"supabaseUid",email,"updatedAt") VALUES ($1,$1,$2,now())', [user, user+'@example.test'])
  await pool.query(`
    WITH today AS (SELECT public.dodaily_day_start(timezone('UTC', now())) AS day)
    INSERT INTO tasks(id,title,"userId","dueDate",status,"updatedAt","rolloverCount")
    SELECT name,name,$1,day + offset_days * interval '1 day',stage::"Status",now(),2
    FROM today, (VALUES ('old',-1,'TODO'),('started',-2,'IN_PROGRESS'),('finished',-1,'DONE'),
      ('current',0,'TODO'),('future',1,'TODO'),('undated',NULL,'TODO')) AS task(name,offset_days,stage)`, [user])
  await pool.query(`INSERT INTO "dailyStats"(id,"userId",date,"totalTasks","completedTasks")
    SELECT $1,$2,"dueDate",2,1 FROM tasks WHERE id='old'`, [randomUUID(), user])

  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise(resolve => probe.close(resolve))
  const secret = randomUUID()
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)], {
    env: { ...process.env, DATABASE_URL: url.href, CRON_SECRET: secret }, stdio: 'ignore',
  })
  t.after(() => { server.kill() })
  const endpoint = 'http://127.0.0.1:'+port+'/api/cron/rollover'
  for (let i=0; i<100; i++) {
    if (await fetch(endpoint).catch(() => null)) break
    await delay(100)
  }
  assert.equal((await fetch(endpoint)).status, 401)
  const run = async () => {
    const response = await fetch(endpoint, { headers: { Authorization: 'Bearer '+secret } })
    assert.equal(response.status, 200)
    return (await response.json()).moved
  }
  assert.deepEqual((await Promise.all([run(),run()])).sort(), [0,2])
  const updated = (await pool.query(`SELECT id FROM tasks WHERE "rolloverCount"=3 AND
    "dueDate"=public.dodaily_day_start(timezone('UTC',now())) ORDER BY id`)).rows
  assert.deepEqual(updated.map(row => row.id), ['old','started'])
  const totals = (await pool.query('SELECT "totalTasks","completedTasks" FROM "dailyStats" WHERE "userId"=$1 ORDER BY date',[user])).rows
  assert.deepEqual(totals.slice(0,2), [{totalTasks:2,completedTasks:1},{totalTasks:3,completedTasks:0}])
})
