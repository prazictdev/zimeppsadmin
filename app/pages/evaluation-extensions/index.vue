<template>
  <div class="space-y-5">
    <div class="breadcrumbs text-sm"><ul><li><NuxtLink to="/">Home</NuxtLink></li><li>Evaluation extensions</li></ul></div>

    <div v-if="!canReview" class="alert alert-warning"><Icon name="lucide:lock" class="h-5 w-5" />You need tender review permission to access this queue.</div>
    <template v-else>
      <section class="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
        <div class="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 class="text-2xl font-bold">Evaluation extension requests</h1>
            <p class="mt-1 max-w-2xl text-sm text-base-content/60">Review procurement entities’ reasons and approve only the additional days justified by the tender evaluation.</p>
          </div>
          <div class="flex gap-2">
            <select v-model="status" class="select select-bordered select-sm" aria-label="Request status">
              <option value="">All statuses</option><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option>
            </select>
            <button class="btn btn-sm" :disabled="loading" @click="load"><Icon name="lucide:refresh-cw" :class="['h-4 w-4', loading && 'animate-spin']" />Refresh</button>
          </div>
        </div>
      </section>

      <div v-if="errorMessage" class="alert alert-error"><Icon name="lucide:circle-alert" class="h-5 w-5" />{{ errorMessage }}</div>
      <section class="overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-sm">
        <div v-if="loading && !requests.length" class="flex justify-center py-16"><span class="loading loading-spinner loading-lg" /></div>
        <div v-else-if="!requests.length" class="py-16 text-center text-base-content/50"><Icon name="lucide:inbox" class="mx-auto mb-3 h-8 w-8" /><p>No extension requests match this status.</p></div>
        <div v-else class="overflow-x-auto">
          <table class="table">
            <thead><tr><th>Tender</th><th>Entity</th><th>Request</th><th>Evaluation deadline</th><th>Status</th><th class="text-right">Action</th></tr></thead>
            <tbody>
              <tr v-for="request in requests" :key="request.uuid">
                <td class="min-w-64"><p class="font-semibold">{{ request.tender.title }}</p><p class="text-xs text-base-content/50">{{ request.tender.tendernumber || 'Tender' }}</p></td>
                <td>{{ request.tender.company?.name || '—' }}</td>
                <td class="min-w-72"><p class="font-semibold">{{ request.requested_days }} additional days</p><p class="mt-1 line-clamp-2 text-sm text-base-content/60">{{ request.justification }}</p></td>
                <td><p>{{ formatDate(request.tender.evaluation.deadline) }}</p><p :class="['text-xs', request.tender.evaluation.is_overdue ? 'font-semibold text-error' : 'text-base-content/50']">{{ deadlineText(request.tender.evaluation) }}</p></td>
                <td><span :class="['badge badge-sm', statusClass(request.status)]">{{ request.status }}</span><p v-if="request.approved_days" class="mt-1 text-xs">{{ request.approved_days }} days approved</p></td>
                <td class="text-right"><button v-if="request.status === 'PENDING'" class="btn btn-primary btn-sm" @click="openDecision(request)">Review</button><button v-else class="btn btn-ghost btn-sm" @click="openDecision(request)">View</button></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <dialog ref="decisionDialog" class="modal">
      <div class="modal-box max-w-2xl">
        <form method="dialog"><button class="btn btn-circle btn-ghost btn-sm absolute right-3 top-3" aria-label="Close">✕</button></form>
        <h2 class="text-xl font-bold">Extension decision</h2>
        <p class="mt-1 text-sm text-base-content/60">{{ selected?.tender?.title }}</p>
        <div v-if="selected" class="mt-5 rounded-xl border border-base-300 bg-base-200/40 p-4">
          <p class="text-sm font-semibold">Requested {{ selected.requested_days }} days</p><p class="mt-2 whitespace-pre-wrap text-sm">{{ selected.justification }}</p>
        </div>
        <div v-if="decisionError" class="alert alert-error mt-4 text-sm">{{ decisionError }}</div>
        <form v-if="selected?.status === 'PENDING'" class="mt-5 space-y-4" @submit.prevent="submitDecision">
          <div class="join w-full"><button type="button" :class="['btn join-item flex-1', decision.decision === 'APPROVED' ? 'btn-success' : 'btn-outline']" @click="decision.decision = 'APPROVED'">Approve</button><button type="button" :class="['btn join-item flex-1', decision.decision === 'REJECTED' ? 'btn-error text-white' : 'btn-outline']" @click="decision.decision = 'REJECTED'">Reject</button></div>
          <label v-if="decision.decision === 'APPROVED'" class="form-control"><span class="label-text mb-1 font-medium">Approved additional days</span><input v-model.number="decision.approved_days" type="number" min="1" max="90" required class="input input-bordered" /></label>
          <label class="form-control"><span class="label-text mb-1 font-medium">Decision notes</span><textarea v-model.trim="decision.decision_notes" minlength="10" maxlength="5000" required rows="4" class="textarea textarea-bordered" /></label>
          <div class="modal-action"><button type="button" class="btn btn-ghost" @click="decisionDialog?.close()">Cancel</button><button type="submit" class="btn btn-primary" :disabled="saving || decision.decision_notes.length < 10"><span v-if="saving" class="loading loading-spinner loading-sm" />Record decision</button></div>
        </form>
        <div v-else class="mt-5"><p class="text-sm"><strong>Decision notes:</strong> {{ selected?.decision_notes }}</p><div class="modal-action"><form method="dialog"><button class="btn">Close</button></form></div></div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Evaluation extensions' })
const { can } = useCheckPermission()
const { list, decide } = useEvaluationExtensionHelper()
const canReview = computed(() => can('can.review.tenders'))
const requests = ref([])
const status = ref('PENDING')
const loading = ref(false)
const errorMessage = ref('')
const decisionDialog = ref(null)
const selected = ref(null)
const saving = ref(false)
const decisionError = ref('')
const decision = reactive({ decision: 'APPROVED', approved_days: 1, decision_notes: '' })

function formatDate(value) { return value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-ZW', { day: '2-digit', month: 'short', year: 'numeric' }) : '—' }
function deadlineText(evaluation) { return evaluation.is_overdue ? `${Math.abs(evaluation.days_remaining)} days overdue` : `${evaluation.days_remaining} days remaining` }
function statusClass(value) { return value === 'APPROVED' ? 'badge-success' : value === 'REJECTED' ? 'badge-error' : 'badge-warning' }
function openDecision(request) { selected.value = request; decision.decision = 'APPROVED'; decision.approved_days = request.requested_days; decision.decision_notes = ''; decisionError.value = ''; decisionDialog.value?.showModal() }

async function load() {
  if (!canReview.value) return
  loading.value = true; errorMessage.value = ''
  const result = await list({ status: status.value || undefined, per_page: 100 })
  loading.value = false
  if (!result.ok) { errorMessage.value = result.error?.data?.message || 'Unable to load evaluation extension requests.'; return }
  requests.value = result.data?.data?.data ?? []
}
async function submitDecision() {
  saving.value = true; decisionError.value = ''
  const payload = { decision: decision.decision, decision_notes: decision.decision_notes, approved_days: decision.decision === 'APPROVED' ? decision.approved_days : null }
  const result = await decide(selected.value.uuid, payload)
  saving.value = false
  if (!result.ok) { decisionError.value = result.error?.data?.message || 'Unable to record this decision.'; return }
  decisionDialog.value?.close(); await load()
}
watch(status, load)
onMounted(load)
</script>
