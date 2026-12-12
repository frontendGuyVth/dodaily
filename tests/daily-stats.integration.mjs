import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import { dayStart, istDay } from '../src/lib/streak.ts'

test('task mutations maintain daily scores and serialize competing picks', async () => {
  const url = new URL(process.env.STEP3_TEST_DATABASE_URL)
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname), 'Use the disposable local test database')
  const pool = new pg.Pool({ connectionString: url.href })
  const uid = randomUUID()
  const ids = Array.from({ length: 8 }, () => randomUUID())
  const date = dayStart(istDay(new Date())).toISOString()
  async function stats() {
    return (await pool.query('SELECT * FROM "dailyStats" WHERE "userId"=$1 AND date=$2', [uid,date])).rows[0]
  }
  try {
    await pool.query('INSERT INTO users(id,"supabaseUid",email,"updatedAt") VALUES ($1,$1,$2,now())',[uid,uid+'@example.test'])
    await pool.query('INSERT INTO tasks(id,title,"userId","dueDate","updatedAt") SELECT id,id,$2,$3,now() FROM unnest($1::text[]) id',[ids,uid,date])
    const attempts = await Promise.allSettled(ids.slice(0,4).map(id =>
      pool.query('UPDATE tasks SET "isTop3"=true WHERE id=$1',[id])))
    assert.equal(attempts.filter(a=>a.status==='fulfilled').length,3)
    assert.equal(attempts.find(a=>a.status==='rejected').reason.constraint,'daily_stats_top_three_limit')
    assert.equal((await stats()).top3Selected,3)
    await pool.query(`UPDATE tasks SET status='DONE' WHERE "userId"=$1 AND "isTop3"`,[uid])
    assert.equal((await stats()).top3Completed,3)
    assert.equal((await stats()).isSuccessful,true) // 3/8 qualifies through the picks.
    const pick = (await pool.query('SELECT id FROM tasks WHERE "userId"=$1 AND "isTop3" LIMIT 1',[uid])).rows[0].id
    await pool.query(`UPDATE tasks SET status='TODO' WHERE id=$1`,[pick])
    assert.equal((await stats()).isSuccessful,false)
    await pool.query(`UPDATE tasks SET "isTop3"=false, "dueDate"="dueDate"+interval '1 day' WHERE id=$1`,[pick])
    assert.equal((await stats()).totalTasks,7)
    assert.equal((await stats()).top3Selected,2)
    await pool.query('DELETE FROM tasks WHERE id=$1',[pick])
    assert.equal((await pool.query('SELECT "totalTasks" n FROM "dailyStats" WHERE "userId"=$1 AND date>$2',[uid,date])).rows[0].n,0)
    await pool.query('UPDATE tasks SET "isTop3"=false WHERE "userId"=$1',[uid])
    assert.equal((await stats()).isSuccessful,false)
    await pool.query(`UPDATE tasks SET status='DONE' WHERE id=ANY($1::text[])`,[ids.slice(4,8)])
    assert.equal((await stats()).isSuccessful,true)
    const past = new Date(date)
    past.setUTCDate(past.getUTCDate() - 1)
    const yesterday = past.toISOString()
    await pool.query(`INSERT INTO "dailyStats" (id,"userId",date,"totalTasks","completedTasks") VALUES ($1,$2,$3,4,0)`,
      [randomUUID(),uid,yesterday])
    const overdue = randomUUID()
    await pool.query(`INSERT INTO tasks(id,title,"userId","dueDate","updatedAt") VALUES ($1,$1,$2,$3,now())`,[overdue,uid,yesterday])
    await pool.query(`UPDATE tasks SET status='DONE' WHERE id=$1`,[overdue])
    await pool.query('DELETE FROM tasks WHERE id=$1',[overdue])
    const closed = (await pool.query('SELECT "totalTasks","completedTasks","isSuccessful" FROM "dailyStats" WHERE "userId"=$1 AND date=$2',
      [uid,yesterday])).rows[0]
    assert.deepEqual(closed,{totalTasks:4,completedTasks:0,isSuccessful:false})
  } finally {
    await pool.query('DELETE FROM users WHERE id=$1',[uid])
    await pool.end()
  }
})
