<template>
  <div class="space-y-5 p-5" :aria-busy="busy">
    <header class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <div class="flex items-center gap-2">
          <h2 class="font-semibold">Cutover readiness</h2>
          <span class="badge badge-sm badge-ghost"><Icon name="lucide:eye" /> Read only</span>
        </div>
        <p class="mt-1 text-sm text-base-content/65">Compare ZEPPS with CRM. This check cannot retry payments, change balances or switch systems.</p>
      </div>
      <button type="button" class="btn btn-primary btn-sm" :disabled="busy" @click="analyse">
        <span v-if="busy" class="loading loading-spinner loading-xs" />
        <Icon v-else name="lucide:scan-search" />
        {{ busy ? 'Comparing records…' : report ? 'Run again' : 'Run analysis' }}
      </button>
    </header>

    <div v-if="error" role="alert" class="alert alert-error alert-soft">{{ error }}</div>
    <div v-else-if="!report" role="status" class="rounded-lg border border-dashed border-base-300 p-8 text-center text-sm text-base-content/70">
      {{ busy ? 'Checking customer links, invoices, payments, wallets and queues…' : 'Run an analysis to identify outstanding work before moving to CRM.' }}
    </div>
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4"
        :class="blocked ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-emerald-300 bg-emerald-50 text-emerald-950'" role="status">
        <div>
          <p class="font-semibold">{{ blocked ? 'Cutover blocked' : 'No blockers found in these checks' }}</p>
          <p class="text-sm">{{ report.issues.length.toLocaleString() }} findings · {{ matched.toLocaleString() }} checks matched</p>
        </div>
        <time class="text-xs" :datetime="report.started_at">Started {{ new Date(report.started_at).toLocaleString() }}</time>
      </div>
      <div class="overflow-x-auto rounded-lg border border-base-300">
        <table class="table table-sm">
          <thead class="bg-base-200/50"><tr><th>Stage</th><th class="text-right">Checks</th><th class="text-right">Matched</th><th class="text-right">Pending</th><th class="text-right">Conflicts</th><th class="text-right">Findings</th></tr></thead>
          <tbody>
            <tr v-for="item in report.stages" :key="item.key" :class="{ 'bg-primary/5': stage === item.key }">
              <th scope="row">{{ item.label }}</th>
              <td class="text-right tabular-nums">{{ item.total }}</td>
              <td class="text-right tabular-nums">{{ item.matched }}</td>
              <td class="text-right tabular-nums" :class="{ 'text-amber-700 font-semibold': item.pending }">{{ item.pending }}</td>
              <td class="text-right tabular-nums" :class="{ 'text-error font-semibold': item.conflict }">{{ item.conflict }}</td>
              <td class="text-right">
                <button v-if="item.pending || item.conflict" class="btn btn-xs btn-outline" type="button" :aria-label="'Review ' + item.label" @click="review(item.key)">Review</button>
                <span v-else class="text-xs text-base-content/60">{{ item.total ? 'Matched' : 'No records' }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="text-xs text-base-content/65">Checks include unmatched CRM records and grouped queue findings. Differences can reflect backup dates or activity during the scan. Verify both systems at the same cutoff before deployment.</p>
      <section v-if="report.issues.length" class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="mr-auto font-semibold">Findings ({{ filtered.length }})</h3>
          <select v-model="stage" aria-label="Filter stage" class="select select-sm w-auto">
            <option value="">All stages</option><option v-for="item in report.stages" :key="item.key" :value="item.key">{{ item.label }}</option>
          </select>
          <select v-model="status" aria-label="Filter finding type" class="select select-sm w-auto">
            <option value="">All findings</option><option value="conflict">Conflicts</option><option value="pending">Pending</option>
          </select>
          <input v-model.trim="search" type="search" aria-label="Search findings" class="input input-sm w-full sm:w-60" placeholder="Search reference or reason" />
        </div>
        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead><tr><th>Stage</th><th>Reference</th><th>Status</th><th>Reason</th></tr></thead>
            <tbody>
              <tr v-for="(row, i) in visible" :key="i">
                <td>{{ labels[row.stage] }}</td><td class="break-words">{{ row.reference }}</td>
                <td><span class="badge badge-soft badge-sm capitalize" :class="row.status === 'pending' ? 'badge-warning' : 'badge-error'">{{ row.status }}</span></td>
                <td>{{ row.reason }}
                  <button v-if="targets[row.stage]" type="button" class="btn btn-xs btn-outline ml-2" @click="inspect(row)">Open records</button>
                </td>
              </tr>
              <tr v-if="!visible.length"><td colspan="4" class="p-5 text-center">No findings match these filters.</td></tr>
            </tbody>
          </table>
        </div>
        <div v-if="filtered.length > 20" class="flex items-center justify-end gap-3 text-sm">
          <button type="button" class="btn btn-sm" :disabled="page === 1" @click="page--">Previous</button>
          Page {{ page }} of {{ Math.ceil(filtered.length / 20) }}
          <button type="button" class="btn btn-sm" :disabled="page * 20 >= filtered.length" @click="page++">Next</button>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
const emit = defineEmits(['inspect'])
const targets = { customers: 'customers', invoices: 'invoices', payments: 'online-payments', banks: 'bank-transactions',
  reservations: 'wallet-reservations', credits: 'suspenses', uses: 'suspenses', balances: 'wallet-reconciliation', jobs: 'failures' }
function inspect(row) {
  const parts = row.reference.split(' · ')
  const term = { customers: parts.at(-1), invoices: parts[0], payments: parts.at(-1), banks: parts[0], credits: parts.at(-1) }[row.stage]
  emit('inspect', targets[row.stage], null, row.reference.startsWith('CRM #') ? '' : term || '')
}
const client = useSanctumClient()
const busy = ref(false)
const report = ref(null)
const error = ref('')
const stage = ref('')
const status = ref('')
const search = ref('')
const page = ref(1)
const blocked = computed(() => report.value?.status !== 'clear' || report.value.issues.length > 0)
const matched = computed(() => report.value.stages.reduce((total, item) => total + item.matched, 0))
const labels = computed(() => Object.fromEntries(report.value.stages.map(item => [item.key, item.label])))
const filtered = computed(() => (report.value?.issues || []).filter(row =>
  (!stage.value || row.stage === stage.value) && (!status.value || row.status === status.value) &&
  (row.reference + ' ' + row.reason).toLowerCase().includes(search.value.toLowerCase())))
const visible = computed(() => filtered.value.slice((page.value - 1) * 20, page.value * 20))
watch([stage, status, search], () => { page.value = 1 })
function review(key) {
  stage.value = key
  status.value = ''
  search.value = ''
  page.value = 1
}
async function analyse() {
  if (busy.value) return
  busy.value = true
  report.value = null
  error.value = ''
  review('')
  try {
    const { data } = await client('/api/v1/crm-sync/cutover-readiness', { method: 'GET', retry: 0 })
    if (!['clear', 'blocked'].includes(data?.status) || !data.stages?.length || !Array.isArray(data.issues)) {
      error.value = data?.message || 'Analysis incomplete. Check the CRM connection and run again.'
      return
    }
    report.value = data
  } catch {
    error.value = 'Analysis incomplete. Check your permissions and the API connection, then run again.'
  } finally {
    busy.value = false
  }
}
</script>
