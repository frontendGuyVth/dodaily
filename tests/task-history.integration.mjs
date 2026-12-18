import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import test from 'node:test'
import { chromium } from 'playwright-core'
import pg from 'pg'

test('completed task history stays read-only after midnight IST, even in an old editor', async t => {
  const dbUrl = new URL(process.env.STEP3_TEST_DATABASE_URL)
  assert.ok(['localhost','127.0.0.1'].includes(dbUrl.hostname))
  const db = new pg.Pool({ connectionString: dbUrl.href })
  const id = randomUUID()
  const user = { id, email: id+'@example.test', role: 'authenticated', aud: 'authenticated', user_metadata: {}, app_metadata: {} }
  t.after(async () => {
    try { await db.query('DELETE FROM users WHERE "supabaseUid"=$1',[id]) } finally { await db.end() }
  })
  const auth = createServer((_req,res) => {
    res.writeHead(200, {'Content-Type':'application/json'})
    res.end(JSON.stringify(user))
  }).listen(55790,'127.0.0.1')
  await once(auth,'listening')
  t.after(() => auth.close())
  const base = 'http://127.0.0.1:55792'
  const server = spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','55792'],{
    env:{...process.env,DATABASE_URL:dbUrl.href,NEXT_PUBLIC_SUPABASE_URL:'http://127.0.0.1:55790',NEXT_PUBLIC_SUPABASE_ANON_KEY:'fixture'},stdio:'ignore',
  })
  t.after(() => { server.kill() })
  for(let i=0;i<100;i++) {
    if(await fetch(base+'/manifest.webmanifest').catch(()=>null)) break
    await delay(100)
  }
  const browser = await chromium.launch({channel:'chrome'})
  t.after(() => browser.close())
  const ctx = await browser.newContext({viewport:{width:390,height:844}})
  const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const exp = Math.floor(Date.now()/1000)+3600
  const token = enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:id,email:user.email,exp,role:'authenticated'})+'.ZmFrZQ'
  await ctx.addCookies([{name:'sb-127-auth-token',url:base,value:'base64-'+enc({access_token:token,refresh_token:'fixture',token_type:'bearer',expires_at:exp,expires_in:3600,user})}])
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(base+'/dashboard')
  await page.getByRole('heading',{name:'Your workspace'}).waitFor()
  const profile = (await db.query('SELECT id FROM users WHERE "supabaseUid"=$1',[id])).rows[0].id
  await t.test('a committed task can be edited before dashboard reconciliation', async () => {
    const title = 'Immediate editing'
    let release
    const held = new Promise(resolve => { release = resolve })
    let intercepted
    const refreshing = new Promise(resolve => { intercepted = resolve })
    const holdRefresh = async route => {
      if (route.request().method() === 'GET' && route.request().headers().rsc === '1') {
        intercepted()
        await held
      }
      await route.continue()
    }
    await page.getByRole('button', { name: 'Add task', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.locator('input[name=title]').fill(title)
    await page.route('**/dashboard?*', holdRefresh)
    try {
      await dialog.getByRole('button', { name: 'Add task' }).click()
      await Promise.race([refreshing, delay(8000).then(() => { throw new Error('Missing background refresh') })])
      const row = page.locator('.task-row').filter({ hasText: title })
      await row.getByRole('button', { name: 'Edit', exact: true }).click()
      await row.getByLabel('Title', { exact: true }).fill('Saved during refresh')
      await row.getByRole('button', { name: 'Save changes' }).click()
      await page.locator('.task-copy strong').filter({hasText:'Saved during refresh'}).waitFor()
      for (let i = 0; i < 50; i++) {
        const result = await db.query('SELECT id FROM tasks WHERE "userId"=$1 AND title=$2', [profile, 'Saved during refresh'])
        if (result.rowCount === 1) return
        await delay(80)
      }
      assert.fail('Edit was not committed while refresh was held')
    } finally {
      release()
      await page.unrouteAll({behavior:'wait'})
    }
  })
  await page.reload()
  assert.equal(await page.locator('.task-copy strong').filter({hasText:'Saved during refresh'}).count(), 1)
  const ids = ['status','edit','delete','legacy','carried'].map(()=>randomUUID())
  const names = ['Status case','Edit case','Delete case','Legacy case','Carried task']
  const midnight = "public.dodaily_day_start(timezone('UTC',now()))"
  for (const [i, taskId] of ids.entries()) {
    const instant = i === 3 ? midnight+" - interval '1 millisecond'" : midnight
    await db.query(`INSERT INTO tasks(id,"userId",title,status,"dueDate","completedAt","updatedAt")
      VALUES ($1,$2,$3,$4,${midnight},${i >= 3 ? 'NULL' : instant},${instant})`,
      [taskId,profile,names[i],i===4?'IN_PROGRESS':'DONE'])
  }
  const task = i => page.locator('.task-row').filter({has:page.getByText(names[i],{exact:true})})
  async function act(click) {
    const pending=page.waitForResponse(r=>r.request().method()==='POST')
    await click()
    const response=await pending
    assert.equal(response.status(),200)
    await response.finished()
  }
  const html = await (await ctx.request.get(base+'/dashboard/tasks')).text()
  assert.match(html,/Legacy case/)
  for (let i=0;i<3;i++) {
    await page.goto(base+'/dashboard/tasks')
    const row=task(i)
    if(i===1) await row.getByRole('button',{name:'Edit',exact:true}).click()
    if(i===2) await row.getByRole('button',{name:'Delete '+names[i]}).click()
    // Keep the rendered version valid and move just the completion across midnight.
    await db.query(`UPDATE tasks SET "completedAt"=${midnight} - interval '1 millisecond' WHERE id=$1`,[ids[i]])
    await act(async()=>{
      if(i===0) await row.getByRole('checkbox').click()
      if(i===1) { await row.getByLabel('Title',{exact:true}).fill('Changed');await row.getByRole('button',{name:'Save changes'}).click() }
      if(i===2) await page.getByRole('alertdialog').getByRole('button',{name:'Delete task',exact:true}).click()
    })
    await page.getByRole('alert').filter({hasText:'read-only'}).waitFor()
    assert.deepEqual((await db.query('SELECT title,status FROM tasks WHERE id=$1',[ids[i]])).rows,[{title:names[i],status:'DONE'}])
  }
  await page.reload()
  for(let i=0;i<4;i++) {
    assert.ok(await task(i).getByRole('checkbox').isDisabled())
    assert.equal(await task(i).getByRole('combobox').count(),0)
    assert.equal(await task(i).getByRole('button').count(),0)
  }
  await act(()=>task(4).getByRole('checkbox').check())
  await task(4).getByRole('combobox').selectOption('TODO')
  await page.waitForFunction(()=>document.querySelector('.task-row select')?.value==='TODO' && !document.querySelector('.task-row select:disabled'))
  assert.equal((await db.query('SELECT status FROM tasks WHERE id=$1',[ids[4]])).rows[0].status,'TODO')
  const open = task(4)
  await open.getByRole('button',{name:'Edit',exact:true}).click()
  await open.getByLabel('Notes',{exact:true}).fill('A smaller next step')
  await open.locator('select[name=priority]').selectOption('HIGH')
  await act(()=>open.getByRole('button',{name:'Save changes'}).click())
  assert.deepEqual((await db.query('SELECT notes,priority FROM tasks WHERE id=$1',[ids[4]])).rows[0],
    {notes:'A smaller next step',priority:'HIGH'})
  await open.getByRole('button',{name:'Delete '+names[4]}).click()
  await act(()=>page.getByRole('alertdialog').getByRole('button',{name:'Delete task',exact:true}).click())
  assert.equal((await db.query('SELECT id FROM tasks WHERE id=$1',[ids[4]])).rowCount,0)

})
