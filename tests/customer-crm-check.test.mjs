import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { parse, compileScript } from '@vue/compiler-sfc'
import { computed, ref } from 'vue'

const { descriptor, errors } = parse(readFileSync(new URL('../app/pages/crm-sync/index.vue', import.meta.url), 'utf8'))
assert.deepEqual(errors, [])
compileScript(descriptor, { id: 'customer-check', inlineTemplate: true })
test('live check previews Compulink without saving and clears the match on failure', async () => {
  const calls = []
  const view = runInNewContext(descriptor.scriptSetup.content + '\n;({ rows, customerRows, checkCustomer })', {
    ref, computed, definePageMeta() {}, useHead() {}, onMounted() {}, onBeforeUnmount() {}, useToast() {},
    useRoute: () => ({ query: { tab: 'customers' } }),
    useCheckPermission: () => ({ canAccess: ref(true), canEdit: ref(true) }),
    useSanctumClient: () => async (url, options) => {
      calls.push([url, options.method])
      if (calls.length > 1) throw new Error('offline')
      return { data: { eligible: true, name: 'Compulink Systems', regnumber: 'PR2401010150', customer_id: 49423,
        match_reason: 'latest_invoice', latest_invoice_at: '2026-12-29 09:39:05' } }
    },
  })
  const row = { id: 12, can_check_crm: true, reference: 'PR2026K686520' }
  view.rows.value = [row]
  await view.checkCustomer(row)
  assert.deepEqual(calls, [['/api/v1/crm-sync/customers/12/check', 'GET']])
  assert.equal(view.customerRows.value[0].reconcile_customer_id, 49423)
  assert.match(view.customerRows.value[0].comment, /2026-12-29/)
  assert.equal(row.reference, 'PR2026K686520')
  await view.checkCustomer(row)
  assert.equal(view.customerRows.value[0].reconcile_customer_id, null)
  assert.equal(view.customerRows.value[0].needs_review, true)
})
