<template>
  <div class="space-y-4 text-left">
    <section class="rounded-xl border border-base-300 p-4">
      <h3 class="font-semibold">Automated comments</h3>
      <p class="text-xs text-base-content/65">These comments cover the supplier's review history and may refer to other certificates.</p>
      <p v-if="commentsError" role="alert" class="mt-2 text-sm text-error">Comments could not be loaded. Close and reopen the review to try again.</p>
      <p v-else-if="!automated.length" class="mt-2 text-sm">No automated comments recorded.</p>
      <div v-else class="mt-2 max-h-56 divide-y divide-base-200 overflow-y-auto">
        <article v-for="entry in automated" :key="entry.id" class="py-2">
          <p class="text-xs text-base-content/60">{{ entry.area || 'Automated review' }} &middot; {{ timestamp(entry) }}</p>
          <p class="mt-1 whitespace-pre-wrap break-words text-sm">{{ entry.comment }}</p>
        </article>
      </div>
    </section>
    <section class="space-y-3 rounded-xl border border-primary/25 bg-primary/5 p-4">
      <h3 class="font-semibold">Officer review &middot; {{ registration.certificate_number }}</h3>
      <article v-for="entry in history" :key="entry.id" class="rounded-lg bg-base-100 p-3 text-sm">
        <p class="font-medium">{{ entry.author }} &middot; {{ timestamp(entry) }}</p>
        <p class="mt-1 whitespace-pre-wrap break-words">{{ entry.comment }}</p>
      </article>
      <p class="text-sm">Check the decision against the supplier's documents, directors and shareholders. Confirm the approval or send this certificate back for manual review.</p>
      <label class="block text-sm font-medium">
        Officer notes <span class="font-normal text-base-content/70">(required to reopen)</span>
        <textarea v-model="reason" maxlength="1500" :disabled="busy" class="textarea mt-1 w-full bg-base-100" rows="2"
          placeholder="Describe the evidence you checked or the error you found." />
      </label>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn btn-primary btn-sm" :disabled="busy || commentsError" @click="ask('confirm')">Confirm approval</button>
        <button type="button" class="btn btn-error btn-outline btn-sm" :disabled="busy || commentsError || !reason.trim()" @click="ask('reopen')">Reopen for manual review</button>
      </div>
    </section>
    <dialog ref="dialog" class="modal" aria-label="Confirm officer decision" @cancel="busy && $event.preventDefault()">
      <div class="modal-box space-y-4">
        <h3 class="text-lg font-bold">{{ reopening ? 'Reopen this approval?' : 'Confirm this approval?' }}</h3>
        <p class="text-sm font-semibold">{{ registration.category }} &middot; {{ registration.certificate_number }}</p>
        <p v-if="reopening" class="text-sm">This certificate will stop validating immediately. The registration will require manual approval. Other certificates will stay unchanged.</p>
        <p v-else class="text-sm">Your decision will be recorded and the current approval will remain in place.</p>
        <p v-if="reason.trim()" class="max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm">{{ reason }}</p>
        <p v-if="error" role="alert" class="text-sm text-error">{{ error }}</p>
        <div class="modal-action">
          <button type="button" class="btn btn-ghost" :disabled="busy" @click="dialog.close()">Cancel</button>
          <button type="button" class="btn" :class="reopening ? 'btn-error' : 'btn-primary'" :disabled="busy" @click="save">
            <span v-if="busy" class="loading loading-spinner loading-xs" />
            {{ reopening ? 'Reopen registration' : 'Record confirmation' }}
          </button>
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup>
const props = defineProps({
  registration: { type: Object, required: true },
  review: { type: Object, required: true },
  companyId: { type: Number, required: true },
  comments: { type: Array, required: true },
  commentsError: Boolean,
})
const emit = defineEmits(['saved'])
const store = useRegistrationStore()
const dialog = ref(null)
const reason = ref('')
const decision = ref('')
const busy = ref(false)
const error = ref('')
const reopening = computed(() => decision.value === 'reopen')
const automated = computed(() => props.comments.filter(entry => entry.is_ai))
const history = computed(() => props.comments.filter(entry => entry.area === 'AI oversight #'+props.review.id))
const timestamp = entry => new Date(entry.created_at).toLocaleString('en-GB')

function ask(action) {
  decision.value = action
  error.value = ''
  dialog.value.showModal()
}

async function save() {
  if (busy.value || (reopening.value && !reason.value.trim())) return
  busy.value = true
  const result = await store.recordOversight(props.companyId, {
    registration_id: props.registration.id,
    certificate_number: props.registration.certificate_number,
    review_id: props.review.id,
    decision: decision.value,
    reason: reason.value.trim(),
  })
  busy.value = false
  if (!result.ok) {
    error.value = result.error
    return
  }
  dialog.value.close()
  emit('saved', reopening.value)
}
</script>
