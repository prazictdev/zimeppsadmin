<template>
  <main class="space-y-5">
    <NuxtLink to="/crm-sync" class="inline-flex items-center gap-1 text-sm text-primary hover:underline">
      <Icon name="lucide:arrow-left" /> CRM synchronization
    </NuxtLink>
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold">Customer reconciliation</h1>
        <p class="mt-1 text-sm text-base-content/65">Verify a CRM customer link to sync its eligible opening credits automatically.</p>
      </div>
      <NuxtLink to="/crm-sync?tab=incoming-credits" class="btn btn-outline btn-sm"><Icon name="lucide:arrow-down-to-line" /> Incoming credits</NuxtLink>
    </header>
    <div v-if="!canAccess" class="alert alert-error" role="alert">CRM access is required.</div>
    <template v-else>
      <div v-if="notice" class="alert alert-success" role="status"><Icon name="lucide:check-circle" /> {{ notice }}</div>
      <section class="overflow-hidden rounded-box border border-base-300 bg-base-100">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-base-200 p-4">
          <div class="flex flex-wrap gap-1">
            <button v-for="(label, key) in filters" :key="key" class="btn btn-sm" :class="filter === key ? 'btn-primary' : 'btn-ghost'"
              :aria-pressed="filter === key" @click="filter = key; load(1)">{{ label }}</button>
          </div>
          <form class="flex gap-2" @submit.prevent="load(1)">
            <label class="input input-sm w-full sm:w-72"><Icon name="lucide:search" />
              <input v-model.trim="search" aria-label="Search companies" placeholder="Company or registration number" type="search" />
            </label>
            <button class="btn btn-sm btn-outline">Search</button>
          </form>
        </div>
        <div v-if="listError" class="alert alert-error m-4" role="alert">{{ listError }} <button class="btn btn-sm" @click="load(page)">Retry</button></div>
        <div v-else-if="loading" class="space-y-3 p-5"><div v-for="i in 5" :key="i" class="skeleton h-12" /></div>
        <p v-else-if="!rows.length" class="p-12 text-center text-base-content/60">No companies match these filters.</p>
        <div v-else class="overflow-x-auto">
          <table class="table">
            <thead class="bg-base-200/40"><tr><th>ZEPPS company</th><th>CRM customer</th><th>Match status</th><th class="text-right">Review</th></tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id" class="hover:bg-base-200/30">
                <td class="min-w-52 max-w-sm"><p class="font-medium">{{ row.name }}</p>
                  <p class="mt-1 text-xs text-base-content/65">{{ row.regnumber || 'No number' }} · {{ roles(row) }}</p>
                </td>
                <td class="max-w-xs">
                  <template v-if="row.mapping">{{ row.mapping.crm_name }}
                    <p class="mt-1 text-xs text-base-content/65">{{ row.mapping.crm_regnumber }} · {{ row.mapping.crm_customer_type }}</p>
                  </template>
                  <span v-else class="text-base-content/45">Unlinked</span>
                </td>
                <td><span class="badge badge-sm whitespace-nowrap" :class="tone(row)">{{ filters[row.mapping?.status || 'UNMATCHED'] }}</span>
                  <p v-if="row.mapping?.queued_credits" class="mt-1 text-xs">{{ row.mapping.queued_credits }} credits requested</p>
                </td>
                <td class="text-right"><button class="btn btn-sm whitespace-nowrap" :class="row.mapping ? 'btn-outline' : 'btn-soft btn-primary'" @click="open(row)">
                  {{ row.mapping ? 'Review' : 'Find match' }} <Icon name="lucide:chevron-right" /></button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 p-4 text-sm">
          <span>{{ total }} companies · Page {{ page }} of {{ last }}</span>
          <div class="join"><button class="btn btn-sm join-item" :disabled="page <= 1 || loading" @click="load(page-1)">Previous</button>
            <button class="btn btn-sm join-item" :disabled="page >= last || loading" @click="load(page+1)">Next</button></div>
        </footer>
      </section>
    </template>

    <dialog ref="dialog" class="modal" aria-labelledby="review-title" @cancel="cancel" @close="clearReview">
      <section v-if="company" class="modal-box w-11/12 max-w-3xl space-y-4">
        <header class="flex items-center justify-between">
          <h2 id="review-title" class="text-lg font-semibold">{{ verified ? 'Verified customer' : company.mapping ? 'Review pending match' : 'Find a CRM customer' }}</h2>
          <button class="btn btn-circle btn-sm btn-ghost" aria-label="Close" :disabled="saving" @click="dialog.close()"><Icon name="lucide:x" /></button>
        </header>
        <div class="grid gap-4 rounded-box bg-base-200/60 p-4 text-sm sm:grid-cols-2">
          <div>
            <p class="mb-1 text-xs text-base-content/60">ZEPPS company #{{ company.id }}</p>
            <p class="font-semibold">{{ company.name }}</p>
            <p class="mt-1 font-mono text-xs">{{ company.regnumber }}</p><p>{{ roles(company) }}</p>
          </div>
          <div v-if="reviewCustomer">
            <p class="mb-1 text-xs text-base-content/60">CRM customer #{{ reviewCustomer.id }}</p>
            <p class="font-semibold">{{ reviewCustomer.name }}</p>
            <p class="mt-1 font-mono text-xs">{{ reviewCustomer.regnumber || 'No registration number' }}</p>
            <p>{{ reviewCustomer.type }}</p>
            <p v-if="selectedCandidate?.match_reason === 'latest_invoice'" class="mt-1 text-xs text-primary">Recommended by latest invoice</p>
          </div>
        </div>
        <p v-if="verified" class="text-xs text-base-content/60">Verified by user #{{ company.mapping.verified_by }} on {{ new Date(company.mapping.verified_at).toLocaleString() }} · {{ company.mapping.queued_credits }} credits requested</p>
        <form v-if="!company.mapping && !preview" class="flex gap-2" @submit.prevent="find">
          <label class="input w-full"><Icon name="lucide:search" />
            <input v-model.trim="term" type="search" minlength="2" aria-label="Search CRM" placeholder="CRM name, customer ID or registration number" />
          </label>
          <button class="btn btn-primary" :disabled="busy">Search</button>
        </form>
        <div v-if="error" class="alert alert-error text-sm" role="alert">{{ error }}
          <button class="btn btn-sm" :disabled="busy || saving" @click="refreshReview">Refresh</button>
        </div>
        <div v-if="busy" class="flex items-center justify-center gap-3 p-10 text-sm" role="status"><span class="loading loading-spinner" /> {{ selectedCustomerId ? 'Loading customer preview…' : 'Checking CRM…' }}</div>
        <template v-else-if="preview">
          <div v-if="preview.blocked" class="alert alert-warning text-sm">{{ preview.blocked }}</div>
          <div v-else-if="preview.ambiguous" class="alert alert-warning text-sm">CRM records share this registration number. Confirm the customer ID above. Opening credits will be imported from that record only.</div>
          <div v-if="preview.conflicts?.length" class="alert alert-warning text-sm">This CRM number also appears on other ZEPPS records. Check {{ preview.conflicts.join(', ') }} before proceeding.</div>
          <section class="rounded-box border border-base-300">
            <h3 class="px-4 pt-4 text-sm font-semibold">Opening credits available for import</h3>
            <table v-if="preview.balances?.length" class="table table-sm mt-2">
              <thead><tr><th>Wallet</th><th>Credits</th><th class="text-right">Remaining balance</th></tr></thead>
              <tbody><tr v-for="b in preview.balances" :key="b.currency+b.type">
                <td>{{ b.type }}</td><td>{{ b.count }}</td><td class="text-right font-semibold tabular-nums">{{ b.currency }} {{ money(b.amount) }}</td>
              </tr></tbody>
            </table>
            <p v-else class="p-4 text-sm text-base-content/60">No eligible opening credits.</p>
            <p class="border-t border-base-200 p-3 text-xs text-base-content/60">Amounts exclude prior spending, balance-forward entries and credits already sent. {{ preview.excluded }} additional records require review.</p>
          </section>
          <p v-if="preview.import_blocked" class="alert alert-warning text-sm">{{ preview.import_blocked }}</p>
          <label v-if="canEdit && !preview.blocked && (!verified || (preview.eligible && !preview.import_blocked))" class="flex items-start gap-3 text-sm">
            <input v-model="confirmed" class="checkbox checkbox-primary checkbox-sm" type="checkbox" :disabled="saving" />
            <span>{{ verified ? 'I approve requesting the listed credits again.' : 'I verified both records belong to the same organisation. ZePPs will adopt the CRM registration number and sync eligible opening credits.' }}</span>
          </label>
        </template>
        <template v-else-if="!company.mapping && !error">
          <p class="text-sm text-base-content/65">{{ candidates.length ? 'Select a candidate to preview its balances.' : 'No suggestions found. Try a shorter name or registration number.' }}</p>
          <div class="divide-y divide-base-200">
            <button v-for="candidate in candidates" :key="candidate.id" type="button" class="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-base-200/60" @click="inspect(candidate.id)">
              <div class="flex-1 text-sm"><p class="font-medium">{{ candidate.name }}</p>
                <p class="mt-1 text-xs text-base-content/65">{{ candidate.regnumber }} · {{ candidate.type }} · #{{ candidate.id }}</p>
                <p v-if="candidate.latest_invoice_at" class="mt-1 text-xs text-base-content/65">Latest invoice {{ candidate.latest_invoice_at.slice(0, 10) }}</p>
              </div>
              <span v-if="candidate.recommended" class="badge badge-soft badge-success">{{ candidate.match_reason === 'latest_invoice' ? 'Most recent invoice' : 'Recommended' }}</span>
              <span v-else class="text-xs" :class="candidate.role_matches ? 'text-primary' : 'text-base-content/60'">{{ !candidate.role_matches ? 'Role mismatch' : candidate.same_name ? 'Same name' : candidate.same_number ? 'Same number' : 'Possible match' }}</span>
              <Icon name="lucide:chevron-right" />
            </button>
          </div>
        </template>
        <footer class="flex flex-wrap items-center justify-end gap-2 border-t border-base-200 pt-4">
          <button v-if="!company.mapping && selectedCustomerId" class="btn btn-ghost btn-sm mr-auto" :disabled="saving || busy" @click="backToCandidates">Back to results</button>
          <button v-if="company.mapping && !verified && canEdit && company.mapping.previous_zepps_regnumber == null" class="btn btn-ghost btn-sm mr-auto text-error" :disabled="saving || busy" @click="submit('discard')">Discard match</button>
          <button class="btn btn-sm" :disabled="saving" @click="dialog.close()">Close</button>
          <button v-if="canAutoMatch && (!preview || preview.blocked)"
            class="btn btn-primary btn-sm" :disabled="saving || busy || !!error" @click="submit('auto_match')">
            <span v-if="saving" class="loading loading-spinner loading-xs" />
            Auto-match for review
          </button>
          <button v-if="canEdit && preview && !preview.blocked && (!verified || (preview.eligible && !preview.import_blocked))" class="btn btn-primary btn-sm"
            :disabled="saving || !!error || !confirmed" @click="submit(verified ? 'import' : company.mapping ? 'verify' : 'link')">
            <span v-if="saving" class="loading loading-spinner loading-xs" />
            {{ verified ? 'Retry credit import' : company.mapping ? 'Verify customer' : 'Link selected customer' }}
          </button>
        </footer>
      </section>
    </dialog>
  </main>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Customer reconciliation' })
const { canAccess, canEdit } = useCheckPermission('crm-sync')
const client = useSanctumClient()
const base = '/api/v1/crm-reconciliation'
const filters = { ALL: 'All', UNMATCHED: 'Unmatched', PENDING_REVIEW: 'Pending review', VERIFIED: 'Verified' }
const filter = ref('ALL'), search = ref(''), page = ref(1), last = ref(1), total = ref(0)
const rows = ref([]), loading = ref(false), listError = ref(''), notice = ref('')
const dialog = ref(null), company = ref(null), candidates = ref([]), preview = ref(null)
const selectedCustomerId = ref(null)
const term = ref(''), busy = ref(false), saving = ref(false), error = ref(''), confirmed = ref(false)
const verified = computed(() => company.value?.mapping?.status === 'VERIFIED')
const recommended = computed(() => candidates.value.find(candidate => candidate.recommended))
const selectedCandidate = computed(() => candidates.value.find(candidate => candidate.id === selectedCustomerId.value))
const canAutoMatch = computed(() => canEdit.value && !company.value?.mapping && !term.value && recommended.value
  && (selectedCustomerId.value === null || selectedCandidate.value?.recommended) && (!preview.value?.blocked || preview.value.ambiguous))
const reviewCustomer = computed(() => {
  const mapping = company.value?.mapping
  return preview.value?.customer ?? selectedCandidate.value ?? (mapping && {
    id: mapping.crm_customer_id, name: mapping.crm_name, regnumber: mapping.crm_regnumber, type: mapping.crm_customer_type,
  })
})
const roles = row => row.roles.join(' · ') || 'No account type'
const money = amount => Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const tone = row => ({ VERIFIED: 'badge-success', PENDING_REVIEW: 'badge-warning' })[row.mapping?.status] || 'badge-ghost'
let listSeq = 0, reviewSeq = 0

async function load(next) {
  if (!canAccess.value) return
  const id = ++listSeq
  loading.value = true
  listError.value = ''
  try {
    const { data } = await client(base, { query: { search: search.value, page: next, status: filter.value === 'ALL' ? undefined : filter.value } })
    if (id !== listSeq) return
    if (!data.data.length && next > 1) return load(next - 1)
    rows.value = data.data
    total.value = data.total
    last.value = data.last_page
    page.value = next
  } catch (e) {
    if (id === listSeq) listError.value = e.data?.message || 'Unable to load companies.'
  } finally { if (id === listSeq) loading.value = false }
}
function open(row) {
  company.value = row
  notice.value = ''
  dialog.value.showModal()
  refreshReview()
}
function cancel(event) { if (saving.value) event.preventDefault() }
function clearReview() {
  reviewSeq++
  company.value = null
  preview.value = null
  candidates.value = []
  selectedCustomerId.value = null
  busy.value = false
  term.value = ''
  error.value = ''
  confirmed.value = false
}
function refreshReview() {
  if (company.value.mapping) return inspect(company.value.mapping.crm_customer_id)
  if (selectedCustomerId.value) return inspect(selectedCustomerId.value)
  return find()
}
function backToCandidates() {
  selectedCustomerId.value = null
  preview.value = null
  error.value = ''
}
function find() {
  backToCandidates()
  return read('candidates', { search: term.value || undefined })
}
function inspect(id) {
  selectedCustomerId.value = id
  return read('preview/' + id)
}
async function read(path, query) {
  const id = ++reviewSeq
  busy.value = true
  confirmed.value = false
  preview.value = null
  error.value = ''
  try {
    const { data } = await client(base + '/' + company.value.id + '/' + path, { query })
    if (id !== reviewSeq) return
    if (path === 'candidates') {
      candidates.value = data
    } else if (String(data?.customer?.id) === String(selectedCustomerId.value)) {
      preview.value = data
    } else {
      error.value = 'CRM did not return the selected customer. Refresh to try again.'
    }
  } catch (e) {
    if (id === reviewSeq) error.value = e.data?.message || (selectedCustomerId.value ? 'Unable to load the CRM customer preview.' : 'CRM is unavailable. Try again later.')
  } finally { if (id === reviewSeq) busy.value = false }
}
async function submit(action) {
  if (saving.value || !canEdit.value || (['link', 'verify', 'import'].includes(action) && !confirmed.value)) return
  saving.value = true
  error.value = ''
  try {
    const customerId = action === 'auto_match'
      ? recommended.value?.id
      : preview.value?.customer.id || company.value.mapping?.crm_customer_id
    const { data } = await client(base + '/' + company.value.id, { method: 'POST', body: {
      action, mapping_id: company.value.mapping?.id, customer_id: customerId,
      snapshot: preview.value?.snapshot, confirmed: confirmed.value,
    } })
    notice.value = data.message
    dialog.value.close()
    await load(page.value)
  } catch (e) {
    error.value = e.data?.message || 'Unable to save the review.'
    confirmed.value = false
  } finally { saving.value = false }
}
onMounted(() => load(1))
</script>
