import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { ref } from 'vue'

const { descriptor, errors } = parse(readFileSync(new URL('../app/components/CrmRecordCheck.vue', import.meta.url), 'utf8'))
assert.deepEqual(errors, [])
compileScript(descriptor, { id: 'invoice-check', inlineTemplate: true })

for (const resource of ['invoices', 'suspenses', 'online-payments', 'bank-transactions']) test(resource + ' checks on demand, requires edit permission and confirmation, then rechecks', async () => {
  const calls = []
  const props = { resource, recordId: 12, number: 'INV12', canEdit: false }
  const client = async (url, options) => {
    calls.push([url, options])
    return { data: { action: 'register', snapshot: 'abc' } }
  }
  let refreshed = 0
  const window = { confirm: () => false }
  const row = runInNewContext(descriptor.scriptSetup.content + '\n;({ check, reconcile })',
    { ref, window, defineEmits: () => () => refreshed++, defineProps: () => props, useSanctumClient: () => client })
  assert.equal(calls.length, 0)
  await Promise.all([row.check(), row.check()])
  await row.reconcile()
  props.canEdit = true
  await row.reconcile()
  assert.equal(calls.length, 1)
  window.confirm = () => true
  await Promise.all([row.reconcile(), row.reconcile()])
  assert.equal(refreshed, 1)
  assert.deepEqual(calls.map(([, o]) => o.method), ['GET', 'POST', 'GET'])
  assert.equal(calls[1][0], '/api/v1/crm-sync/' + resource + '/12/reconcile')
  assert.equal(calls[1][1].body.snapshot, 'abc')
})
