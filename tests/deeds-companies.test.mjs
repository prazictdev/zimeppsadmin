import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { compileScript, parse } from '@vue/compiler-sfc'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

const source = readFileSync(new URL('../app/pages/deeds-credentials/companies.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)
const { content } = compileScript(descriptor, { id: 'deeds', inlineTemplate: true })
const code = `
  import { computed, ref, onServerPrefetch as onMounted } from 'vue'
  const definePageMeta = () => {}, useHead = () => {}
  const useCheckPermission = () => ({ canAccess: ref(true) })
  const useSanctumClient = () => async url => {
    if (url !== '/api/v1/deeds-credentials/companies') throw new Error(url)
    return { data: globalThis.deedsStats }
  }
  ${content}
`.replaceAll(/from ['"]vue['"]/g, "from '" + import.meta.resolve('vue') + "'")
const page = (await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))).default

const directorySource = readFileSync(new URL('../app/components/DeedsCompanyDirectory.vue', import.meta.url), 'utf8')
const company = { id: 42, name: 'Example Group', reg_number: 'ZW/001', status: 'Registered', type: 'Private' }
const listing = { data: [company], total: 51, from: 1, to: 25, current_page: 1, last_page: 3 }

async function directory(inlineTemplate) {
  const script = compileScript(parse(directorySource).descriptor, { id: 'directory', inlineTemplate })
  const module = `
    import { ref, computed, onServerPrefetch } from 'vue'
    const onBeforeUnmount = callback => { globalThis.unmountDirectory = callback }
    const onMounted = ${inlineTemplate ? 'onServerPrefetch' : '() => {}'}
    const useCheckPermission = () => ({ canEdit: ref(true) })
    const useSanctumClient = () => globalThis.directoryClient
    ${script.content}
  `.replaceAll(/from ['"]vue['"]/g, "from '" + import.meta.resolve('vue') + "'")
  return (await import('data:text/javascript;base64,' + Buffer.from(module).toString('base64'))).default
}

async function render(stats) {
  globalThis.deedsStats = stats
  const app = createSSRApp(page)
  globalThis.directoryClient = async url => ({ data: url.endsWith('/bulk-sync') ? null : listing })
  app.component('DeedsCompanyDirectory', await directory(true))
  app.component('DeedsCompanyPeople', await peopleComponent())
  app.component('Icon', () => null)
  app.component('NuxtLink', (_, { slots }) => slots.default())
  return renderToString(app)
}

test('shows Harare time, unchanged syncs, missing numbers and small shares', async () => {
  const html = await render({
    total: 100000, with_registration_number: 96300,
    details_synced: 2001, with_directors: 1999, with_shareholders: 1998, with_both: 1997,
    last_sync: { completed_at: '2026-12-28T08:40:38.000000Z', exported: 100020, written: 0 },
    statuses: [{ label: 'Pending', total: 1 }], types: [{ label: 'Cooperative', total: 100000 }],
  })
  for (const value of ['10:40:38 CAT', '2,001', '1,999', '1,998', '1,997', 'With both', '3,700', '100,020', 'New or updated', 'Pending', '&lt;0.01%', 'Cooperative']) {
    assert.ok(html.includes(value), value)
  }
  assert.ok(html.indexOf('Example Group') > html.indexOf('Company type'))
  for (const value of ['ZW/001', 'View details', 'Select all eligible companies on this page', 'Sync selected (0)', 'All statuses', 'All types', 'Last details sync', 'Not yet synced', '1–25 of 51']) {
    assert.ok(html.includes(value), value)
  }
})

test('explains when the first sync has not run yet', async () => {
  const html = await render({ total: 0, last_sync: null })
  assert.match(html, /No successful sync recorded/)
  assert.match(html, /No company records/)
})

test('keeps filters across pages, resets them and loads details only on demand', async () => {
  const calls = []
  globalThis.directoryClient = async (url, options) => {
    calls.push([url, options?.query])
    return { data: options ? { ...listing, current_page: options.query.page } : { ...company, city: 'Harare' } }
  }
  const state = (await directory(false)).setup({}, { expose() {} })
  state.search.value = '  ZW/0 '
  state.detailsSync.value = 'both'
  state.type.value = 'Private'
  state.status.value = 'Registered'
  await state.apply()
  await state.load(2)
  assert.equal(calls[0][1].page, 1)
  assert.deepEqual(calls[1], ['/api/v1/deeds-credentials/companies/list', {
    page: 2, per_page: 25, with_both: 1, search: 'ZW/0', status: 'Registered', type: 'Private',
  }])
  state.dialog.value = { showModal() { this.open = true } }
  await state.view(company)
  assert.equal(calls[2][0], '/api/v1/deeds-credentials/companies/42')
  assert.equal(state.details.value.city, 'Harare')
  state.closeDetails()
  assert.equal(state.details.value, null)
  assert.equal(state.page.value, 2)
  await state.reset()
  assert.deepEqual(calls[3][1], { page: 1, per_page: 25, search: undefined, status: undefined, type: undefined })
})

async function peopleComponent() {
  const source = readFileSync(new URL('../app/components/DeedsCompanyPeople.vue', import.meta.url), 'utf8')
  const script = compileScript(parse(source).descriptor, { id: 'people', inlineTemplate: true })
  const code = ("import { computed } from 'vue'\n" + script.content)
    .replaceAll(/from ['"]vue['"]/g, "from '" + import.meta.resolve('vue') + "'")
  const component = (await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))).default
  return component
}

async function renderPeople(company) {
  const app = createSSRApp(await peopleComponent(), { company })
  app.component('Icon', () => null)
  return renderToString(app)
}

test('shows director and shareholder details in separate tables with the sync time', async () => {
  const html = await renderPeople({
    details_synced_at: '2026-12-28T08:40:38Z',
    directors: [{ name: 'Jane Doe', identification_number: 'director-id', address: 'Director address', email: 'director@example.test' }],
    shareholders: [{ name: 'Sam Lee', identification_number: 'holder-id', address: 'Holder address', email: 'holder@example.test', share_type: 'Ordinary', ordinary_shares: 120, preference_shares: 0, share_percentage: 60 }],
  })
  for (const value of ['10:40:38 CAT', 'Directors (1)', 'Shareholders (1)']) assert.ok(html.includes(value), value)
  const tables = html.match(/<table\b[\s\S]*?<\/table>/g)
  assert.equal(tables.length, 2)
  for (const value of ['Identification number', 'Jane Doe', 'director-id', 'Director address', 'director@example.test']) {
    assert.ok(tables[0].includes(value), value)
  }
  assert.doesNotMatch(tables[0], /Ordinary shares|Sam Lee/)
  for (const value of ['Sam Lee', 'holder-id', 'Holder address', 'holder@example.test', 'Ordinary shares', '>120<', '>0<', '60%']) {
    assert.ok(tables[1].includes(value), value)
  }
})

test('distinguishes pending company details from synced empty lists', async () => {
  const pending = await renderPeople({ details_synced_at: null })
  assert.match(pending, /have not been synced yet/)
  const empty = await renderPeople({ details_synced_at: '2026-12-28T08:40:38Z', directors: [], shareholders: [] })
  assert.match(empty, /returned no directors/)
  assert.match(empty, /returned no shareholders/)
})

test('manually syncs once, refreshes the open company and keeps prior details on failure', async () => {
  const calls = []
  const events = []
  const synced = { ...company, details_synced_at: '2026-12-28T08:40:38Z', directors: [{ name: 'Jane Doe' }] }
  globalThis.directoryClient = async (url, options) => {
    calls.push([url, options.method])
    if (calls.length === 1) return { data: synced }
    if (calls.length === 2) return { data: { ...synced, directors: [{ name: 'Alex Doe' }] } }
    throw { data: { message: 'CIPZ unavailable' } }
  }
  const state = (await directory(false)).setup({}, { expose() {}, emit: event => events.push(event) })
  state.result.value = { data: [{ ...company }] }
  state.details.value = company
  state.page.value = 4
  const first = state.syncPeople()
  assert.equal(state.syncing.value, true)
  await state.syncPeople()
  await first
  assert.deepEqual(calls, [['/api/v1/deeds-credentials/companies/42/sync', 'POST']])
  assert.equal(state.details.value.directors[0].name, 'Jane Doe')
  assert.equal(state.result.value.data[0].details_synced_at, synced.details_synced_at)
  await state.syncPeople()
  assert.equal(state.details.value.directors[0].name, 'Alex Doe')
  await state.syncPeople()
  assert.equal(state.syncError.value, 'CIPZ unavailable')
  assert.equal(state.details.value.directors[0].name, 'Alex Doe')
  assert.equal(state.page.value, 4)
  assert.equal(state.syncing.value, false)
  assert.deepEqual(events, ['synced', 'synced'])
})

test('guards missing numbers and edit access and ignores a late sync after switching companies', async () => {
  let calls = 0
  let finish
  globalThis.directoryClient = async (url, options) => {
    if (!options) return { data: { ...company, id: 43 } }
    calls++
    return new Promise(resolve => { finish = resolve })
  }
  const state = (await directory(false)).setup({}, { expose() {}, emit() {} })
  state.dialog.value = { open: true }
  state.details.value = { ...company, reg_number: null }
  await state.syncPeople()
  state.details.value = company
  state.canEdit.value = false
  await state.syncPeople()
  assert.equal(calls, 0)
  state.canEdit.value = true
  const pending = state.syncPeople()
  state.closeDetails()
  await state.view({ id: 43 })
  finish({ data: company })
  await pending
  assert.equal(state.details.value.id, 43)
  assert.equal(state.syncMessage.value, '')
})

test('renders the last successful company details sync in Harare time', async () => {
  globalThis.directoryClient = async url => ({ data: url.endsWith('/bulk-sync') ? null : {
    ...listing, data: [{ ...company, details_synced_at: '2026-12-28T08:40:38.000000Z' }, { ...company, id: 43, details_synced_at: null }],
  } })
  const app = createSSRApp(await directory(true), { statuses: [], types: [] })
  app.component('Icon', () => null)
  app.component('DeedsCompanyPeople', await peopleComponent())
  const html = await renderToString(app)
  assert.match(html, /<time[^>]*>[^<]*10:40:38 CAT/)
  assert.match(html, /<span[^>]*>Not yet synced<\/span>/)
})

test('retains the unsynced filter across pages and reloads it after a manual sync', async () => {
  const requests = []
  let synced = false
  globalThis.directoryClient = async (url, options) => {
    if (options.method === 'POST') {
      synced = true
      return { data: { ...company, details_synced_at: '2026-12-28T08:40:38Z' } }
    }
    requests.push(options.query)
    return { data: { ...listing, current_page: options.query.page, data: synced ? [] : [company] } }
  }
  const state = (await directory(false)).setup({}, { expose() {}, emit() {} })
  state.detailsSync.value = 'unsynced'
  state.status.value = 'Registered'
  state.search.value = 'Example'
  await state.apply()
  await state.load(2)
  state.details.value = company
  await state.syncPeople()
  assert.deepEqual(requests.map(q => q.page), [1, 2, 2])
  assert.ok(requests.every(q => q.details_sync === 'unsynced' && q.search === 'Example' && q.status === 'Registered'))
  assert.equal(state.result.value.data.length, 0)
  await state.reset()
  assert.equal(requests.at(-1).details_sync, undefined)
})

test('selects only unsynced companies with unique numbers, across pages, and clears on filter changes', async () => {
  globalThis.directoryClient = async url => ({ data: url.endsWith('/bulk-sync') ? null : listing })
  const state = (await directory(false)).setup({}, { expose() {}, emit() {} })
  state.result.value = { data: [
    company, { ...company, id: 43, reg_number: null },
    { ...company, id: 44, details_synced_at: '2026-12-28T08:40:38Z' },
    { ...company, id: 45, duplicate_number: true },
  ] }
  state.togglePage(true)
  assert.deepEqual([...state.checkedIds.value], [42])
  assert.equal(state.pageChecked.value, 1)
  const second = { ...company, id: 46, reg_number: 'ZW/002' }
  state.result.value = { data: [second] }
  state.toggleRow(second, true)
  state.toggleRow(second, true)
  assert.deepEqual([...state.checkedIds.value], [42, 46])
  state.togglePage(false)
  assert.deepEqual([...state.checkedIds.value], [42])
  await state.apply()
  assert.equal(state.checked.value.length, 0)
  state.canEdit.value = false
  state.togglePage(true)
  state.toggleRow(company, true)
  assert.equal(state.checked.value.length, 0)
})

const bulkUrl = '/api/v1/deeds-credentials/companies/bulk-sync'
const queued = {
  id: 7, status: 'queued', total: 2, done: 0, skipped: 0, saved: 0, failures: [], retry_ids: [],
  created_at: '2026-12-28T08:40:38Z', finished_at: null,
}

test('submits a single background request and restores progress after leaving the directory', async () => {
  const calls = []
  const events = []
  let current = queued
  globalThis.directoryClient = async (url, options) => {
    if (options.query) return { data: listing }
    calls.push([url, options])
    return { data: current }
  }
  const component = await directory(false)
  const first = component.setup({}, { expose() {}, emit() {} })
  first.result.value = { data: [company, { ...company, id: 43, reg_number: 'ZW/002' }] }
  first.togglePage(true)
  await first.syncSelected()
  assert.equal(first.bulkRunning.value, true)
  assert.equal(first.checked.value.length, 0)
  globalThis.unmountDirectory()
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], [bulkUrl, { method: 'POST', body: { company_ids: [42, 43] }, retry: 0 }])

  current = { ...queued, status: 'running', done: 1, saved: 1 }
  const restored = component.setup({}, { expose() {}, emit: event => events.push(event) })
  await restored.checkProgress()
  assert.equal(restored.batch.value.done, 1)
  assert.equal(restored.bulkRunning.value, true)
  current = { ...current, status: 'completed', done: 2, finished_at: '2026-12-28T08:41:00Z',
    failures: [{ id: 43, message: 'Incomplete' }], retry_ids: [43] }
  await restored.checkProgress()
  assert.deepEqual(events, ['synced'])
  assert.equal(restored.bulkRunning.value, false)
  assert.equal(restored.batch.value.failures[0].message, 'Incomplete')
  const retry = restored.batch.value.retry_ids
  current = { ...queued, id: 8, total: 1 }
  await restored.startBulk(retry)
  assert.deepEqual(calls.at(-1)[1].body.company_ids, [43])
  globalThis.unmountDirectory()
})

test('requests a server stop and waits for the current company to finish', async () => {
  let status = 'running'
  globalThis.directoryClient = async (url, options) => {
    if (options.query) return { data: listing }
    if (options.method === 'POST') {
      assert.equal(url, bulkUrl + '/7/stop')
      status = 'stopping'
    }
    return { data: { ...queued, status, finished_at: status === 'stopped' ? '2026-12-28T08:41:00Z' : null } }
  }
  const state = (await directory(false)).setup({}, { expose() {}, emit() {} })
  await state.checkProgress()
  await state.stopBulk()
  assert.equal(state.stopping.value, true)
  status = 'stopped'
  await state.checkProgress()
  assert.equal(state.bulkRunning.value, false)
  assert.equal(state.statusLabel.value, 'Stopped')
  globalThis.unmountDirectory()
})

test('shows a completed batch and retry action when reopening the page', async () => {
  globalThis.directoryClient = async url => ({ data: url === bulkUrl ? {
    ...queued, status: 'completed', done: 2, saved: 1, failures: [{ id: 43, name: 'Beta', message: 'Incomplete' }],
    retry_ids: [43], finished_at: '2026-12-28T08:41:00Z',
  } : listing })
  const app = createSSRApp(await directory(true), { statuses: [], types: [] })
  app.component('Icon', () => null)
  app.component('DeedsCompanyPeople', await peopleComponent())
  const html = await renderToString(app)
  assert.match(html, /Completed/)
  assert.match(html, /2 of 2 processed/)
  assert.match(html, /Retry failed and remaining/)
  assert.match(html, /Beta/)
})
