<template>
  <div class="space-y-5">
    <header class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h1 class="text-2xl font-semibold">Deeds integrations</h1>
        <p class="mt-1 text-sm text-base-content/60">Manage authentication and monitor company verification attempts.</p>
      </div>
      <div v-if="canAccess" class="flex flex-wrap items-center gap-2">
        <NuxtLink class="btn btn-sm btn-outline" to="/deeds-credentials/companies">
          <Icon name="lucide:chart-column" class="h-4 w-4" /> Company statistics
        </NuxtLink>
        <button class="btn btn-sm btn-ghost" :disabled="loading" @click="load">
          <Icon name="lucide:refresh-cw" class="h-4 w-4" :class="{ 'animate-spin': loading }" /> Refresh
        </button>
        <button v-if="canEdit" class="btn btn-sm btn-primary" @click="openNew">
          <Icon name="lucide:plus" class="h-4 w-4" /> New integration
        </button>
      </div>
    </header>

    <div v-if="!canAccess" class="alert alert-error" role="alert">You do not have permission to view deeds integrations.</div>
    <div v-else class="card border border-base-300 bg-base-100">
      <div v-if="loading" class="space-y-3 p-5">
        <div v-for="index in 3" :key="index" class="skeleton h-12" />
      </div>
      <div v-else-if="loadError" class="alert alert-error m-4" role="alert">{{ loadError }}</div>
      <div v-else-if="!integrations.length" class="py-16 text-center">
        <Icon name="lucide:key-round" class="mx-auto mb-3 h-9 w-9 text-base-content/30" />
        <p class="font-medium">No integrations configured</p>
        <p class="mt-1 text-sm text-base-content/60">Add a Deeds Office connection to begin verification.</p>
      </div>
      <div v-else class="overflow-x-auto">
        <table class="table table-sm">
          <thead>
            <tr class="text-xs uppercase text-base-content/60">
              <th>Integration URL</th>
              <th>Username</th>
              <th>Token status</th>
              <th class="hidden lg:table-cell">Generated</th>
              <th class="hidden lg:table-cell">Expires</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="integration in integrations" :key="integration.id">
              <td class="min-w-48 max-w-md">
                <p class="break-all font-mono text-xs font-medium">{{ integration.url || '—' }}</p>
                <span v-if="integration.is_current" class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-success">
                  <Icon name="lucide:check-circle-2" class="h-3.5 w-3.5" /> In use
                </span>
              </td>
              <td class="font-medium">{{ integration.username || '—' }}</td>
              <td class="min-w-28">
                <span class="badge badge-sm whitespace-nowrap" :class="statusTone(integration.status)">{{ statusLabel(integration.status) }}</span>
                <p v-if="integration.last_attempt?.status === 'FAILED' && integration.last_attempt?.kind === 'AUTHENTICATION'" class="mt-1 max-w-48 text-xs text-error">{{ integration.last_attempt.message }}</p>
              </td>
              <td class="hidden text-xs lg:table-cell">{{ formatDate(integration.generated_at) }}</td>
              <td class="hidden text-xs lg:table-cell">{{ formatDate(integration.expires_at) }}</td>
              <td>
                <div class="flex flex-wrap items-center justify-end gap-2 whitespace-nowrap">
                  <button v-if="canEdit && (integration.status !== 'ACTIVE' || !integration.is_current)" class="btn btn-sm btn-primary" :disabled="!!authenticatingId" @click="authenticate(integration)">
                    <span v-if="authenticatingId === integration.id" class="loading loading-spinner loading-xs" />
                    <Icon v-else name="lucide:key-round" class="h-4 w-4" />
                    Authenticate
                  </button>
                  <button v-if="integration.generated_at || integration.status === 'ACTIVE'" class="btn btn-sm btn-outline" @click="openAnalytics(integration)">
                    <Icon name="lucide:chart-no-axes-combined" class="h-4 w-4" /> View analytics
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <dialog ref="newDialog" class="modal">
      <form class="modal-box max-w-lg" @submit.prevent="save">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold">New Deeds integration</h2>
          <button type="button" class="btn btn-circle btn-ghost btn-sm" aria-label="Close" :disabled="saving" @click="newDialog?.close()"><Icon name="lucide:x" class="h-5 w-5" /></button>
        </div>
        <div class="mt-5 space-y-4">
          <label class="form-control gap-1">
            <span class="text-sm font-medium">Deeds URL</span>
            <input v-model.trim="form.url" type="url" class="input input-bordered w-full" placeholder="https://cipz.pfms.gov.zw:9090" required maxlength="480" />
            <span class="text-xs text-base-content/55">Enter the service base URL or the full authentication endpoint.</span>
          </label>
          <label class="form-control gap-1">
            <span class="text-sm font-medium">Username</span>
            <input v-model.trim="form.username" type="text" class="input input-bordered w-full" autocomplete="off" required maxlength="255" />
          </label>
          <label class="form-control gap-1">
            <span class="text-sm font-medium">Password</span>
            <input v-model="form.password" type="password" class="input input-bordered w-full" autocomplete="new-password" required maxlength="1024" />
          </label>
          <div v-if="saveError" class="alert alert-error text-sm" role="alert">{{ saveError }}</div>
        </div>
        <div class="modal-action">
          <button type="button" class="btn btn-ghost" :disabled="saving" @click="newDialog?.close()">Cancel</button>
          <button type="submit" class="btn btn-primary" :disabled="saving"><span v-if="saving" class="loading loading-spinner loading-sm" /> Save</button>
        </div>
      </form>
      <form method="dialog" class="modal-backdrop"><button :disabled="saving">Close</button></form>
    </dialog>

    <dialog ref="analyticsDialog" class="modal">
      <div v-if="selected" class="modal-box max-w-6xl">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold">Deeds integration analytics</h2>
            <p class="mt-1 break-all text-sm text-base-content/60">{{ selected.username }} · {{ selected.url }}</p>
          </div>
          <button type="button" class="btn btn-circle btn-ghost btn-sm" aria-label="Close" @click="analyticsDialog?.close()"><Icon name="lucide:x" class="h-5 w-5" /></button>
        </div>
        <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div class="flex flex-wrap gap-1">
            <button v-for="kind in kinds" :key="kind.value" type="button" class="btn btn-sm" :class="attemptKind === kind.value ? 'btn-primary' : 'btn-ghost'" :aria-pressed="attemptKind === kind.value" @click="changeKind(kind.value)">{{ kind.label }}</button>
          </div>
          <button class="btn btn-sm btn-ghost" :disabled="analyticsLoading" @click="loadAnalytics"><Icon name="lucide:refresh-cw" class="h-4 w-4" /> Refresh</button>
        </div>
        <div v-if="analyticsError" class="alert alert-error mt-4" role="alert">{{ analyticsError }}</div>
        <div v-else-if="analyticsLoading" class="mt-4 space-y-3"><div v-for="index in 4" :key="index" class="skeleton h-12" /></div>
        <template v-else>
          <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div class="rounded-box border border-base-300 p-4"><p class="text-xs text-base-content/60">Total attempts</p><p class="mt-1 text-2xl font-semibold tabular-nums">{{ summary.attempts }}</p></div>
            <div class="rounded-box border border-success/30 bg-success/5 p-4"><p class="text-xs text-success">Successful</p><p class="mt-1 text-2xl font-semibold tabular-nums text-success">{{ summary.successful }}</p></div>
            <div class="rounded-box border border-error/30 bg-error/5 p-4"><p class="text-xs text-error">Failed</p><p class="mt-1 text-2xl font-semibold tabular-nums text-error">{{ summary.failed }}</p></div>
          </div>
          <div class="mt-5 rounded-box border border-base-300">
            <div class="border-b border-base-200 px-4 py-3 text-sm font-semibold">Attempt history</div>
            <div v-if="attempts.data?.length" class="max-h-[48vh] overflow-auto">
              <table class="table table-sm">
                <thead class="sticky top-0 z-10 bg-base-100"><tr class="text-xs uppercase">
                  <th>Date</th><th>Operation</th><th>Company No.</th><th>Status</th><th>HTTP</th><th>Duration</th><th>Result</th>
                </tr></thead>
                <tbody>
                  <tr v-for="attempt in attempts.data" :key="attempt.id">
                    <td class="whitespace-nowrap text-xs">{{ formatDate(attempt.created_at) }}</td>
                    <td class="text-xs">{{ attempt.kind === 'AUTHENTICATION' ? 'Authentication' : 'Verification' }}</td>
                    <td class="font-mono text-xs">{{ attempt.company_number || '—' }}</td>
                    <td><span class="badge badge-sm whitespace-nowrap" :class="attempt.status === 'SUCCESS' ? 'badge-success badge-soft' : 'badge-error badge-soft'">{{ attempt.status === 'SUCCESS' ? 'Success' : 'Failed' }}</span></td>
                    <td class="text-xs">{{ attempt.http_status || '—' }}</td>
                    <td class="whitespace-nowrap text-xs tabular-nums">{{ attempt.duration_ms }} ms</td>
                    <td class="min-w-48 max-w-sm break-words text-xs">{{ attempt.message }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div v-else class="py-12 text-center text-sm text-base-content/50">No attempts have been recorded.</div>
            <div class="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 p-3 text-xs">
              <span class="text-base-content/60">{{ attempts.total ?? 0 }} attempts · Page {{ analyticsPage }} of {{ attempts.last_page ?? 1 }}</span>
              <div class="join">
                <button class="btn btn-xs join-item" :disabled="analyticsPage <= 1" @click="changePage(analyticsPage - 1)">Previous</button>
                <button class="btn btn-xs join-item" :disabled="analyticsPage >= (attempts.last_page ?? 1)" @click="changePage(analyticsPage + 1)">Next</button>
              </div>
            </div>
          </div>
        </template>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Deeds integrations' })
const { canAccess, canEdit } = useCheckPermission('deeds-credentials')
const client = useSanctumClient()
const toast = useToast()
const integrations = ref([])
const loading = ref(false)
const loadError = ref('')
const newDialog = ref(null)
const form = reactive({ url: '', username: '', password: '' })
const saving = ref(false)
const saveError = ref('')
const authenticatingId = ref(null)
const analyticsDialog = ref(null)
const selected = ref(null)
const summary = ref({ attempts: 0, successful: 0, failed: 0 })
const attempts = ref({ data: [], total: 0, last_page: 1 })
const analyticsLoading = ref(false)
const analyticsError = ref('')
const analyticsPage = ref(1)
const attemptKind = ref('')
const kinds = [
  { value: '', label: 'All attempts' },
  { value: 'VERIFICATION', label: 'Verification' },
  { value: 'AUTHENTICATION', label: 'Authentication' },
]
let analyticsRequest = 0

function statusLabel(status) {
  return ({ ACTIVE: 'Active', EXPIRED: 'Expired', TOKEN_PENDING: 'Token pending' })[status] ?? status
}
function statusTone(status) {
  return ({ ACTIVE: 'badge-success badge-soft', EXPIRED: 'badge-warning badge-soft', TOKEN_PENDING: 'badge-warning badge-soft' })[status] ?? 'badge-ghost'
}
function formatDate(value) {
  return value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
}

async function load() {
  if (!canAccess.value) return
  loading.value = true
  loadError.value = ''
  try {
    const response = await client('/api/v1/deeds-credentials/integrations')
    integrations.value = response.data ?? []
  } catch (exception) {
    loadError.value = exception?.data?.message ?? 'Could not load integrations.'
  } finally {
    loading.value = false
  }
}

function openNew() {
  Object.assign(form, { url: '', username: '', password: '' })
  saveError.value = ''
  newDialog.value?.showModal()
}

async function save() {
  if (!canEdit.value || saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    const response = await client('/api/v1/deeds-credentials/integrations', { method: 'POST', body: { ...form } })
    form.password = ''
    newDialog.value?.close()
    toast.success({ title: 'Integration saved', message: response.message, position: 'topRight', layout: 2 })
    await load()
  } catch (exception) {
    saveError.value = exception?.data?.message ?? 'Could not save the integration.'
  } finally {
    saving.value = false
  }
}

async function authenticate(integration) {
  if (!canEdit.value || authenticatingId.value) return
  authenticatingId.value = integration.id
  try {
    const response = await client('/api/v1/deeds-credentials/integrations/' + integration.id + '/authenticate', { method: 'POST' })
    toast.success({ title: 'Integration authenticated', message: response.message, position: 'topRight', layout: 2 })
  } catch (exception) {
    toast.error({ title: 'Authentication failed', message: exception?.data?.message ?? 'Unable to authenticate integration.', position: 'topRight', layout: 2 })
  } finally {
    await load()
    authenticatingId.value = null
  }
}

function openAnalytics(integration) {
  selected.value = integration
  attemptKind.value = ''
  analyticsPage.value = 1
  analyticsDialog.value?.showModal()
  loadAnalytics()
}

function changeKind(kind) {
  if (attemptKind.value === kind) return
  attemptKind.value = kind
  analyticsPage.value = 1
  loadAnalytics()
}

function changePage(page) {
  analyticsPage.value = page
  loadAnalytics()
}

async function loadAnalytics() {
  if (!selected.value) return
  const request = ++analyticsRequest
  analyticsLoading.value = true
  analyticsError.value = ''
  try {
    const response = await client('/api/v1/deeds-credentials/integrations/' + selected.value.id + '/analytics', {
      query: { ...(attemptKind.value ? { kind: attemptKind.value } : {}), page: analyticsPage.value, per_page: 25 },
    })
    if (request !== analyticsRequest) return
    summary.value = response.data.summary
    attempts.value = response.data.attempts
  } catch (exception) {
    if (request === analyticsRequest) analyticsError.value = exception?.data?.message ?? 'Could not load integration analytics.'
  } finally {
    if (request === analyticsRequest) analyticsLoading.value = false
  }
}

onMounted(load)
</script>
