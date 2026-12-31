<template>
  <div class="max-w-72 min-w-32 space-y-1 text-xs" aria-live="polite">
    <div class="flex flex-wrap items-center gap-2">
      <span v-if="result" class="badge badge-sm" :class="result.crm_status === 'PAID' ? 'badge-success badge-soft' : 'badge-soft'">{{ result.crm_status }}</span>
      <button class="btn btn-xs btn-outline" type="button" :disabled="busy" @click="check">
        {{ saving ? 'Reconciling…' : busy ? 'Checking…' : result ? 'Check again' : 'Check CRM' }}
      </button>
      <button v-if="canEdit && result?.action" class="btn btn-xs btn-primary" type="button" :disabled="busy" @click="reconcile">Reconcile</button>
    </div>
    <p v-if="result" class="whitespace-normal">{{ result.message }}</p>
    <p v-if="error" class="whitespace-normal text-error">{{ error }}</p>
  </div>
</template>

<script setup>
const props = defineProps({ resource: { type: String, required: true }, recordId: { type: Number, required: true }, number: String, canEdit: Boolean })
const emit = defineEmits(['reconciled'])
const client = useSanctumClient()
const result = ref(null)
const error = ref('')
const busy = ref(false)
const saving = ref(false)
const path = '/api/v1/crm-sync/' + props.resource + '/' + props.recordId

async function check() {
  if (busy.value) return
  busy.value = true
  result.value = null
  error.value = ''
  try {
    const { data } = await client(path + '/check', { method: 'GET', retry: 0 })
    result.value = data
  } catch (e) {
    error.value = e.data?.message || 'Could not check CRM. Try again.'
  } finally {
    busy.value = false
  }
}

async function reconcile() {
  const report = result.value
  if (busy.value || !props.canEdit || !report?.action || !report.snapshot) return
  if (!window.confirm('Reconcile ' + props.number + '?\nZEPPS ' + report.local_status + ' · CRM ' + report.crm_status + '\n' + report.message)) return
  busy.value = true
  saving.value = true
  result.value = null
  try {
    await client(path + '/reconcile', { method: 'POST', retry: 0, body: { snapshot: report.snapshot } })
    emit('reconciled', props.number)
  } catch (e) {
    error.value = e.data?.message || 'Reconciliation was not confirmed. Check CRM again.'
    return
  } finally {
    saving.value = false
    busy.value = false
  }
  await check()
}
</script>
