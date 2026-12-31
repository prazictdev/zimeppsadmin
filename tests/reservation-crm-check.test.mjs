import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { ref, computed, nextTick } from 'vue'

const { descriptor, errors } = parse(readFileSync(new URL('../app/components/ReservationCrmCheck.vue', import.meta.url), 'utf8'))
assert.deepEqual(errors, [])
compileScript(descriptor, { id: 'reservation-check', inlineTemplate: true })

test('checks one reservation on demand, ignores duplicate clicks and clears stale results on error', async () => {
  let calls = 0
  const client = async (url, options) => {
    assert.equal(url, '/api/v1/crm-sync/wallet-reservations/7/check')
    assert.equal(options.method, 'GET')
    if (++calls > 1) throw new Error('offline')
    return { data: { state: 'NOT_FOUND' } }
  }
  const missing = []
  const row = runInNewContext(descriptor.scriptSetup.content + '\n;({ check, result, busy, error })',
    { ref, defineEmits: () => (_, flag) => missing.push(flag), defineProps: () => ({ reservationId: 7 }), useSanctumClient: () => client })
  assert.equal(calls, 0)
  const pending = row.check()
  assert.equal(row.busy.value, true)
  await row.check()
  await pending
  assert.equal(calls, 1)
  assert.equal(row.result.value.state, 'NOT_FOUND')
  assert.equal(missing.at(-1), true)
  await row.check()
  assert.equal(row.result.value, null)
  assert.match(row.error.value, /unavailable/)
  assert.equal(missing.at(-1), false)
  assert.equal(row.busy.value, false)
})

test('missing reservation confirmation uses local removal and reloads the list', async () => {
  const source = parse(readFileSync(new URL('../app/pages/crm-sync/index.vue', import.meta.url), 'utf8')).descriptor.scriptSetup.content
  const requests = []
  const page = runInNewContext(source + '\n;({ openRemoval, removalDialog, missingReservations, removal, removeReservation, removed })', {
    ref, computed, nextTick, definePageMeta() {}, useHead() {}, onMounted() {}, onBeforeUnmount() {}, useToast() {},
    useRoute: () => ({ query: { tab: 'wallet-reservations' } }),
    useCheckPermission: () => ({ canAccess: ref(true), canEdit: ref(true) }),
    useSanctumClient: () => async (url, options) => {
      requests.push([options.method || 'GET', url])
      return { data: { last_page: 1, data: [] } }
    },
  })
  page.removalDialog.value = { showModal() {} }
  const row = { id: 7, sync_status: 'CANCELLING', synced: 0 }
  await page.openRemoval(row)
  assert.equal(page.removal.value.localOnly, false)
  page.missingReservations.value[7] = row.sync_status
  await page.openRemoval(row)
  assert.equal(page.removal.value.localOnly, true)
  assert.equal(requests.length, 0)
  await page.removeReservation()
  assert.equal(page.removed.value, true)
  assert.deepEqual(requests, [
    ['POST', '/api/v1/crm-sync/wallet-reservations/7/remove-missing'],
    ['GET', '/api/v1/crm-sync/wallet-reservations'],
  ])
})
