import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { parse, compileScript } from '@vue/compiler-sfc'
import { computed, ref, reactive, watch } from 'vue'

async function setup(name, props, store, bindings, emit = () => {}) {
  const filename = '../app/components/registrations/suppliers/' + name + '.vue'
  const { descriptor, errors } = parse(await readFile(new URL(filename, import.meta.url), 'utf8'), { filename })
  assert.deepEqual(errors, [])
  compileScript(descriptor, { id: name, inlineTemplate: true })
  const script = descriptor.scriptSetup.content.replace(/^import .*$/gm, '')
  return runInNewContext(script + '\n;({' + bindings + '})', {
    ref, computed, reactive, watch, onMounted() {},
    useCheckPermission: () => ({ can: () => true }),
    defineProps: () => props, defineEmits: () => emit, useToast: () => ({}),
    useRegistrationStore: () => store,
    document: { getElementById: () => ({ showModal() {} }) },
  })
}

test('View opens the approved certificate and its logs even when a different review is newer', async () => {
  const store = {
    fetchOne: async () => ({ registrations: [
      { id: 4, certificate_number: 'CERT-4', approval_status: 'APPROVED' },
      { id: 8, certificate_number: 'CERT-8', approval_status: 'APPROVED' },
    ] }),
    getRegistrationReviews: async () => ({ ok: true, data: [
      { id: 30, certificate_number: 'CERT-8', result: 'APPROVED', review_run_id: 33 },
      { id: 12, certificate_number: 'CERT-4', result: 'APPROVED', review_run_id: 22 },
    ] }),
    getRegistrationLogs: async () => ({ ok: true, data: [{ review_run_id: 33 }, { review_run_id: 22 }] }),
    getComments: async () => ({ ok: true, data: [{ comment: 'Initial checks passed' }] }),
  }
  const view = await setup('show', { oversight: true, item: { company_id: 1, ai_registration_ids: [4] } },
    store, 'open,activeTab,latestReview,registrationLogs,comments,approvals')
  await view.open()
  assert.equal(view.activeTab.value, 'ai_review')
  assert.equal(view.approvals.value.length, 1)
  assert.equal(view.latestReview.value.id, 12)
  assert.equal(view.registrationLogs.value.length, 1)
  assert.equal(view.registrationLogs.value[0].review_run_id, 22)
  assert.equal(view.comments.value[0].comment, 'Initial checks passed')
})

test('reopening requires a reason and sends only the selected registration and review', async () => {
  const calls = []
  const store = { recordOversight: async (id, body) => { calls.push([id, body]); return { ok: true } } }
  const panel = await setup('ApprovalOversight', {
    companyId: 1, registration: { id: 4, certificate_number: 'CERT-4' }, review: { id: 12 },
  }, store, 'dialog,reason,ask,save')
  panel.dialog.value = { showModal() {}, close() {} }
  panel.ask('reopen')
  await panel.save()
  assert.equal(calls.length, 0)
  panel.reason.value = '  Wrong record  '
  await panel.save()
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [[1, {
    registration_id: 4, certificate_number: 'CERT-4', review_id: 12, decision: 'reopen', reason: 'Wrong record',
  }]])
})
