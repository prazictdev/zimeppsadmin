<template>
  <section class="max-w-3xl space-y-5">
    <header>
      <h1 class="text-2xl font-semibold">System maintenance</h1>
      <p class="mt-1 text-sm text-base-content/70">Schedule downtime for the ZePPs portals.</p>
    </header>

    <p v-if="!canAccess" class="alert alert-error" role="alert">You do not have permission to view system maintenance.</p>
    <p v-else-if="loading" role="status">Loading maintenance settings…</p>
    <template v-else>
      <p v-if="error" class="alert alert-error" role="alert">{{ error }}</p>
      <p v-if="feedback" class="alert alert-success" role="status">{{ feedback }}</p>

      <article v-if="schedule?.state === 'scheduled' || schedule?.state === 'completed'" class="rounded-lg border border-base-300 bg-base-100 p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-semibold">{{ schedule.state === 'scheduled' ? 'Upcoming maintenance' : 'Last maintenance window' }}</h2>
            <p class="mt-1 text-sm text-base-content/70">{{ formatDate(schedule.starts_at) }} – {{ formatDate(schedule.ends_at) }} CAT</p>
          </div>
          <button v-if="canEdit && schedule.state === 'scheduled'" type="button" class="btn btn-sm btn-outline" :disabled="saving" @click="cancelDialog.showModal()">
            Cancel maintenance
          </button>
        </div>
        <p class="mt-3 whitespace-pre-line break-words text-sm">{{ schedule.message }}</p>
      </article>

      <form v-if="canEdit && schedule" class="space-y-5 rounded-lg border border-base-300 bg-base-100 p-5" @submit.prevent="reviewDialog.showModal()">
        <h2 class="font-semibold">{{ schedule.state === 'scheduled' ? 'Edit schedule' : 'Schedule maintenance' }}</h2>
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="grid gap-1.5 text-sm font-medium">
            Starts (CAT)
            <input v-model="form.startsAt" type="datetime-local" class="input w-full" required />
          </label>
          <label class="grid gap-1.5 text-sm font-medium">
            Ends (CAT)
            <input v-model="form.endsAt" type="datetime-local" class="input w-full" required />
          </label>
        </div>
        <label class="grid gap-1.5 text-sm font-medium">
          Maintenance message (optional)
          <textarea v-model="form.message" class="textarea w-full" rows="3" maxlength="500" :placeholder="defaultMessage" />
        </label>
        <button class="btn btn-primary" :disabled="saving">Review schedule</button>
      </form>
      <p v-else-if="schedule?.state === 'none'" class="text-sm text-base-content/70">No maintenance is scheduled.</p>
    </template>

    <dialog ref="reviewDialog" class="modal">
      <div class="modal-box space-y-3">
        <h2 class="text-lg font-semibold">Confirm maintenance</h2>
        <p>{{ formatDate(toApiDate(form.startsAt)) }} – {{ formatDate(toApiDate(form.endsAt)) }} CAT</p>
        <p class="text-sm">At the start time, all users will be signed out, including administrators. Sign-in will reopen at the end time.</p>
        <div class="modal-action">
          <button class="btn btn-ghost" type="button" @click="reviewDialog.close()">Back</button>
          <button class="btn btn-primary" type="button" :disabled="saving" @click="save">Save schedule</button>
        </div>
      </div>
    </dialog>

    <dialog ref="cancelDialog" class="modal">
      <div class="modal-box space-y-3">
        <h2 class="text-lg font-semibold">Cancel scheduled maintenance?</h2>
        <div class="modal-action">
          <button class="btn btn-ghost" type="button" @click="cancelDialog.close()">Keep schedule</button>
          <button class="btn btn-error" type="button" :disabled="saving" @click="cancel">Cancel maintenance</button>
        </div>
      </div>
    </dialog>
  </section>
</template>

<script setup>
definePageMeta({ layout: 'default' })

const { canAccess, canEdit } = useCheckPermission('systemmaintenance')
const client = useSanctumClient()
const endpoint = '/api/v1/system-maintenance'
const defaultMessage = 'ZePPs is undergoing scheduled maintenance. Please sign in again when maintenance ends.'
const schedule = ref(null)
const form = reactive({ startsAt: '', endsAt: '', message: '' })
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const feedback = ref('')
const reviewDialog = ref(null)
const cancelDialog = ref(null)
const timezone = 'Africa/Harare'
const displayDate = new Intl.DateTimeFormat('en-ZW', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone })
const inputDate = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: timezone })

function formatDate(value) {
  return value ? displayDate.format(new Date(value)) : ''
}

function toApiDate(value) {
  return value ? value + ':00+02:00' : ''
}

function setSchedule(data) {
  schedule.value = data
  const upcoming = data.state === 'scheduled'
  form.startsAt = upcoming ? inputDate.format(new Date(data.starts_at)).replace(' ', 'T') : ''
  form.endsAt = upcoming ? inputDate.format(new Date(data.ends_at)).replace(' ', 'T') : ''
  form.message = upcoming && data.message !== defaultMessage ? data.message : ''
}

watch(canAccess, async (allowed) => {
  if (!allowed) return
  loading.value = true
  try {
    const { data } = await client(endpoint)
    setSchedule(data)
  } catch (exception) {
    error.value = exception.data?.message || 'Could not load maintenance settings.'
  } finally {
    loading.value = false
  }
}, { immediate: true })

async function update(method, body, successMessage) {
  if (saving.value) return
  error.value = ''
  feedback.value = ''
  saving.value = true
  try {
    const { data } = await client(endpoint, { method, body, retry: 0 })
    setSchedule(data)
    feedback.value = successMessage
  } catch (exception) {
    const validation = Object.values(exception.data?.errors ?? {}).flat()
    error.value = validation[0] || exception.data?.message || 'Could not update maintenance settings.'
  } finally {
    saving.value = false
  }
}

function save() {
  reviewDialog.value.close()
  return update('PUT', {
    starts_at: toApiDate(form.startsAt),
    ends_at: toApiDate(form.endsAt),
    message: form.message.trim() || null,
  }, 'Maintenance schedule saved.')
}

function cancel() {
  cancelDialog.value.close()
  return update('DELETE', undefined, 'Scheduled maintenance cancelled.')
}
</script>
