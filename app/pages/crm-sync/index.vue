<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold">CRM synchronization</h1>
        <p class="mt-1 text-sm text-base-content/60">Monitor financial records and retry failed CRM synchronization.</p>
      </div>
      <div v-if="canAccess" class="flex flex-wrap gap-2">
        <NuxtLink to="/crm-sync/reconciliation" class="btn btn-sm btn-primary"><Icon name="lucide:link-2" /> Reconcile customers</NuxtLink>
        <button type="button" class="btn btn-sm btn-outline self-start" :disabled="loading" @click="load">
          <Icon name="lucide:refresh-cw" class="h-4 w-4" :class="{ 'animate-spin': loading }" /> Refresh
        </button>
      </div>
    </header>

    <div v-if="!canAccess" class="alert alert-error" role="alert">You do not have permission to view CRM synchronization records.</div>
    <template v-else>
      <div class="card border border-base-300 bg-base-100">
        <div class="flex flex-wrap gap-1 border-b border-base-200 p-3">
          <button v-for="tab in tabs" :key="tab.key" type="button" class="btn btn-sm" :class="resource === tab.key ? 'btn-primary' : 'btn-ghost'" :aria-pressed="resource === tab.key" @click="switchTab(tab.key)">
            <Icon :name="tab.icon" class="h-4 w-4" /> {{ tab.label }}
          </button>
        </div>
        <div class="flex flex-col gap-3 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="font-semibold">{{ activeTab.label }}</h2>
            <p class="mt-0.5 text-xs text-base-content/55">{{ activeTab.description }}</p>
          </div>
          <form class="flex items-center gap-2" @submit.prevent="searchRecords">
            <label class="input input-sm w-full sm:w-64">
              <Icon name="lucide:search" class="h-4 w-4 text-base-content/50" />
              <input v-model="search" type="search" placeholder="Search records" aria-label="Search synchronization records" />
            </label>
            <button type="submit" class="btn btn-sm btn-primary" :disabled="loading">Search</button>
          </form>
        </div>
        <div v-if="error" role="alert" class="alert alert-error m-4"><Icon name="lucide:alert-circle" /> {{ error }}</div>
        <div v-else-if="loading" class="space-y-3 p-5"><div v-for="index in 5" :key="index" class="skeleton h-10" /></div>
        <div v-else-if="!rows.length" class="py-16 text-center text-base-content/55">
          <Icon name="lucide:inbox" class="mx-auto mb-2 h-9 w-9" />
          <p class="text-sm">No records found.</p>
        </div>
        <div v-else class="overflow-x-auto">
          <table class="table table-sm">
            <thead><tr class="text-xs uppercase">
              <th>Reference</th><th>Customer</th><th class="hidden lg:table-cell">Date</th><th class="text-right">Amount</th><th>Record status</th><th>CRM sync</th><th class="text-right">Actions</th>
            </tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id" class="hover:bg-base-200/40">
                <td class="max-w-64"><p class="break-all font-mono text-xs font-medium">{{ row.reference || '—' }}</p><p v-if="row.secondary_reference" class="mt-0.5 break-all text-xs text-base-content/55">{{ row.secondary_reference }}</p></td>
                <td><p class="min-w-24 font-medium">{{ row.customer || '—' }}</p><span class="text-xs text-base-content/50">{{ row.source }}</span></td>
                <td class="hidden whitespace-nowrap text-xs lg:table-cell">{{ dateLabel(row.date) }}</td>
                <td class="whitespace-nowrap text-right font-medium tabular-nums">{{ amountLabel(row) }}</td>
                <td><span v-if="row.record_status" class="badge badge-ghost badge-sm whitespace-nowrap">{{ label(row.record_status) }}</span><span v-else>—</span></td>
                <td><span class="badge badge-sm whitespace-nowrap" :class="tone(row.sync_status)">{{ label(row.sync_status) }}</span></td>
                <td class="text-right">
                  <div class="flex justify-end gap-1">
                    <button type="button" class="btn btn-sm btn-square btn-ghost" title="View synchronization details" aria-label="View synchronization details" @click="openDetails(row)"><Icon name="lucide:eye" class="h-4 w-4" /></button>
                    <button v-if="canEdit && retryable(row).length" type="button" class="btn btn-sm btn-square btn-ghost text-primary" title="Retry synchronization" aria-label="Retry synchronization" :disabled="!!retrying" @click="retryRow(row)"><Icon name="lucide:refresh-cw" class="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 p-4 text-sm">
          <p class="text-base-content/60">{{ pagination.total }} records · Page {{ page }} of {{ pagination.last_page }}</p>
          <div class="join"><button class="join-item btn btn-sm" :disabled="page <= 1 || loading" @click="changePage(page - 1)">Previous</button><button class="join-item btn btn-sm" :disabled="page >= pagination.last_page || loading" @click="changePage(page + 1)">Next</button></div>
        </div>
      </div>
    </template>

    <dialog ref="dialog" class="modal">
      <div v-if="selected" class="modal-box max-w-2xl">
        <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-3 top-3" aria-label="Close">✕</button></form>
        <h2 class="text-lg font-semibold">Synchronization details</h2>
        <p class="mt-1 break-all text-sm text-base-content/60">{{ selected.reference }} · {{ selected.customer || selected.source }}</p>
        <div class="mt-5 space-y-3">
          <article v-for="(step, index) in selected.steps" :key="index" class="rounded-box border border-base-300 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="font-medium">{{ step.label }}</p>
              <span class="badge badge-sm" :class="tone(step.status)">{{ label(step.status) }}</span>
            </div>
            <p v-if="step.message" class="mt-2 whitespace-pre-wrap break-words text-sm" :class="step.status === 'FAILED' ? 'text-error' : 'text-base-content/65'">{{ step.message }}</p>
            <dl class="mt-3 space-y-1 text-xs text-base-content/55">
              <div v-if="step.event_id" class="flex flex-wrap gap-1"><dt>Event ID</dt><dd class="break-all font-mono">{{ step.event_id }}</dd></div>
              <div v-if="step.attempts != null" class="flex gap-1"><dt>Attempts</dt><dd>{{ step.attempts }}</dd></div>
              <div class="flex gap-1"><dt>Last synchronized</dt><dd>{{ dateLabel(step.synced_at, true) }}</dd></div>
            </dl>
            <button v-if="canEdit && step.can_retry" class="btn btn-primary btn-sm mt-3" :disabled="!!retrying" @click="retryStep(step)"><Icon name="lucide:refresh-cw" class="h-4 w-4" :class="{ 'animate-spin': retrying === `${step.kind}-${step.id}` }" /> Retry synchronization</button>
          </article>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'CRM synchronization' })
const { canAccess, canEdit } = useCheckPermission('crm-sync')
const client = useSanctumClient()
const toast = useToast()
const route = useRoute()
const tabs = [
  { key: 'invoices', label: 'Invoices', icon: 'lucide:receipt-text', description: 'Invoice registration and wallet settlement events.' },
  { key: 'customers', label: 'Customers', icon: 'lucide:users', description: 'Supplier customer registration synchronization.' },
  { key: 'bank-transactions', label: 'Bank transactions', icon: 'lucide:landmark', description: 'Bank credits mirrored from CRM. Failed imports are listed under Incoming credits.' },
  { key: 'online-payments', label: 'Online payments', icon: 'lucide:credit-card', description: 'Payment attempts and confirmation synchronization.' },
  { key: 'suspenses', label: 'Suspenses', icon: 'lucide:wallet', description: 'Wallet credit and invoice utilization synchronization.' },
  { key: 'incoming-credits', label: 'Incoming credits', icon: 'lucide:arrow-down-to-line', description: 'CRM bank credit events, including credits that could not create local bank transactions or suspenses.' },
]
const resource = ref(tabs.some(tab => tab.key === route.query.tab) ? route.query.tab : 'invoices')
const activeTab = computed(() => tabs.find(tab => tab.key === resource.value))
const search = ref('')
const appliedSearch = ref('')
const page = ref(1)
const pagination = ref({ total: 0, last_page: 1 })
const rows = ref([])
const loading = ref(false)
const error = ref('')
const dialog = ref(null)
const selected = ref(null)
const retrying = ref('')
let requestSequence = 0

async function load() {
  if (!canAccess.value) return
  const sequence = ++requestSequence
  loading.value = true
  error.value = ''
  try {
    const response = await client(`/api/v1/crm-sync/${resource.value}`, { query: { search: appliedSearch.value, page: page.value, per_page: 25 } })
    if (sequence !== requestSequence) return
    pagination.value = response.data
    rows.value = response.data.data ?? []
    if (dialog.value?.open && selected.value) selected.value = rows.value.find(row => row.id === selected.value.id) ?? selected.value
  } catch (exception) {
    if (sequence === requestSequence) error.value = exception?.data?.message ?? 'Unable to load synchronization records.'
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}

function switchTab(key) {
  if (key === resource.value) return
  resource.value = key
  page.value = 1
  search.value = ''
  appliedSearch.value = ''
  load()
}
function searchRecords() { appliedSearch.value = search.value.trim(); page.value = 1; load() }
function changePage(next) { page.value = next; load() }
function openDetails(row) { selected.value = row; dialog.value?.showModal() }
function retryable(row) { return row.steps.filter(step => step.can_retry) }
function retryRow(row) {
  const steps = retryable(row)
  if (steps.length === 1) retryStep(steps[0])
  else openDetails(row)
}
async function retryStep(step) {
  if (!canEdit.value || !step.can_retry || retrying.value) return
  retrying.value = `${step.kind}-${step.id}`
  try {
    const response = await client(`/api/v1/crm-sync/retry/${step.kind}/${step.id}`, { method: 'POST' })
    toast.success({ title: 'Retry requested', message: response.message, position: 'topRight', layout: 2 })
    await load()
  } catch (exception) {
    toast.error({ title: 'Retry failed', message: exception?.data?.message ?? 'Could not request a synchronization retry.', position: 'topRight', layout: 2 })
  } finally { retrying.value = '' }
}
function label(value) { return ({ SYNCED: 'Synced', FAILED: 'Failed', PENDING: 'Pending', UNTRACKED: 'Untracked', NOT_APPLICABLE: 'Not applicable' })[value] ?? String(value ?? '—').replaceAll('_', ' ') }
function tone(value) { return ({ SYNCED: 'badge-success badge-soft', FAILED: 'badge-error badge-soft', PENDING: 'badge-warning badge-soft', UNTRACKED: 'badge-info badge-soft' })[value] ?? 'badge-ghost' }
function dateLabel(value, includeTime = false) { return value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', ...(includeTime ? { timeStyle: 'short' } : {}) }) : '—' }
function amountLabel(row) { return row.amount == null ? '—' : `${row.currency ?? ''} ${Number(row.amount).toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` }
onMounted(load)
</script>
