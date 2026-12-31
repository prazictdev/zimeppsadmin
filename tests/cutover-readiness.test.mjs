import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { computed, ref, watch } from 'vue'

const { descriptor, errors } = parse(readFileSync(new URL('../app/components/CutoverReadiness.vue', import.meta.url), 'utf8'))
assert.deepEqual(errors, [])
compileScript(descriptor, { id: 'cutover', inlineTemplate: true })
test('runs only on request, filters locally and discards stale results after an outage', async () => {
  let calls = 0
  const client = async (path, options) => {
    assert.equal(path, '/api/v1/crm-sync/cutover-readiness')
    assert.equal(options.method, 'GET')
    if (++calls > 1) throw new Error('offline')
    return { data: { status: 'blocked', stages: [{ key: 'payments', matched: 0 }],
      issues: [{ stage: 'payments', reference: 'MY-PAYMENT', status: 'pending', reason: 'Verify' },
        { stage: 'jobs', reference: 'queue', status: 'conflict', reason: 'Missing' }] } }
  }
  const navigation = []
  const tab = runInNewContext(descriptor.scriptSetup.content +
    '\n;({ analyse, report, review, inspect, visible, blocked, error, search })',
    { ref, computed, watch, defineEmits: () => (...args) => navigation.push(args), useSanctumClient: () => client })
  assert.equal(calls, 0)
  await tab.analyse()
  assert.equal(tab.blocked.value, true)
  tab.review('payments')
  assert.equal(tab.visible.value.length, 1)
  tab.inspect(tab.visible.value[0])
  assert.deepEqual(navigation, [['inspect', 'online-payments', null, 'MY-PAYMENT']])
  tab.search.value = 'queue'
  assert.equal(tab.visible.value.length, 0)
  assert.equal(calls, 1)
  await tab.analyse()
  assert.equal(tab.report.value, null)
  assert.match(tab.error.value, /incomplete/)
})
