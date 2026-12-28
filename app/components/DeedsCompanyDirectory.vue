<template>
  <section class="rounded-box border border-base-300 bg-base-100" aria-labelledby="directory-title">
    <div class="space-y-4 p-5">
      <h2 id="directory-title" class="text-lg font-semibold">Deeds companies</h2>
      <form class="flex flex-wrap items-end gap-3" @submit.prevent="apply">
        <label class="flex min-w-0 flex-[2_1_18rem] flex-col gap-1 text-sm">
          Company name or registration number
          <input v-model="search" class="input w-full" type="search" maxlength="255" placeholder="Enter a name or registration number" @search="clearSearch" />
        </label>
        <label class="flex min-w-0 flex-[1_1_11rem] flex-col gap-1 text-sm">
          Status
          <select v-model="status" class="select w-full" @change="apply">
            <option value="">All statuses</option>
            <option v-for="item in statuses" :key="item.label" :value="item.label">{{ item.label }}</option>
          </select>
        </label>
        <label class="flex min-w-0 flex-[1_1_12rem] flex-col gap-1 text-sm">
          Company type
          <select v-model="type" class="select w-full" @change="apply">
            <option value="">All types</option>
            <option v-for="item in types" :key="item.label" :value="item.label">{{ item.label }}</option>
          </select>
        </label>
        <label class="flex min-w-0 flex-[1_1_13rem] flex-col gap-1 text-sm">
          Directors and shareholders
          <select v-model="detailsSync" class="select w-full" @change="apply">
            <option value="">All sync states</option>
            <option value="unsynced">Not yet synced</option>
            <option value="synced">Synced</option>
            <option value="both">With both directors and shareholders</option>
          </select>
        </label>
        <div class="flex gap-1">
          <button type="submit" class="btn btn-primary"><Icon name="lucide:search" /> Search</button>
          <button type="button" class="btn btn-ghost" @click="reset">Reset</button>
        </div>
      </form>
      <div v-if="canEdit" class="space-y-3 border-t border-base-300 pt-4">
        <div class="flex flex-wrap items-center gap-3">
          <button class="btn btn-primary btn-sm h-auto min-h-9 py-2" type="button"
            :disabled="bulkRunning || checking || syncing || loading || !checked.length" @click="syncSelected">
            <Icon name="lucide:refresh-cw" :class="{ 'animate-spin': bulkRunning }" />
            {{ submitting ? 'Queuing…' : bulkRunning ? 'Background sync active' : 'Sync selected (' + format(checked.length) + ')' }}
          </button>
          <button v-if="bulkRunning && batch && !submitting" class="btn btn-sm" :disabled="stopping" @click="stopBulk">
            {{ stopping ? 'Stopping…' : 'Stop after current company' }}
          </button>
          <button v-else-if="checked.length && !submitting" class="btn btn-ghost btn-sm" @click="checked = []">Clear selection</button>
          <span class="text-sm text-base-content/70">
            {{ submitting ? 'Waiting for the server to confirm.' : bulkRunning ? 'You can leave this page. Return here to check progress.' : 'Select unsynced companies with unique registration numbers.' }}
          </span>
        </div>
        <div v-if="bulkError" class="alert alert-warning text-sm" role="alert">
          {{ bulkError }}
          <button class="btn btn-sm" @click="checkProgress">Check progress</button>
        </div>
        <div v-if="batch" class="space-y-2 rounded-lg bg-base-200/60 p-3 text-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong>My latest bulk sync · {{ statusLabel }}</strong>
              <p class="text-xs text-base-content/70">
                Started {{ syncDate.format(new Date(batch.created_at)) }} CAT
                <span v-if="batch.finished_at"> · Finished {{ syncDate.format(new Date(batch.finished_at)) }} CAT</span>
              </p>
            </div>
            <button v-if="!bulkRunning && batch.retry_ids.length" class="btn btn-sm btn-outline"
              :disabled="syncing || checking" @click="startBulk(batch.retry_ids)">
              Retry failed and remaining ({{ format(batch.retry_ids.length) }})
            </button>
          </div>
          <p role="status" class="tabular-nums">
            {{ batch.done }} of {{ batch.total }} processed · {{ batch.saved }} synced · {{ batch.skipped }} already synced · {{ batch.failures.length }} failed
          </p>
          <progress v-if="bulkRunning" class="progress progress-primary w-full" :value="batch.done" :max="batch.total" aria-label="Bulk sync progress" />
          <p v-if="batch.notice" role="alert">{{ batch.notice }}</p>
          <details v-if="batch.failures.length" class="rounded-lg bg-base-200 p-3">
            <summary class="cursor-pointer font-medium">View failed companies ({{ batch.failures.length }})</summary>
            <ul class="mt-2 max-h-48 space-y-2 overflow-y-auto">
              <li v-for="failure in batch.failures" :key="failure.id">
                <strong>{{ failure.name }} ({{ failure.reg_number }})</strong> — {{ failure.message }}
              </li>
            </ul>
          </details>
        </div>
      </div>
    </div>

    <div v-if="error" class="alert alert-error m-5" role="alert">
      {{ error }} <button class="btn btn-sm" @click="load(page)">Retry</button>
    </div>
    <div v-else-if="loading || !result" class="p-5 text-center" role="status">Loading companies…</div>
    <div v-else-if="!result.total" class="p-8 text-center" role="status">No companies match these filters.</div>
    <template v-else>
      <div class="overflow-x-auto">
        <table class="table table-sm">
          <thead class="bg-base-200">
            <tr>
              <th v-if="canEdit" class="w-10">
                <input type="checkbox" class="checkbox checkbox-sm checkbox-primary" aria-label="Select all eligible companies on this page"
                  :disabled="bulkRunning || !eligible.length" :checked="eligible.length > 0 && pageChecked === eligible.length"
                  :indeterminate="pageChecked > 0 && pageChecked < eligible.length" @change="togglePage($event.target.checked)" />
              </th>
              <th>Company name</th>
              <th>Registration number</th>
              <th>Status</th>
              <th>Company type</th>
              <th>Last details sync</th>
              <th class="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in result.data" :key="row.id" class="hover:bg-base-200/50">
              <td v-if="canEdit" :title="ineligibleReason(row)">
                <input type="checkbox" class="checkbox checkbox-sm checkbox-primary"
                  :aria-label="'Select ' + row.name + ' ' + (row.reg_number || '') + ' ' + ineligibleReason(row)"
                  :checked="checkedIds.has(row.id)" :disabled="bulkRunning || !!ineligibleReason(row)"
                  @change="toggleRow(row, $event.target.checked)" />
              </td>
              <td class="min-w-48 font-medium">{{ row.name }}</td>
              <td class="whitespace-nowrap">{{ row.reg_number || '—' }}</td>
              <td><span class="badge badge-sm whitespace-nowrap" :class="row.status === 'Registered' ? 'badge-success badge-soft' : 'badge-ghost'">{{ row.status }}</span></td>
              <td>{{ row.type }}</td>
              <td class="whitespace-nowrap">
                <time v-if="row.details_synced_at" :datetime="row.details_synced_at" class="tabular-nums">
                  {{ syncDate.format(new Date(row.details_synced_at)) }} CAT
                </time>
                <span v-else class="text-base-content/65">Not yet synced</span>
              </td>
              <td class="text-right">
                <button class="btn btn-sm btn-outline whitespace-nowrap" :aria-label="'View details for ' + row.name" @click="view(row)">View details</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 p-4 text-sm">
        <span aria-live="polite">{{ format(result.from) }}–{{ format(result.to) }} of {{ format(result.total) }}</span>
        <label class="flex items-center gap-2">
          Rows per page
          <select v-model.number="perPage" class="select select-sm w-20" @change="load(1)">
            <option v-for="size in [10, 25, 50, 100]" :key="size" :value="size">{{ size }}</option>
          </select>
        </label>
        <nav aria-label="Company pages" class="flex flex-wrap items-center gap-2">
          <button class="btn btn-sm" :disabled="page === 1" @click="load(page - 1)">Previous</button>
          <form class="flex items-center gap-1" @submit.prevent="load(jump)">
            <label>Page <input v-model.number="jump" type="number" required min="1" :max="result.last_page" class="input input-sm w-20" /></label>
            <span>of {{ format(result.last_page) }}</span>
            <button class="btn btn-sm btn-ghost">Go</button>
          </form>
          <button class="btn btn-sm" :disabled="page >= result.last_page" @click="load(page + 1)">Next</button>
        </nav>
      </footer>
    </template>

    <dialog ref="dialog" class="modal" aria-labelledby="company-title" @close="closeDetails">
      <div class="modal-box max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-7xl overflow-y-auto p-0">
        <header class="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-base-300 bg-base-100 px-4 py-4 sm:px-6">
          <div class="min-w-0">
            <h3 id="company-title" class="text-lg font-semibold wrap-anywhere">{{ selected?.name }}</h3>
            <p v-if="details?.reg_number" class="mt-1 text-sm text-base-content/65">{{ details.reg_number }}</p>
          </div>
          <button class="btn btn-circle btn-ghost btn-sm shrink-0" aria-label="Close company details" @click="dialog.close()"><Icon name="lucide:x" /></button>
        </header>
        <div class="px-4 pb-5 sm:px-6 sm:pb-6">
          <div v-if="detailError" role="alert" class="alert alert-error mt-4">{{ detailError }} <button class="btn btn-sm" @click="view(selected)">Retry</button></div>
          <p v-else-if="!details" role="status" class="py-8">Loading company details…</p>
          <template v-else>
            <div v-if="canEdit" class="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" class="btn btn-primary btn-sm h-auto min-h-9 py-2"
                :disabled="syncing || bulkRunning || !details.reg_number" @click="syncPeople">
                <Icon name="lucide:refresh-cw" :class="{ 'animate-spin': syncing }" />
                {{ syncing ? 'Syncing…' : details.details_synced_at ? 'Refresh directors and shareholders' : 'Sync directors and shareholders' }}
              </button>
              <span v-if="!details.reg_number" class="text-sm text-base-content/70">A registration number is required.</span>
              <span v-else-if="syncMessage" class="text-sm text-success" role="status">{{ syncMessage }}</span>
              <span v-if="syncError" class="text-sm text-error" role="alert">{{ syncError }}</span>
            </div>
            <DeedsCompanyPeople :company="details" />
            <section v-for="group in fields" :key="group.title" class="mt-5 border-t border-base-300 pt-4">
              <h4 class="mb-3 font-semibold">{{ group.title }}</h4>
              <dl class="grid gap-3 text-sm sm:grid-cols-2">
                <div v-for="(label, key) in group.items" :key="key">
                  <dt class="text-base-content/65">{{ label }}</dt>
                  <dd class="break-words font-medium">{{ display(details[key]) }}</dd>
                </div>
              </dl>
            </section>
          </template>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>
  </section>
</template>

<script setup>
defineProps({ statuses: { type: Array, required: true }, types: { type: Array, required: true } })
const emit = defineEmits(['synced'])
const { canEdit } = useCheckPermission('deeds-credentials')
const client = useSanctumClient()
const base = '/api/v1/deeds-credentials/companies'
const format = new Intl.NumberFormat('en-GB').format
const search = ref('')
const status = ref('')
const type = ref('')
const detailsSync = ref('')
const syncDate = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Harare', dateStyle: 'medium', timeStyle: 'medium',
})
const page = ref(1)
const jump = ref(1)
const perPage = ref(25)
const result = ref(null)
const loading = ref(false)
const error = ref('')
const dialog = ref(null)
const selected = ref(null)
const details = ref(null)
const detailError = ref('')
const syncing = ref(false)
const syncMessage = ref('')
const syncError = ref('')
let appliedSearch = ''
let listRequest = 0
let detailRequest = 0
const checked = ref([])
const checkedIds = computed(() => new Set(checked.value.map(row => row.id)))
const eligible = computed(() => (result.value?.data || []).filter(row => !ineligibleReason(row)))
const pageChecked = computed(() => eligible.value.filter(row => checkedIds.value.has(row.id)).length)
const batch = ref(null)
const submitting = ref(false)
const checking = ref(false)
const stopPending = ref(false)
const bulkError = ref('')
const bulkRunning = computed(() => submitting.value || ['queued', 'running', 'stopping'].includes(batch.value?.status))
const stopping = computed(() => stopPending.value || batch.value?.status === 'stopping')
const statusLabel = computed(() => ({
  queued: batch.value?.done ? 'In progress' : 'Queued',
  running: 'In progress',
  stopping: 'Stopping',
  completed: 'Completed',
  stopped: 'Stopped',
  failed: 'Failed',
})[batch.value?.status])
const bulkUrl = base + '/bulk-sync'
let pollTimer
let progressRequest = 0
let disposed = false

onBeforeUnmount(() => {
  disposed = true
  clearTimeout(pollTimer)
  progressRequest++
})

function ineligibleReason(row) {
  if (row.details_synced_at) return 'Already synced'
  if (!row.reg_number) return 'Missing registration number'
  if (row.duplicate_number) return 'Duplicate registration number'
  return ''
}

function toggleRow(row, enabled) {
  if (bulkRunning.value || !canEdit.value || ineligibleReason(row)) return
  if (!enabled) checked.value = checked.value.filter(item => item.id !== row.id)
  else if (!checkedIds.value.has(row.id)) checked.value.push(row)
}

function togglePage(enabled) {
  if (bulkRunning.value || !canEdit.value) return
  const pageIds = new Set(eligible.value.map(row => row.id))
  checked.value = checked.value.filter(row => !pageIds.has(row.id))
  if (enabled) checked.value.push(...eligible.value)
}

function scheduleCheck(delay = 3000) {
  clearTimeout(pollTimer)
  if (!disposed && canEdit.value) pollTimer = setTimeout(checkProgress, delay)
}

function showProgress(next) {
  const previous = batch.value
  batch.value = next
  if (!next) return
  if (!next.finished_at) {
    scheduleCheck()
  } else if (previous?.id === next.id && !previous.finished_at) {
    emit('synced')
    load(page.value)
  }
}

async function checkProgress() {
  if (disposed || !canEdit.value || submitting.value || stopPending.value) return
  const request = ++progressRequest
  clearTimeout(pollTimer)
  checking.value = true
  try {
    const response = await client(bulkUrl, { retry: 0 })
    if (request !== progressRequest) return
    bulkError.value = ''
    showProgress(response.data)
  } catch {
    if (request !== progressRequest) return
    bulkError.value = 'Could not check progress. Retrying automatically.'
    scheduleCheck(10000)
  } finally {
    if (request === progressRequest) checking.value = false
  }
}

function syncSelected() {
  return startBulk(checked.value.filter(row => !ineligibleReason(row)).map(row => row.id))
}

async function startBulk(ids) {
  if (!canEdit.value || bulkRunning.value || checking.value || syncing.value || !ids.length) return
  clearTimeout(pollTimer)
  submitting.value = true
  bulkError.value = ''
  try {
    const response = await client(bulkUrl, {
      method: 'POST', body: { company_ids: ids }, retry: 0,
    })
    if (disposed) return
    if (!response?.data?.id) throw new Error()
    checked.value = []
    showProgress(response.data)
  } catch (err) {
    bulkError.value = err?.data?.message || 'Could not confirm the sync. Check progress before retrying.'
    if (!err?.response || err.response.status === 409) scheduleCheck(1000)
  } finally {
    submitting.value = false
  }
}

async function stopBulk() {
  if (!canEdit.value || !batch.value || !bulkRunning.value || stopping.value || submitting.value) return
  clearTimeout(pollTimer)
  progressRequest++
  checking.value = false
  stopPending.value = true
  try {
    const response = await client(bulkUrl + '/' + batch.value.id + '/stop', { method: 'POST', retry: 0 })
    if (disposed) return
    bulkError.value = ''
    showProgress(response.data)
  } catch {
    bulkError.value = 'Could not confirm the stop request. Checking progress again.'
    scheduleCheck()
  } finally {
    stopPending.value = false
  }
}

const fields = [
  { title: 'Registration', items: {
    reg_number: 'Registration number', status: 'Status', type: 'Company type', tradingName: 'Trading name',
    application_ref: 'Application reference', search_ref: 'Search reference', date_Of_Application: 'Application date',
    date_Of_Incoperation: 'Incorporation date', dateOfApproval: 'Approval date', office: 'Registry office',
    isReregistered: 'Re-registered', annualReturnDue: 'Annual return due',
  } },
  { title: 'Contact and address', items: {
    registered_Address: 'Registered address', postalAddress: 'Postal address', city: 'City', country: 'Country',
    email: 'Email', telephone: 'Telephone', mobileNumber: 'Mobile number',
  } },
  { title: 'Registry summary', items: {
    no_Of_Directors: 'Reported director count', athorised_Share: 'Authorised shares', issued_Share: 'Issued shares',
  } },
]

function display(value) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  return value == null || value === '' || value === 'NULL' ? '—' : value
}

function apply() {
  checked.value = []
  appliedSearch = search.value.trim()
  return load(1)
}

function clearSearch() {
  if (!search.value && appliedSearch) apply()
}

function reset() {
  detailsSync.value = ''
  search.value = status.value = type.value = ''
  return apply()
}

async function load(target) {
  const request = ++listRequest
  loading.value = true
  error.value = ''
  page.value = target
  try {
    const response = await client(base + '/list', { query: {
      search: appliedSearch || undefined, status: status.value || undefined, type: type.value || undefined,
      page: target, per_page: perPage.value,
      ...(detailsSync.value === 'both' ? { with_both: 1 } : detailsSync.value ? { details_sync: detailsSync.value } : {}),
    } })
    if (request !== listRequest) return
    if (!response?.data?.data) throw new Error()
    if (target > response.data.last_page && response.data.last_page > 0) return load(response.data.last_page)
    result.value = response.data
    const unavailable = new Set(result.value.data.filter(ineligibleReason).map(row => row.id))
    checked.value = checked.value.filter(row => !unavailable.has(row.id))
    jump.value = page.value = result.value.current_page
  } catch {
    if (request === listRequest) error.value = 'Could not load companies.'
  } finally {
    if (request === listRequest) loading.value = false
  }
}

async function view(row) {
  const request = ++detailRequest
  syncing.value = false
  syncError.value = syncMessage.value = ''
  selected.value = row
  details.value = null
  detailError.value = ''
  if (!dialog.value.open) dialog.value.showModal()
  try {
    const response = await client(base + '/' + row.id)
    if (!response?.data) throw new Error()
    if (request === detailRequest) details.value = response.data
  } catch {
    if (request === detailRequest) detailError.value = 'Could not load company details.'
  }
}

async function syncPeople() {
  if (!canEdit.value || syncing.value || !details.value?.reg_number) return
  const request = detailRequest
  const id = details.value.id
  syncing.value = true
  syncError.value = syncMessage.value = ''
  try {
    const response = await client(base + '/' + id + '/sync', { method: 'POST' })
    if (response?.data?.id !== id) throw new Error()
    checked.value = checked.value.filter(row => row.id !== id)
    emit('synced')
    if (detailsSync.value) {
      load(page.value)
    } else {
      const row = result.value?.data.find(item => item.id === id)
      if (row) row.details_synced_at = response.data.details_synced_at
    }
    if (request !== detailRequest) return
    details.value = response.data
    syncMessage.value = 'Directors and shareholders synced.'
  } catch (error) {
    if (request === detailRequest) {
      syncError.value = error?.data?.message || 'Could not sync company details. Try again.'
    }
  } finally {
    if (request === detailRequest) syncing.value = false
  }
}

function closeDetails() {
  detailRequest++
  selected.value = details.value = null
}

onMounted(() => Promise.all([load(1), checkProgress()]))
</script>
