import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { computed, ref } from 'vue'

const { descriptor, errors } = parse(readFileSync(new URL('../app/pages/crm-sync/reconciliation.vue', import.meta.url), 'utf8'))
assert.deepEqual(errors, [])
compileScript(descriptor, { id: 'reconciliation-preview', inlineTemplate: true })

test('a candidate preview keeps its customer, offers retry and allows the recommended duplicate to be saved for review', async () => {
  const candidate = { id: 11, name: 'Bluware Investments', regnumber: 'PR1', recommended: true, match_reason: 'latest_invoice' }
  let previewResult = { customer: candidate, blocked: 'Multiple CRM customers share this registration number.', ambiguous: true }
  let fail = true
  const calls = []
  const page = runInNewContext(
    descriptor.scriptSetup.content + '\n;({ company, find, inspect, refreshReview, reviewCustomer, preview, error, canAutoMatch, backToCandidates })',
    {
      ref,
      computed,
      definePageMeta() {},
      useHead() {},
      useRoute: () => ({ query: {} }),
      onMounted() {},
      useCheckPermission: () => ({ canAccess: ref(true), canEdit: ref(true) }),
      useSanctumClient: () => async url => {
        calls.push(url)
        if (url.endsWith('/candidates')) return { data: [candidate] }
        if (fail) throw new Error('Offline')
        return { data: previewResult }
      },
    },
  )
  page.company.value = { id: 284, mapping: null }
  await page.find()
  await page.inspect(candidate.id)
  assert.match(page.error.value, /customer preview/)
  assert.equal(page.reviewCustomer.value.id, candidate.id)
  fail = false
  await page.refreshReview()
  assert.equal(calls.at(-1), '/api/v1/crm-reconciliation/284/preview/11')
  assert.equal(page.reviewCustomer.value.regnumber, 'PR1')
  assert.match(page.preview.value.blocked, /Multiple CRM customers/)
  assert.ok(page.canAutoMatch.value)

  previewResult = { customer: { ...candidate, regnumber: '' }, blocked: 'Missing registration number.', ambiguous: false }
  await page.refreshReview()
  assert.equal(page.reviewCustomer.value.regnumber, '')
  assert.equal(page.canAutoMatch.value, false)

  previewResult = { customer: { ...candidate, id: 12 } }
  await page.refreshReview()
  assert.equal(page.preview.value, null)
  assert.match(page.error.value, /did not return the selected customer/)
  page.backToCandidates()
  assert.equal(page.reviewCustomer.value, null)
})
