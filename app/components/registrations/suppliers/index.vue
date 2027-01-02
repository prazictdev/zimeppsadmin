<template>
  <section class="mt-3 space-y-3">
    <header class="overflow-hidden rounded-xl border border-base-300 bg-base-100 shadow-sm">
      <div class="flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon name="lucide:building-2" class="h-5 w-5" /></span>
          <div class="min-w-0">
            <div class="flex items-center gap-2"><h1 class="truncate text-lg font-bold">Supplier registration verification</h1><span class="badge badge-neutral badge-sm">{{ store.pagination?.total ?? 0 }}</span></div>
            <p class="text-xs text-base-content/50">Select a status to filter suppliers across all pages.</p>
          </div>
        </div>
        <div class="flex flex-col gap-2 sm:flex-row">
          <label class="input input-sm border-base-300 bg-base-100"><Icon name="lucide:search" class="h-4 w-4 text-base-content/40" /><input v-model.trim="search" type="search" maxlength="150" aria-label="Search suppliers" class="w-52 placeholder:text-base-content/35" placeholder="Search supplier or invoice" /></label>
          <select aria-label="Registration year" v-model="year" class="select select-sm border-base-300 bg-base-100" @change="loadPage(1)"><option v-for="option in yearOptions" :key="option" :value="option">{{ option }}</option></select>
          <button class="btn btn-outline btn-sm border-base-300" :disabled="store.loading" @click="loadPage(currentPage)"><span v-if="store.loading" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:refresh-cw" class="h-4 w-4" />Refresh</button>
        </div>
      </div>
      <div role="group" aria-label="Filter suppliers by status" class="grid grid-cols-2 gap-2 border-t border-base-200 p-3 sm:grid-cols-4 xl:grid-cols-7">
        <button v-for="stat in statistics" :key="stat.key" type="button"
          class="rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary"
          :class="filter === stat.key ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary' : 'border-base-300 hover:border-primary/60 hover:bg-base-200/60'"
          :aria-pressed="filter === stat.key" @click="selectFilter(stat.key)">
          <span class="flex items-center justify-between gap-2">
            <strong class="text-2xl leading-tight tabular-nums">{{ store.pagination?.statistics?.[stat.key]?.toLocaleString() ?? '\u2014' }}</strong>
            <Icon :name="stat.icon" :class="['size-5 shrink-0', stat.color]" />
          </span>
          <span class="mt-1 block text-xs font-semibold">{{ stat.label }}</span>
        </button>
      </div>
    </header>

    <div class="overflow-hidden rounded-xl border border-base-300 bg-base-100 shadow-sm">
      <div class="flex items-center justify-between border-b border-base-200 px-4 py-2.5">
        <div><h2 class="text-sm font-bold">{{ activeStat.label }}</h2><p class="text-[0.68rem] text-base-content/45">{{ filter === 'profile_updates' && year !== currentYear ? 'Select the current year to review outstanding profile updates.' : activeStat.description }}</p></div>
        <span class="text-xs text-base-content/45">{{ sortedItems.length }} of {{ store.pagination?.total ?? 0 }} suppliers</span>
      </div>
      <div v-if="store.loading" class="grid min-h-64 place-items-center"><div class="text-center"><span class="loading loading-spinner loading-lg text-primary" /><p class="mt-3 text-sm text-base-content/50">Loading registrations…</p></div></div>
      <div v-else class="overflow-x-auto">
        <table class="table table-xs min-w-[1050px]">
          <thead><tr class="border-base-200 bg-base-200/40 text-[0.68rem] uppercase tracking-wide text-base-content/55">
            <th><button class="flex items-center gap-1" @click="setSort('company_name')">Supplier <SortIcon column="company_name" /></button></th>
            <th><button class="flex items-center gap-1" @click="setSort('supplier_group')">Classification <SortIcon column="supplier_group" /></button></th>
            <th v-if="filter === 'profile_updates'">Last updated</th>
            <th v-else><button class="flex items-center gap-1" @click="setSort('invoice_number')">Payment <SortIcon column="invoice_number" /></button></th>
            <th><button class="flex items-center gap-1" @click="setSort('verification_stage')">Verification <SortIcon column="verification_stage" /></button></th>
            <th><button class="flex items-center gap-1" @click="setSort('status_age_seconds')">{{ approved ? "Approved on" : "Waiting" }} <SortIcon column="status_age_seconds" /></button></th>
            <th><button class="flex items-center gap-1" @click="setSort('assigned_user')">Actioning officer <SortIcon column="assigned_user" /></button></th>
            <th v-if="showActions" class="text-right">Actions</th>
          </tr></thead>
          <tbody>
            <tr v-for="item in sortedItems" :key="item.id" class="border-base-200 hover:bg-base-200/30">
              <td class="max-w-64 py-2"><div class="flex items-center gap-2"><span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[0.65rem] font-bold text-primary">{{ initials(item.company_name) }}</span><div class="min-w-0"><p class="truncate text-xs font-bold" :title="item.company_name">{{ item.company_name ?? 'Unnamed supplier' }}</p><p class="truncate text-[0.65rem] text-base-content/45">{{ item.reg_number ?? 'No registration number' }}</p></div></div></td>
              <td class="py-2"><p class="max-w-44 truncate text-xs font-medium" :title="item.supplier_group">{{ item.supplier_group ?? 'Unclassified' }}</p><p class="text-[0.65rem] text-base-content/45">{{ item.profile_update ? item.profile_update.sections.join(', ') : (item.category_count ?? 0) + ' categories' }}</p></td>
              <td v-if="filter === 'profile_updates'" class="py-2 text-xs">{{ item.profile_update?.updated_at ? new Date(item.profile_update.updated_at).toLocaleDateString('en-ZW') : 'Unavailable' }}</td>
              <td v-else-if="item.profile_update && !item.invoice_number" class="py-2 text-xs">Existing registration</td>
              <td v-else class="py-2"><p class="font-mono text-[0.68rem] font-semibold">{{ item.invoice_number ?? '—' }}</p><p class="text-[0.65rem] text-base-content/45">{{ paymentAge(item) }}</p></td>
              <td class="py-2"><span :class="['badge badge-xs gap-1 border-0 font-semibold', stageMeta(item).badgeClass]"><span :class="['h-1.5 w-1.5 rounded-full', stageMeta(item).dotClass]" />{{ stageMeta(item).shortLabel }}</span>
                <p v-if="item.profile_update" class="mt-1 text-xs font-bold text-primary">Profile update</p><p v-if="reviewSignal(item)" class="mt-1 max-w-52 truncate text-[0.65rem] font-medium text-error" :title="reviewSignal(item)">{{ reviewSignal(item) }}</p></td>
              <td v-if="approved" class="py-2 text-xs">{{ item.status_entered_at ? new Date(item.status_entered_at).toLocaleDateString('en-ZW') : 'Unavailable' }}</td>
              <td v-else class="py-2"><span :class="['badge badge-xs gap-1 border-0', decayBadgeClass(item)]" :title="statusEnteredTitle(item)"><Icon name="lucide:timer" class="h-3 w-3" />{{ statusAge(item) }}</span><p class="mt-1 text-[0.62rem] text-base-content/40">in current stage</p></td>
              <td class="py-2"><div v-if="item.assignment?.assigned_user" class="flex max-w-44 items-center gap-1.5" :title="`Assigned to ${fullName(item.assignment.assigned_user)}`"><span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[0.55rem] font-bold text-violet-700">{{ initials(fullName(item.assignment.assigned_user)) }}</span><span class="truncate text-[0.68rem] font-semibold">{{ fullName(item.assignment.assigned_user) }}</span></div><span v-else class="flex items-center gap-1 text-[0.68rem] font-semibold text-warning"><Icon name="lucide:user-round-x" class="h-3.5 w-3.5" />{{ reviewable ? 'Unassigned' : 'N/A' }}</span></td>
              <td v-if="showActions" class="py-2 text-right">
                <div class="flex justify-end gap-1">
                  <RegistrationsSuppliersAssign v-if="reviewable && canAssign" compact :company="item" :year="year" />
                  <RegistrationsSuppliersShow v-if="reviewable && canProcess" compact :item="item" :auto-open="isLinkedTask(item)" />
                  <RegistrationsSuppliersShow v-else-if="canProcess && item.ai_registration_ids?.length" oversight :item="item" />
                </div>
              </td>
            </tr>
            <tr v-if="sortedItems.length === 0"><td :colspan="showActions ? 7 : 6" class="h-48 text-center"><Icon name="lucide:shield-check" class="mx-auto h-8 w-8 text-base-content/20" /><p class="mt-2 text-sm font-semibold text-base-content/55">{{ search ? 'No matching applications' : 'No suppliers in this group' }}</p></td></tr>
          </tbody>
        </table>
      </div>
      <footer v-if="store.pagination" class="flex flex-col gap-2 border-t border-base-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><p class="text-xs text-base-content/55">Page {{ currentPage }} of {{ store.pagination.last_page }} · {{ store.pagination.total }} suppliers</p><div class="join"><button class="btn join-item btn-xs" :disabled="currentPage <= 1 || store.loading" @click="loadPage(currentPage - 1)"><Icon name="lucide:chevron-left" /> Previous</button><button class="btn join-item btn-xs btn-disabled">{{ currentPage }}</button><button class="btn join-item btn-xs" :disabled="currentPage >= store.pagination.last_page || store.loading" @click="loadPage(currentPage + 1)">Next <Icon name="lucide:chevron-right" /></button></div></footer>
    </div>
  </section>
</template>

<script setup>
const props = defineProps({
  canProcess: { type: Boolean, default: false },
  canAssign: { type: Boolean, default: false },
})

const store = useRegistrationStore()
const route = useRoute()
const currentYear = new Date().getFullYear()
const requestedYear = Number(route.query.year)
const year = ref(Number.isInteger(requestedYear) && requestedYear >= 2000 ? requestedYear : currentYear)
const search = ref('')
const clock = ref(Date.now())
const sortColumn = ref('status_age_seconds')
const sortDirection = ref('desc')
const yearOptions = Array.from({ length: 7 }, (_, index) => currentYear + 1 - index)
const currentPage = computed(() => store.pagination?.current_page ?? 1)
let clockTimer = null

const stages = [
  { key: 'PENDING_PAYMENT', shortLabel: 'Payment pending', dotClass: 'bg-amber-500', badgeClass: 'bg-amber-100 text-amber-900' },
  ...['MANUAL', 'AI', 'MIXED', 'AUTOMATIC'].map((method, index) => ({
    key: method + '_APPROVED', shortLabel: ['Manually approved', 'AI approved', 'Manual and AI', 'Automatic'][index],
    dotClass: 'bg-emerald-500', badgeClass: 'bg-emerald-100 text-emerald-900',
  })),
  { key: 'NOT_STARTED', shortLabel: 'Not verified', dotClass: 'bg-slate-500', badgeClass: 'bg-slate-200 text-slate-800' },
  { key: 'IN_PROGRESS', shortLabel: 'In progress', dotClass: 'bg-blue-500', badgeClass: 'bg-blue-100 text-blue-800' },
  { key: 'MANUAL_REVIEW', shortLabel: 'Manual review', dotClass: 'bg-amber-500', badgeClass: 'bg-amber-100 text-amber-900' },
]

const filter = ref(route.query.company ? 'assigned' : 'awaiting')
const statistics = [
  { key: 'pending', label: 'Pending', description: 'Suppliers with outstanding payments or payments awaiting confirmation.', icon: 'lucide:wallet', color: 'text-amber-600' },
  { key: 'awaiting', label: 'Awaiting', description: 'Paid registrations awaiting verification. Pending profile changes are reviewed separately.', icon: 'lucide:clock-3', color: 'text-blue-600' },
  { key: 'profile_updates', label: 'Profile updates', description: 'Compare proposed changes with the approved profile before approving or rejecting a request.', icon: 'lucide:file-pen-line', color: 'text-indigo-600' },
  { key: 'assigned', label: 'Assigned', description: 'Suppliers awaiting review with an assigned officer.', icon: 'lucide:user-check', color: 'text-violet-600' },
  { key: 'manual', label: 'Manually approved', description: 'Suppliers with at least one manually approved category.', icon: 'lucide:clipboard-check', color: 'text-teal-600' },
  { key: 'ai', label: 'AI approved', description: 'Suppliers with an approved AI review linked to a certificate.', icon: 'lucide:scan-search', color: 'text-sky-600' },
  { key: 'approved', label: 'Total approved', description: 'All approved suppliers, including automatic renewals. Each supplier counts once.', icon: 'lucide:badge-check', color: 'text-emerald-600' },
]
const activeStat = computed(() => statistics.find(stat => stat.key === filter.value))
const reviewable = computed(() => ['awaiting', 'profile_updates', 'assigned'].includes(filter.value))
const showActions = computed(() => reviewable.value || (props.canProcess && ['ai', 'approved'].includes(filter.value)))
const approved = computed(() => ['manual', 'ai', 'approved'].includes(filter.value))

const sortedItems = computed(() => [...store.items].sort((left, right) => {
  const leftValue = sortValue(left, sortColumn.value)
  const rightValue = sortValue(right, sortColumn.value)
  const result = typeof leftValue === 'number' ? leftValue - rightValue : String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true, sensitivity: 'base' })
  return sortDirection.value === 'asc' ? result : -result
}))

const SortIcon = defineComponent({
  props: { column: { type: String, required: true } },
  setup(componentProps) {
    return () => h(resolveComponent('Icon'), {
      name: sortColumn.value !== componentProps.column ? 'lucide:chevrons-up-down' : sortDirection.value === 'asc' ? 'lucide:chevron-up' : 'lucide:chevron-down',
      class: sortColumn.value === componentProps.column ? 'h-3 w-3 text-primary' : 'h-3 w-3 opacity-35',
    })
  },
})

function stageKey(item) { return item.verification_stage ?? 'NOT_STARTED' }
function stageMeta(item) { return stages.find(stage => stage.key === stageKey(item)) ?? stages[0] }
function setSort(column) { if (sortColumn.value === column) sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'; else { sortColumn.value = column; sortDirection.value = 'asc' } }
function sortValue(item, column) {
  if (column === 'status_age_seconds') return approved.value ? Date.parse(item.status_entered_at) || 0 : statusAgeSeconds(item)
  if (column === 'assigned_user') return fullName(item.assignment?.assigned_user)
  if (column === 'verification_stage') return stageMeta(item).shortLabel
  return item[column] ?? ''
}
let searchTimer
function loadPage(page = 1) {
  clearTimeout(searchTimer)
  return store.fetchAll({ year: year.value, page, filter: filter.value, search: search.value, company: route.query.company || undefined })
}
function selectFilter(key) {
  filter.value = key
  loadPage()
}
watch(search, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => loadPage(), 300)
})
function isLinkedTask(item) { return Number(route.query.company) === Number(item.company_id) }
function initials(name) { return String(name || 'S').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() }
function fullName(user) { return [user?.name, user?.lastname].filter(Boolean).join(' ') || user?.email || '' }
function reviewSignal(item) { if (item.reopened_for_review) return 'Reopened by officer'; if (item.latest_review_run?.status === 'FAILED') return item.latest_review_run.error || 'Automatic verification failed'; if (item.latest_review_run?.decision === 'DEFERRED') return 'Automatic verification was inconclusive'; return '' }
function statusAgeSeconds(item) { if (item.status_entered_at) return Math.max(0, Math.floor((clock.value - new Date(item.status_entered_at).getTime()) / 1000)); return Math.max(0, Number(item.status_age_seconds || 0)) }
function statusAge(item) { const seconds = statusAgeSeconds(item); if (seconds < 60) return '<1m'; if (seconds < 3600) return `${Math.floor(seconds / 60)}m`; if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`; return `${Math.floor(seconds / 86400)}d ${Math.floor((seconds % 86400) / 3600)}h` }
function decayBadgeClass(item) { const hours = statusAgeSeconds(item) / 3600; if (hours >= 72) return 'bg-red-100 text-red-800'; if (hours >= 24) return 'bg-amber-100 text-amber-900'; if (hours >= 4) return 'bg-yellow-100 text-yellow-900'; return 'bg-emerald-100 text-emerald-800' }
function statusEnteredTitle(item) { if (!item.status_entered_at) return 'Status transition time unavailable'; return `In this status since ${new Date(item.status_entered_at).toLocaleString('en-ZW')}` }
function paymentAge(item) { if (item.payment_status === 'AWAITING') return 'Awaiting confirmation'; if (item.payment_status === 'PENDING') return 'Payment pending'; if (item.days_since_payment === null || item.days_since_payment === undefined) return 'Payment date unavailable'; if (Number(item.days_since_payment) === 0) return 'Paid today'; return `Paid ${item.days_since_payment}d ago` }

onMounted(() => { loadPage(); clockTimer = setInterval(() => { clock.value = Date.now() }, 60000) })
onUnmounted(() => { clearTimeout(searchTimer); if (clockTimer) clearInterval(clockTimer) })
</script>
