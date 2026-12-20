<template>
  <div class="space-y-4">
    <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Task statistics">
      <button v-for="stat in statistics" :key="stat.key" type="button" class="card card-border bg-base-100 text-left shadow-sm transition-colors hover:border-primary/30 hover:bg-base-200/25" @click="typeFilter = stat.filter">
        <div class="card-body flex-row items-center gap-3 p-4">
          <span :class="['flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', stat.iconBgClass]"><Icon :name="stat.icon" :class="['h-5 w-5', stat.iconClass]" /></span>
          <div class="min-w-0"><strong class="text-2xl leading-none tabular-nums">{{ stat.value }}</strong><p class="mt-1 truncate text-xs text-base-content/55">{{ stat.label }}</p></div>
          <Icon name="lucide:chevron-right" class="ml-auto h-4 w-4 text-base-content/20" />
        </div>
      </button>
    </section>

    <section class="overflow-hidden rounded-xl border border-base-300 bg-base-100 shadow-sm">
    <header class="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div class="flex min-w-0 items-center gap-3">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon name="lucide:list-checks" class="h-5 w-5" /></span>
        <div class="min-w-0">
          <h1 class="truncate text-lg font-bold">Your work queue</h1>
          <p class="text-xs text-base-content/50">Tasks you picked or that were assigned directly to you.</p>
        </div>
      </div>
      <div class="flex flex-col gap-2 sm:flex-row">
        <label class="input input-sm border-base-300"><Icon name="lucide:search" class="h-4 w-4 text-base-content/35" /><input v-model.trim="search" type="search" class="w-52" placeholder="Search company or reference" /></label>
        <select v-model="typeFilter" class="select select-sm border-base-300">
          <option value="all">All task types</option>
          <option value="attention">Needs attention</option>
          <option value="SUPPLIER_REGISTRATION">Supplier registrations</option>
          <option value="POP_VERIFICATION">Payment verifications</option>
        </select>
        <button class="btn btn-sm" :disabled="loading" @click="loadTasks"><span v-if="loading" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:refresh-cw" />Refresh</button>
      </div>
    </header>

    <div v-if="error" class="p-4"><div role="alert" class="alert alert-warning text-sm"><Icon name="lucide:triangle-alert" /><span>{{ error }}</span><button class="btn btn-xs" @click="loadTasks">Retry</button></div></div>
    <div v-else-if="loading && !loaded" class="grid min-h-52 place-items-center"><span class="loading loading-spinner loading-lg text-primary" /></div>
    <template v-else>
    <div class="hidden overflow-x-auto md:block">
      <table class="table table-sm min-w-[900px]">
        <thead><tr class="bg-base-200/40 text-xs text-base-content/55">
          <th><button class="flex items-center gap-1" @click="toggleSort('company')">Company <Icon :name="sortIcon('company')" class="h-3 w-3" /></button></th>
          <th><button class="flex items-center gap-1" @click="toggleSort('type')">Task <Icon :name="sortIcon('type')" class="h-3 w-3" /></button></th>
          <th>Reference</th>
          <th><button class="flex items-center gap-1" @click="toggleSort('assigned')">Assigned / picked <Icon :name="sortIcon('assigned')" class="h-3 w-3" /></button></th>
          <th>Status</th>
          <th class="text-right">Action</th>
        </tr></thead>
        <tbody>
          <tr v-for="task in visibleTasks" :key="`${task.type}-${task.id}`" class="border-base-200 hover:bg-base-200/30">
            <td><div class="flex items-center gap-2"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-[0.65rem] font-bold text-primary">{{ initials(task.company_name) }}</span><div class="min-w-0"><p class="max-w-56 truncate text-xs font-bold">{{ task.company_name || 'Unknown company' }}</p><p class="text-[0.65rem] text-base-content/45">{{ task.registration_number || 'No registration number' }}</p></div></div></td>
            <td><span :class="['badge badge-sm gap-1 border-0', typeMeta(task).badgeClass]"><Icon :name="typeMeta(task).icon" class="h-3 w-3" />{{ typeMeta(task).label }}</span></td>
            <td><p class="font-mono text-xs font-semibold">{{ taskReference(task) }}</p><p v-if="task.type === 'POP_VERIFICATION'" class="text-[0.65rem] text-base-content/45">{{ task.currency }} {{ amount(task.amount) }}</p><p v-else class="text-[0.65rem] text-base-content/45">Registration year {{ task.year }}</p></td>
            <td><p class="text-xs font-medium">{{ formatDate(task.assigned_at) }}</p><p class="text-[0.65rem] text-base-content/45">{{ task.type === 'POP_VERIFICATION' ? 'Picked by you' : `Assigned by ${fullName(task.assigned_by)}` }}</p></td>
            <td><span :class="['badge badge-sm border-0', attentionClass(task)]">{{ timingLabel(task) }}</span></td>
            <td class="text-right"><button class="btn btn-ghost btn-sm" @click="openTask(task)">Open task <Icon name="lucide:arrow-up-right" class="h-3.5 w-3.5" /></button></td>
          </tr>
          <tr v-if="visibleTasks.length === 0"><td colspan="6" class="h-44 text-center"><span class="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-success/10 text-success"><Icon name="lucide:circle-check-big" class="h-5 w-5" /></span><p class="mt-2 text-sm font-bold">{{ search || typeFilter !== 'all' ? 'No tasks match these filters' : 'Your queue is clear' }}</p><p class="mt-1 text-xs text-base-content/45">{{ search || typeFilter !== 'all' ? 'Adjust the search or task type.' : 'New assignments and picked invoices will appear here.' }}</p></td></tr>
        </tbody>
      </table>
    </div>
    <div class="divide-y divide-base-200 md:hidden">
      <article v-for="task in visibleTasks" :key="`mobile-${task.type}-${task.id}`" class="p-4">
        <div class="flex items-start gap-3">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-xs font-bold text-primary">{{ initials(task.company_name) }}</span>
          <div class="min-w-0 flex-1"><p class="truncate text-sm font-bold">{{ task.company_name || 'Unknown company' }}</p><p class="mt-0.5 font-mono text-[0.68rem] text-base-content/50">{{ taskReference(task) }}</p></div>
          <span :class="['badge badge-xs shrink-0 border-0', attentionClass(task)]">{{ timingLabel(task) }}</span>
        </div>
        <div class="mt-3 flex items-center justify-between gap-3 border-t border-base-200 pt-3">
          <div><span :class="['badge badge-sm gap-1 border-0', typeMeta(task).badgeClass]"><Icon :name="typeMeta(task).icon" class="h-3 w-3" />{{ typeMeta(task).label }}</span><p class="mt-1 text-[0.65rem] text-base-content/45">{{ formatDate(task.assigned_at) }}</p></div>
          <button class="btn btn-sm" @click="openTask(task)">Open <Icon name="lucide:arrow-up-right" /></button>
        </div>
      </article>
      <div v-if="visibleTasks.length === 0" class="px-4 py-12 text-center"><Icon name="lucide:circle-check-big" class="mx-auto h-7 w-7 text-success" /><p class="mt-2 text-sm font-bold">{{ search || typeFilter !== 'all' ? 'No tasks match these filters' : 'Your queue is clear' }}</p></div>
    </div>
    </template>
    </section>
  </div>
</template>

<script setup>
const { getMyTasks } = useMyTaskHelper()
const tasks = ref([])
const loading = ref(false)
const loaded = ref(false)
const error = ref(null)
const search = ref('')
const typeFilter = ref('all')
const sortKey = ref('assigned')
const sortDirection = ref('asc')
const clock = ref(Date.now())
let refreshTimer = null
let clockTimer = null

const attentionTasks = computed(() => tasks.value.filter(isAttentionNeeded))
const statistics = computed(() => [
  { key: 'all', label: 'Open tasks', value: tasks.value.length, filter: 'all', icon: 'lucide:list-checks', iconBgClass: 'bg-primary/10', iconClass: 'text-primary' },
  { key: 'registrations', label: 'Registration reviews', value: tasks.value.filter(task => task.type === 'SUPPLIER_REGISTRATION').length, filter: 'SUPPLIER_REGISTRATION', icon: 'lucide:building-2', iconBgClass: 'bg-info/10', iconClass: 'text-info' },
  { key: 'payments', label: 'Payment verifications', value: tasks.value.filter(task => task.type === 'POP_VERIFICATION').length, filter: 'POP_VERIFICATION', icon: 'lucide:receipt-text', iconBgClass: 'bg-warning/10', iconClass: 'text-warning' },
  { key: 'attention', label: 'Need attention', value: attentionTasks.value.length, filter: 'attention', icon: 'lucide:triangle-alert', iconBgClass: 'bg-error/10', iconClass: 'text-error' },
])

const filteredTasks = computed(() => tasks.value.filter(task => {
  if (typeFilter.value === 'attention' && !isAttentionNeeded(task)) return false
  if (!['all', 'attention'].includes(typeFilter.value) && task.type !== typeFilter.value) return false
  const needle = search.value.toLowerCase()
  if (!needle) return true
  return [task.company_name, task.registration_number, task.invoice_number, task.payment_reference, task.title].some(value => String(value ?? '').toLowerCase().includes(needle))
}))

const visibleTasks = computed(() => [...filteredTasks.value].sort((left, right) => {
  const leftValue = sortValue(left)
  const rightValue = sortValue(right)
  const comparison = typeof leftValue === 'number' ? leftValue - rightValue : String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true, sensitivity: 'base' })
  return sortDirection.value === 'asc' ? comparison : -comparison
}))

async function loadTasks() {
  loading.value = true
  error.value = null
  const result = await getMyTasks()
  if (result.ok) {
    tasks.value = result.data
    loaded.value = true
  } else error.value = result.error
  loading.value = false
}

function typeMeta(task) {
  return task.type === 'POP_VERIFICATION'
    ? { label: 'Payment verification', icon: 'lucide:receipt-text', badgeClass: 'bg-amber-100 text-amber-900' }
    : { label: 'Supplier registration', icon: 'lucide:building-2', badgeClass: 'bg-blue-100 text-blue-800' }
}

function taskReference(task) { return task.type === 'POP_VERIFICATION' ? task.invoice_number || '—' : task.registration_number || '—' }
function initials(name) { return String(name || 'T').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() }
function fullName(user) { return [user?.name, user?.lastname].filter(Boolean).join(' ') || 'System' }
function amount(value) { return new Intl.NumberFormat('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value || 0)) }
function formatDate(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }) }
function ageSeconds(task) { const assigned = new Date(task.assigned_at).getTime(); return Number.isFinite(assigned) ? Math.max(0, Math.floor((clock.value - assigned) / 1000)) : Number(task.age_seconds || 0) }
function minutesToExpiry(task) { const expires = new Date(task.expires_at).getTime(); return Number.isFinite(expires) ? Math.ceil((expires - clock.value) / 60000) : null }
function isAttentionNeeded(task) { return task.type === 'POP_VERIFICATION' ? (minutesToExpiry(task) ?? 99) <= 10 : ageSeconds(task) >= 86400 }
function timingLabel(task) {
  if (task.type === 'POP_VERIFICATION') return `${Math.max(0, minutesToExpiry(task) ?? 0)}m lock remaining`
  const hours = Math.floor(ageSeconds(task) / 3600)
  return hours < 1 ? 'Assigned recently' : hours < 24 ? `Waiting ${hours}h` : `Waiting ${Math.floor(hours / 24)}d ${hours % 24}h`
}
function attentionClass(task) { return isAttentionNeeded(task) ? 'bg-red-100 text-red-800' : task.type === 'POP_VERIFICATION' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800' }
function sortValue(task) { if (sortKey.value === 'company') return task.company_name || ''; if (sortKey.value === 'type') return task.type || ''; return new Date(task.assigned_at).getTime() || 0 }
function toggleSort(key) { if (sortKey.value === key) sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'; else { sortKey.value = key; sortDirection.value = 'asc' } }
function sortIcon(key) { return sortKey.value !== key ? 'lucide:chevrons-up-down' : sortDirection.value === 'asc' ? 'lucide:chevron-up' : 'lucide:chevron-down' }
async function openTask(task) { await navigateTo(task.url) }

onMounted(() => {
  loadTasks()
  window.addEventListener('my-tasks:refresh', loadTasks)
  refreshTimer = window.setInterval(loadTasks, 60000)
  clockTimer = window.setInterval(() => { clock.value = Date.now() }, 60000)
})
onUnmounted(() => {
  window.removeEventListener('my-tasks:refresh', loadTasks)
  if (refreshTimer) clearInterval(refreshTimer)
  if (clockTimer) clearInterval(clockTimer)
})
</script>
