import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { computed, ref } from 'vue'

const { descriptor, errors } = parse(readFileSync(new URL('../app/pages/crm-sync/index.vue', import.meta.url), 'utf8'))
assert.deepEqual(errors, [])
compileScript(descriptor, { id: 'wallet-reconciliation', inlineTemplate: true })

test('opens the wallet audit, filters overcredits and clears old results on outage', async () => {
  let request
  let offline = false
  const page = runInNewContext(
    descriptor.scriptSetup.content + '\n;({ load, rows, statusFilters, statusFilter, error, activeTab })',
    {
      ref, computed, definePageMeta() {}, useHead() {}, onMounted() {}, onBeforeUnmount() {}, useToast() {},
      useRoute: () => ({ query: { tab: 'wallet-reconciliation' } }),
      useCheckPermission: () => ({ canAccess: ref(true), canEdit: ref(false) }),
      useSanctumClient: () => async (url, options) => {
        request = { url, query: options.query }
        if (offline) throw { data: { message: 'CRM unavailable' } }
        return { data: { last_page: 1, data: [{ id: 1 }], reconciliation_counts: { all: 1, overcredited: 1 } } }
      },
    },
  )
  assert.equal(page.activeTab.value.label, 'Wallet reconciliation')
  page.statusFilter.value = 'overcredited'
  await page.load()
  assert.equal(request.url, '/api/v1/crm-sync/wallet-reconciliation')
  assert.equal(request.query.reconciliation_status, 'overcredited')
  assert.equal(page.statusFilters.value[1].count, 1)
  assert.equal(page.statusFilters.value[2].count, 0)
  assert.equal(page.rows.value.length, 1)
  offline = true
  await page.load(true)
  assert.equal(page.error.value, 'CRM unavailable')
  assert.equal(page.rows.value.length, 0)
  assert.equal(page.statusFilters.value[1].count, null)
})
