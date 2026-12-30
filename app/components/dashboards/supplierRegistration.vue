<template>
  <section class="space-y-3">
    <div v-if="loadError" role="alert" class="alert alert-warning py-2 text-sm"><Icon name="lucide:triangle-alert" class="h-4 w-4" /><span>Live registration data could not be refreshed. The last successful snapshot remains visible.</span></div>
    <div v-if="loading && !hasLoaded" class="grid gap-2 sm:grid-cols-2 xl:grid-cols-6"><div v-for="index in 6" :key="index" class="skeleton h-24 rounded-lg"></div></div>

    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-base-content/50">
        <span class="inline-flex items-center gap-1.5"><span class="h-1.5 w-1.5 rounded-full bg-success"></span>Updated {{ updatedAtLabel }}</span>
        <span>Auto-refresh in {{ secondsToRefresh }}s</span>
      </div>

      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <article v-for="card in summaryCards" :key="card.label" class="relative overflow-hidden border border-base-300 bg-base-100 px-4 py-3">
          <span :class="['absolute inset-y-0 left-0 w-1', card.accent]"></span>
          <div class="flex items-start justify-between gap-2">
            <div><p class="text-2xl font-bold leading-none tabular-nums text-[#17211C]">{{ integer(card.value) }}</p><p class="mt-2 text-xs font-medium text-base-content/65">{{ card.label }}</p></div>
            <Icon :name="card.icon" :class="['h-4 w-4', card.tone]" />
          </div>
          <p class="mt-2 truncate text-[10px] text-base-content/40">{{ card.note }}</p>
        </article>
      </div>

      <article v-if="approvalBreakdown" class="border border-base-300 bg-base-100" aria-labelledby="approval-breakdown-title">
        <header class="flex flex-wrap items-center justify-between gap-3 border-b border-base-200 px-4 py-3">
          <div class="flex items-center gap-2">
            <Icon name="lucide:badge-check" class="h-4 w-4 text-primary" />
            <div>
              <h2 id="approval-breakdown-title" class="text-sm font-bold">Approval breakdown</h2>
              <p class="text-[11px] text-base-content/55">Share of approved registrations in the selected session</p>
            </div>
          </div>
          <div class="flex items-baseline gap-2">
            <span class="text-xs text-base-content/65">Total approved</span>
            <strong class="text-xl tabular-nums">{{ integer(approvalBreakdown.total) }}</strong>
          </div>
        </header>
        <div v-if="approvalBreakdown.total > 0" class="mx-auto flex max-w-2xl flex-col items-center gap-5 px-5 py-5 sm:flex-row sm:gap-12">
          <div class="relative size-40 shrink-0" aria-hidden="true">
            <Pie :data="approvalChart" :options="approvalChartOptions" />
          </div>
          <dl class="w-full min-w-0 divide-y divide-base-200">
            <div v-for="item in approvalItems" :key="item.key" class="flex items-center justify-between gap-3 py-3">
              <dt class="flex items-center gap-2 text-sm font-medium">
                <span class="size-3 shrink-0 rounded-full" :style="{ backgroundColor: item.color }" aria-hidden="true"></span>
                {{ item.label }}
              </dt>
              <dd class="flex shrink-0 items-baseline gap-3 tabular-nums">
                <span class="text-sm text-base-content/65">{{ integer(item.count) }}</span>
                <strong class="w-16 text-right text-base">{{ formatPercentage(item.percentage) }}</strong>
              </dd>
            </div>
          </dl>
        </div>
        <p v-else class="px-4 py-8 text-center text-sm text-base-content/60">No approved registrations in this session.</p>
      </article>

      <div class="grid gap-3 xl:grid-cols-12">
        <article class="border border-base-300 bg-base-100 xl:col-span-4">
          <div class="flex items-center gap-2 border-b border-base-200 px-4 py-3"><Icon name="lucide:workflow" class="h-4 w-4 text-primary" /><div><h2 class="text-sm font-bold">Registration pipeline</h2><p class="text-[10px] text-base-content/45">Current position of every category registration</p></div></div>
          <div class="grid min-h-64 grid-cols-[minmax(0,1fr)_125px] items-center gap-2 p-4">
            <div class="space-y-3"><div v-for="item in pipelineItems" :key="item.label" class="flex items-center justify-between gap-3 text-xs"><span class="flex items-center gap-2 text-base-content/65"><span :style="{ backgroundColor: item.color }" class="h-2 w-2 rounded-full"></span>{{ item.label }}</span><strong class="tabular-nums">{{ integer(item.value) }}</strong></div></div>
            <div class="h-32"><Doughnut :data="pipelineChart" :options="compactDoughnutOptions" /></div>
          </div>
        </article>

        <article class="border border-base-300 bg-base-100 xl:col-span-8">
          <div class="flex items-center gap-2 border-b border-base-200 px-4 py-3"><Icon name="lucide:tags" class="h-4 w-4 text-primary" /><div><h2 class="text-sm font-bold">Supplier categories</h2><p class="text-[10px] text-base-content/45">Top SS category codes, split by registration status</p></div></div>
          <div v-if="topCategories.length" class="h-64 p-3"><Bar :data="categoryStatusChart" :options="stackedCategoryOptions" /></div>
          <div v-else class="grid h-64 place-items-center text-xs text-base-content/45">No supplier-category registrations for this year.</div>
        </article>

        <article class="border border-base-300 bg-base-100 xl:col-span-5">
          <div class="flex items-center gap-2 border-b border-base-200 px-4 py-3"><Icon name="lucide:map" class="h-4 w-4 text-primary" /><div><h2 class="text-sm font-bold">Companies by country</h2><p class="text-[10px] text-base-content/45">Distinct bidder companies with a registration this year</p></div></div>
          <div v-if="countries.length" class="space-y-3 p-4"><div v-for="country in countries.slice(0, 8)" :key="country.country" class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1"><span class="truncate text-xs font-medium">{{ country.country }}</span><strong class="text-xs tabular-nums">{{ integer(country.company_count) }}</strong><div class="col-span-2 h-1.5 overflow-hidden rounded-full bg-base-200"><div class="h-full rounded-full bg-[#247BA0]" :style="{ width: `${countryWidth(country.company_count)}%` }"></div></div></div></div>
          <div v-else class="grid h-64 place-items-center text-xs text-base-content/45">No bidder countries recorded for this year.</div>
        </article>

        <article class="border border-base-300 bg-base-100 xl:col-span-3">
          <div class="flex items-center gap-2 border-b border-base-200 px-4 py-3"><Icon name="lucide:users-round" class="h-4 w-4 text-primary" /><div><h2 class="text-sm font-bold">Special-interest groups</h2><p class="text-[10px] text-base-content/45">Declared bidder representation</p></div></div>
          <div v-if="specialInterestGroups.length" class="h-60 p-3"><Doughnut :data="specialInterestChart" :options="interestDoughnutOptions" /></div>
          <div v-else class="grid h-60 place-items-center text-xs text-base-content/45">No declarations recorded.</div>
        </article>

        <article class="border border-base-300 bg-base-100 xl:col-span-4">
          <div class="flex items-center gap-2 border-b border-base-200 px-4 py-3"><Icon name="lucide:activity" class="h-4 w-4 text-primary" /><div><h2 class="text-sm font-bold">Recent bidder activity</h2><p class="text-[10px] text-base-content/45">{{ windowLabel }} · newest first</p></div></div>
          <div class="divide-y divide-base-200"><NuxtLink v-for="company in newBidders.companies?.slice(0, 6)" :key="company.id" :to="`/companies/${company.uuid}`" class="grid grid-cols-[minmax(0,1fr)_auto] gap-2 px-4 py-2.5 hover:bg-base-200/50"><div class="min-w-0"><p class="truncate text-xs font-semibold">{{ company.name }}</p><p class="mt-0.5 truncate text-[10px] text-base-content/45">{{ company.country }} · {{ formatDate(company.created_at) }}</p></div><span class="self-center rounded bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">{{ integer(company.category_count) }} {{ Number(company.category_count) === 1 ? 'category' : 'categories' }}</span></NuxtLink><div v-if="!newBidders.companies?.length" class="grid min-h-48 place-items-center px-4 text-center text-xs text-base-content/45">No bidder companies were created in this window.</div></div>
        </article>
      </div>

      <article class="overflow-hidden border border-base-300 bg-base-100">
        <div class="flex flex-col gap-2 border-b border-base-300 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 class="text-sm font-bold">Supplier-category register</h2><p class="text-[11px] text-base-content/50">Actual supplier categories such as SS002, with registration workflow counts.</p></div><span class="text-xs text-base-content/50">{{ integer(categories.length) }} active categories</span></div>
        <div class="overflow-x-auto">
          <table class="table table-xs min-w-[880px]">
            <thead><tr><th>Code</th><th>Supplier category</th><th class="text-right">Registrations</th><th class="text-right">Pending payment</th><th class="text-right">Pending approval</th><th class="text-right">Approved</th><th class="text-right">Rejected</th></tr></thead>
            <tbody>
              <tr v-for="category in categories" :key="category.id"><td><span class="rounded bg-[#17211C] px-2 py-1 font-mono text-[10px] font-semibold text-white">{{ category.code || '—' }}</span></td><td class="max-w-xs truncate font-medium">{{ category.name }}</td><td class="text-right font-semibold tabular-nums">{{ integer(category.total) }}</td><td class="text-right tabular-nums text-warning">{{ integer(category.pending_payment) }}</td><td class="text-right tabular-nums text-info">{{ integer(category.pending_approval) }}</td><td class="text-right tabular-nums text-success">{{ integer(category.approved) }}</td><td class="text-right tabular-nums text-error">{{ integer(category.rejected) }}</td></tr>
              <tr v-if="!categories.length"><td colspan="7" class="py-10 text-center text-sm text-base-content/45">No supplier-category registrations found.</td></tr>
            </tbody>
            <tfoot v-if="categories.length"><tr class="border-t-2 border-base-300 bg-base-200/70 font-bold"><td colspan="2">Totals</td><td class="text-right tabular-nums">{{ integer(categoryStageTotals.registrations) }}</td><td class="text-right tabular-nums text-warning">{{ integer(categoryStageTotals.pendingPayment) }}</td><td class="text-right tabular-nums text-info">{{ integer(categoryStageTotals.pendingApproval) }}</td><td class="text-right tabular-nums text-success">{{ integer(categoryStageTotals.approved) }}</td><td class="text-right tabular-nums text-error">{{ integer(categoryStageTotals.rejected) }}</td></tr></tfoot>
          </table>
        </div>
      </article>
    </template>
  </section>
</template>

<script setup>
import { Bar, Doughnut, Pie } from 'vue-chartjs'
import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js'

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Legend, Tooltip)

const props = defineProps({ selectedSessionYear: { type: Number, default: null }, companyWindow: { type: String, default: 'today' }, refreshKey: { type: Number, default: 0 } })
const emit = defineEmits(['loading-change', 'sessions-change'])
const registrationHelper = useRegistrationHelper()
const loading = ref(false)
const hasLoaded = ref(false)
const loadError = ref(false)
const analytics = ref({})
const secondsToRefresh = ref(30)
let refreshTimer

const colors = { green: '#126B45', blue: '#247BA0', amber: '#D89414', red: '#C7444E', purple: '#7656A8', teal: '#4E8D7C' }
const pipeline = computed(() => analytics.value.registration_pipeline ?? {})
const approvalBreakdown = computed(() => analytics.value.registration_approval_breakdown ?? null)
const approvalItems = computed(() => {
  const total = Number(approvalBreakdown.value?.total ?? 0)
  const automatic = Number(approvalBreakdown.value?.automatic?.count ?? 0)
  const manual = total - automatic
  return [
    { key: 'manual', label: 'Approved manually', color: colors.blue, count: manual },
    { key: 'automatic', label: 'Approved automatically', color: colors.green, count: automatic },
  ].map(item => ({ ...item, percentage: total ? item.count / total * 100 : 0 }))
})
const approvalChart = computed(() => ({
  labels: approvalItems.value.map(item => item.label),
  datasets: [{
    data: approvalItems.value.map(item => item.count),
    backgroundColor: approvalItems.value.map(item => item.color),
    borderWidth: 2,
    borderColor: '#fff',
  }],
}))
const approvalChartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
}
const categories = computed(() => analytics.value.registrations_by_category_status ?? [])
const countries = computed(() => analytics.value.companies_by_country ?? analytics.value.registrations_by_country ?? [])
const specialInterestGroups = computed(() => analytics.value.companies_by_special_interest_group ?? [])
const newBidders = computed(() => analytics.value.new_bidder_companies ?? { total: 0, shown: 0, companies: [] })
const registrationTotal = computed(() => categories.value.reduce((sum, category) => sum + Number(category.total || 0), 0))
const categoryStageTotals = computed(() => categories.value.reduce((totals, category) => ({
  registrations: totals.registrations + Number(category.total || 0),
  pendingPayment: totals.pendingPayment + Number(category.pending_payment || 0),
  pendingApproval: totals.pendingApproval + Number(category.pending_approval || 0),
  approved: totals.approved + Number(category.approved || 0),
  rejected: totals.rejected + Number(category.rejected || 0),
}), { registrations: 0, pendingPayment: 0, pendingApproval: 0, approved: 0, rejected: 0 }))
const registeredCompanies = computed(() => countries.value.reduce((sum, country) => sum + Number(country.company_count || 0), 0))
const windowLabel = computed(() => ({ today: 'Today', '1h': 'Last 1 hour', '3h': 'Last 3 hours', '7d': 'Last 7 days' }[props.companyWindow] || 'Today'))
const updatedAtLabel = computed(() => analytics.value.generated_at ? new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(analytics.value.generated_at)) : 'not yet')

const integer = value => Number(value || 0).toLocaleString()
const percentageFormatter = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 })
const formatPercentage = value => percentageFormatter.format(Number(value || 0) / 100)
const summaryCards = computed(() => [
  { label: 'New bidder companies', value: newBidders.value.total, note: windowLabel.value, icon: 'lucide:building-2', accent: 'bg-[#126B45]', tone: 'text-[#126B45]' },
  { label: 'Registered companies', value: registeredCompanies.value, note: `Distinct bidders in ${analytics.value.year ?? 'this session'}`, icon: 'lucide:landmark', accent: 'bg-[#247BA0]', tone: 'text-[#247BA0]' },
  { label: 'Supplier categories', value: categories.value.length, note: 'SS category codes in use', icon: 'lucide:tags', accent: 'bg-[#7656A8]', tone: 'text-[#7656A8]' },
  { label: 'Pending payment', value: pipeline.value.pending_payment, note: 'Awaiting settlement', icon: 'lucide:wallet-cards', accent: 'bg-[#D89414]', tone: 'text-[#D89414]' },
  { label: 'Pending approval', value: pipeline.value.pending_approval, note: 'Paid, awaiting decision', icon: 'lucide:scan-search', accent: 'bg-[#247BA0]', tone: 'text-[#247BA0]' },
  { label: 'Approved', value: pipeline.value.approved, note: `${integer(registrationTotal.value)} registrations`, icon: 'lucide:badge-check', accent: 'bg-[#126B45]', tone: 'text-[#126B45]' },
])
const pipelineItems = computed(() => [
  { label: 'Pending payment', value: pipeline.value.pending_payment, color: colors.amber },
  { label: 'Pending approval', value: pipeline.value.pending_approval, color: colors.blue },
  { label: 'Approved', value: pipeline.value.approved, color: colors.green },
  { label: 'Rejected', value: pipeline.value.rejected, color: colors.red },
])
const pipelineChart = computed(() => ({ labels: pipelineItems.value.map(item => item.label), datasets: [{ data: pipelineItems.value.map(item => item.value || 0), backgroundColor: pipelineItems.value.map(item => item.color), borderWidth: 0 }] }))
const topCategories = computed(() => categories.value.slice(0, 10))
const categoryStatusChart = computed(() => ({ labels: topCategories.value.map(row => row.code || row.name), datasets: [
  { label: 'Pending payment', data: topCategories.value.map(row => row.pending_payment), backgroundColor: colors.amber, borderRadius: 2 },
  { label: 'Pending approval', data: topCategories.value.map(row => row.pending_approval), backgroundColor: colors.blue, borderRadius: 2 },
  { label: 'Approved', data: topCategories.value.map(row => row.approved), backgroundColor: colors.green, borderRadius: 2 },
  { label: 'Rejected', data: topCategories.value.map(row => row.rejected), backgroundColor: colors.red, borderRadius: 2 },
] }))
const specialInterestChart = computed(() => ({ labels: specialInterestGroups.value.map(row => row.name), datasets: [{ data: specialInterestGroups.value.map(row => row.company_count), backgroundColor: [colors.green, colors.blue, colors.amber, colors.purple, colors.teal, colors.red], borderWidth: 0 }] }))
const legend = { position: 'bottom', labels: { usePointStyle: true, boxWidth: 7, padding: 10, font: { size: 10 } } }
const compactDoughnutOptions = { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false } } }
const interestDoughnutOptions = { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend } }
const stackedCategoryOptions = { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend }, scales: { x: { stacked: true, beginAtZero: true, ticks: { precision: 0, font: { size: 10 } }, grid: { color: 'rgba(148,163,184,.18)' } }, y: { stacked: true, ticks: { font: { size: 10, weight: '600' } }, grid: { display: false } } } }
const maxCountryCount = computed(() => Math.max(1, ...countries.value.map(country => Number(country.company_count || 0))))
const countryWidth = value => Math.max(3, (Number(value || 0) / maxCountryCount.value) * 100)
const formatDate = value => value ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value)) : '—'

const load = async () => {
  if (loading.value) return
  loading.value = true
  loadError.value = false
  emit('loading-change', true)
  const response = await registrationHelper.getRegistrationAnalytics(props.selectedSessionYear, props.companyWindow)
  if (response.ok) {
    analytics.value = response.data?.data ?? {}
    emit('sessions-change', {
      sessions: analytics.value.registration_sessions ?? [],
      selectedYear: analytics.value.selected_registration_session_year ?? null,
    })
    hasLoaded.value = true
    secondsToRefresh.value = 30
  } else {
    loadError.value = true
  }
  loading.value = false
  emit('loading-change', false)
}

watch(() => [props.selectedSessionYear, props.companyWindow, props.refreshKey], load, { immediate: true })
onMounted(() => {
  refreshTimer = window.setInterval(() => {
    if (document.visibilityState !== 'visible') return
    secondsToRefresh.value -= 1
    if (secondsToRefresh.value <= 0) load()
  }, 1000)
})
onBeforeUnmount(() => window.clearInterval(refreshTimer))
</script>
