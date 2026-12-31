<template>
  <div class="space-y-1 text-xs" :aria-busy="busy">
    <button type="button" class="btn btn-xs btn-outline btn-primary whitespace-nowrap" :disabled="busy"
      :aria-label="'Check CRM for reservation #' + reservationId" @click="check">
      <span v-if="busy" class="loading loading-spinner loading-xs" />
      <Icon v-else name="lucide:refresh-cw" class="size-3" />
      {{ busy ? 'Checking…' : 'Check CRM' }}
    </button>
    <div aria-live="polite" class="max-w-52">
      <p v-if="error" class="min-w-36 text-error">{{ error }}</p>
      <div v-else-if="result" class="min-w-40 space-y-1">
        <p v-if="result.state === 'CANCELLED'" class="font-medium">Removal confirmed by CRM</p>
        <p v-else-if="result.state === 'NOT_FOUND'" class="text-amber-700">No matching reservation found in CRM.</p>
        <p v-else-if="result.state === 'REVIEW'" class="text-error">Reservation details conflict. Review before retrying.</p>
        <template v-else>
          <p class="font-medium">{{ result.utilized === result.total ? 'Fully utilized' : 'Reserved for ZEPPS' }}</p>
          <p>{{ result.delivered }} of {{ result.total }} delivered · {{ result.utilized }} fully used</p>
          <p v-if="result.failed" class="text-error">{{ result.failed }} failed deliveries</p>
        </template>
        <time class="text-base-content/60" :datetime="result.checked_at">Checked {{ new Date(result.checked_at).toLocaleTimeString() }}</time>
      </div>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({ reservationId: { type: Number, required: true } })
const emit = defineEmits(['missing'])
const client = useSanctumClient()
const busy = ref(false)
const error = ref('')
const result = ref(null)

async function check() {
  if (busy.value) return
  busy.value = true
  emit('missing', false)
  result.value = null
  error.value = ''
  try {
    const { data } = await client('/api/v1/crm-sync/wallet-reservations/' + props.reservationId + '/check', {
      method: 'GET', retry: 0, timeout: 20000,
    })
    if (!['RESERVED', 'CANCELLED', 'NOT_FOUND', 'REVIEW'].includes(data?.state)) throw new Error()
    result.value = data
    emit('missing', data.state === 'NOT_FOUND')
  } catch {
    error.value = 'CRM check unavailable. Refresh the list and try again.'
  } finally {
    busy.value = false
  }
}
</script>
