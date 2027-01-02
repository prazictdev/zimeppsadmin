import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { createPinia } from 'pinia'

const source = await readFile(new URL('../app/stores/aiUsage.js', import.meta.url), 'utf8')
const code = "import { ref, shallowRef } from '" + import.meta.resolve('vue') + "';\n" +
  "const useSanctumClient = () => globalThis.usageClient;\n" +
  source.replace("from 'pinia'", "from '" + import.meta.resolve('pinia') + "'")
const { useAiUsageStore } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))

test('only the latest report is shown when switching days or review tabs', async () => {
  let resolveFirst
  globalThis.usageClient = async (path, options) => {
    assert.equal(path, '/api/v1/ai-usage')
    if (!options.query.offset) return new Promise(resolve => { resolveFirst = resolve })
    return { data: options.query }
  }
  const store = useAiUsageStore(createPinia())
  const first = store.load()
  await store.load(1, 'flags', 2)
  resolveFirst({ data: { view: 'suppliers' } })
  await first
  assert.deepEqual(store.report, { offset: 1, view: 'flags', page: 2 })
  assert.equal(store.loading, false)
  const late = store.load()
  store.clear()
  resolveFirst({ data: { view: 'users' } })
  await late
  assert.equal(store.report, null)
})

test('a revoked permission clears any previously loaded supplier information', async () => {
  globalThis.usageClient = async () => { throw { status: 403 } }
  const store = useAiUsageStore(createPinia())
  store.report = { rows: [{ user: 'Demo' }] }
  await store.load()
  assert.equal(store.report, null)
  assert.match(store.error, /access/)
})
