<template>
  <section class="space-y-4">
    <div v-if="loadError" role="alert" class="alert alert-warning border-warning/30 bg-warning/10 text-sm"><Icon name="lucide:triangle-alert" class="h-4 w-4" /><span>The supplier dashboard could not be loaded. Check the API connection and try again.</span></div>
    <div v-if="loading && !hasLoaded" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><div v-for="index in 5" :key="index" class="skeleton h-28 rounded-xl"></div></div>
    <template v-else>
      <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div v-for="card in summaryCards" :key="card.label" class="rounded-xl border border-base-300 bg-base-100 p-4 shadow-sm">
          <div class="flex items-start justify-between gap-3"><div><p class="text-3xl font-bold tabular-nums">{{ integer(card.value) }}</p><p class="mt-1 text-xs text-base-content/55">{{ card.label }}</p></div><span :class="['grid h-9 w-9 place-items-center rounded-lg', card.surface, card.tone]"><Icon :name="card.icon" class="h-4 w-4" /></span></div>
          <p class="mt-3 border-t border-base-200 pt-2 text-[11px] text-base-content/45">{{ card.note }}</p>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-12">
        <ChartCard title="Registration pipeline" subtitle="Payment and approval position for the selected year" class="xl:col-span-4"><div class="h-72"><Doughnut :data="pipelineChart" :options="doughnutOptions" /></div></ChartCard>
        <ChartCard title="Registrations by category and status" subtitle="Highest-volume supplier categories" class="xl:col-span-8"><div class="h-72"><Bar :data="categoryStatusChart" :options="stackedCategoryOptions" /></div></ChartCard>
        <ChartCard title="Registration countries" subtitle="Registration volume by supplier country" class="xl:col-span-5"><div class="h-80"><Doughnut :data="countryChart" :options="doughnutOptions" /></div></ChartCard>
        <ChartCard title="Companies by category count" subtitle="How broadly bidder companies registered" class="xl:col-span-7"><div class="h-80"><Bar :data="categoryDistributionChart" :options="verticalBarOptions" /></div></ChartCard>
        <ChartCard title="Special-interest groups" subtitle="One company may appear in more than one declared group" class="xl:col-span-5"><div v-if="specialInterestGroups.length" class="h-80"><Doughnut :data="specialInterestChart" :options="doughnutOptions" /></div><div v-else class="grid h-80 place-items-center text-sm text-base-content/45">No special-interest declarations recorded.</div></ChartCard>
        <ChartCard title="Companies with the most categories" subtitle="Top bidder companies for the selected registration year" class="xl:col-span-7"><div class="h-80"><Bar :data="topCompaniesChart" :options="horizontalBarOptions" /></div></ChartCard>
      </div>

      <section class="overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-sm">
        <div class="flex flex-col gap-2 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 class="font-semibold">New bidder companies</h2><p class="text-xs text-base-content/50">Companies assigned a bidder account type during {{ windowLabel.toLowerCase() }}.</p></div>
          <div class="flex items-center gap-2"><span class="badge badge-primary badge-outline">{{ integer(newBidders.total) }} found</span><NuxtLink to="/companies" class="btn btn-ghost btn-xs">Open companies <Icon name="lucide:arrow-up-right" class="h-3 w-3" /></NuxtLink></div>
        </div>
        <div class="overflow-x-auto">
          <table class="table table-sm min-w-[850px]">
            <thead><tr><th>Company</th><th>Registration number</th><th>Country</th><th class="text-right">Categories</th><th>Created</th><th></th></tr></thead>
            <tbody>
              <tr v-for="company in newBidders.companies" :key="company.id"><td class="font-semibold">{{ company.name }}</td><td class="font-mono text-xs text-base-content/60">{{ company.registration_number || '—' }}</td><td>{{ company.country }}</td><td class="text-right"><span class="badge badge-ghost badge-sm tabular-nums">{{ integer(company.category_count) }}</span></td><td class="whitespace-nowrap text-xs text-base-content/55">{{ formatDate(company.created_at) }}</td><td class="text-right"><NuxtLink :to="`/companies/${company.uuid}`" class="btn btn-ghost btn-xs">View</NuxtLink></td></tr>
              <tr v-if="!newBidders.companies?.length"><td colspan="6" class="py-10 text-center text-sm text-base-content/45">No bidder companies were created during this window.</td></tr>
            </tbody>
          </table>
        </div>
        <div v-if="newBidders.total > newBidders.shown" class="border-t border-base-200 px-5 py-3 text-xs text-base-content/50">Showing the newest {{ newBidders.shown }} of {{ newBidders.total }} companies.</div>
      </section>
    </template>
  </section>
</template>

<script setup>
import { Bar, Doughnut } from 'vue-chartjs'
import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Legend, LinearScale, Tooltip } from 'chart.js'
ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, Legend, Tooltip)

const props = defineProps({ selectedYear: { type: Number, required: true }, companyWindow: { type: String, default: 'today' }, refreshKey: { type: Number, default: 0 } })
const emit = defineEmits(['loading-change'])
const registrationHelper = useRegistrationHelper()
const loading = ref(false)
const hasLoaded = ref(false)
const loadError = ref(false)
const analytics = ref({})
const palette = ['#176b43', '#2c7da0', '#d99a1b', '#ba3b46', '#7656a8', '#4e8d7c', '#c66b3d', '#5870a6', '#7e9147', '#a85672']
const pipeline = computed(() => analytics.value.registration_pipeline ?? {})
const categories = computed(() => analytics.value.registrations_by_category_status ?? [])
const countries = computed(() => analytics.value.registrations_by_country ?? [])
const categoryCounts = computed(() => analytics.value.companies_by_category_count ?? { distribution: [], top_companies: [] })
const specialInterestGroups = computed(() => analytics.value.companies_by_special_interest_group ?? [])
const newBidders = computed(() => analytics.value.new_bidder_companies ?? { total: 0, shown: 0, companies: [] })
const registrationTotal = computed(() => Object.values(pipeline.value).reduce((sum, value) => sum + Number(value || 0), 0))
const windowLabel = computed(() => ({ today: 'Today', '1h': 'Last 1 hour', '3h': 'Last 3 hours', '7d': 'Last 7 days' }[props.companyWindow] || 'Today'))
const summaryCards = computed(() => [
  { label: `New bidders · ${windowLabel.value}`, value: newBidders.value.total, note: 'Bidder companies created in this window', icon: 'lucide:building-2', tone: 'text-primary', surface: 'bg-primary/10' },
  { label: 'All registrations', value: registrationTotal.value, note: `Registration records for ${props.selectedYear}`, icon: 'lucide:layers-3', tone: 'text-info', surface: 'bg-info/10' },
  { label: 'Pending payment', value: pipeline.value.pending_payment, note: 'Waiting for invoice settlement', icon: 'lucide:wallet-cards', tone: 'text-warning', surface: 'bg-warning/10' },
  { label: 'Pending approval', value: pipeline.value.pending_approval, note: 'Paid and awaiting a decision', icon: 'lucide:scan-search', tone: 'text-secondary', surface: 'bg-secondary/10' },
  { label: 'Approved', value: pipeline.value.approved, note: 'Completed registration approvals', icon: 'lucide:badge-check', tone: 'text-success', surface: 'bg-success/10' },
])
const pipelineChart = computed(() => ({ labels: ['Pending payment', 'Pending approval', 'Approved', 'Rejected'], datasets: [{ data: [pipeline.value.pending_payment || 0, pipeline.value.pending_approval || 0, pipeline.value.approved || 0, pipeline.value.rejected || 0], backgroundColor: [palette[2], palette[1], palette[0], palette[3]], borderWidth: 0, hoverOffset: 5 }] }))
const topCategories = computed(() => categories.value.slice(0, 12))
const categoryStatusChart = computed(() => ({ labels: topCategories.value.map(row => row.code || row.name), datasets: [
  { label: 'Pending payment', data: topCategories.value.map(row => row.pending_payment), backgroundColor: palette[2], borderRadius: 3 },
  { label: 'Pending approval', data: topCategories.value.map(row => row.pending_approval), backgroundColor: palette[1], borderRadius: 3 },
  { label: 'Approved', data: topCategories.value.map(row => row.approved), backgroundColor: palette[0], borderRadius: 3 },
  { label: 'Rejected', data: topCategories.value.map(row => row.rejected), backgroundColor: palette[3], borderRadius: 3 },
] }))
const topCountries = computed(() => countries.value.slice(0, 9))
const countryChart = computed(() => ({ labels: topCountries.value.map(row => row.country), datasets: [{ data: topCountries.value.map(row => row.registration_count), backgroundColor: palette, borderWidth: 0 }] }))
const categoryDistributionChart = computed(() => ({ labels: categoryCounts.value.distribution.map(row => row.label), datasets: [{ label: 'Companies', data: categoryCounts.value.distribution.map(row => row.company_count), backgroundColor: palette[0], borderRadius: 6 }] }))
const specialInterestChart = computed(() => ({ labels: specialInterestGroups.value.map(row => row.name), datasets: [{ data: specialInterestGroups.value.map(row => row.company_count), backgroundColor: palette, borderWidth: 0 }] }))
const topCompaniesChart = computed(() => ({ labels: categoryCounts.value.top_companies.map(row => row.name), datasets: [{ label: 'Categories', data: categoryCounts.value.top_companies.map(row => row.category_count), backgroundColor: palette[4], borderRadius: 5 }] }))
const baseLegend = { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, padding: 14 } }
const doughnutOptions = { responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: baseLegend } }
const verticalBarOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(148,163,184,.16)' } } } }
const horizontalBarOptions = { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(148,163,184,.16)' } }, y: { grid: { display: false } } } }
const stackedCategoryOptions = { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: baseLegend }, scales: { x: { stacked: true, beginAtZero: true, ticks: { precision: 0 }, grid: { color: 'rgba(148,163,184,.16)' } }, y: { stacked: true, grid: { display: false } } } }
const integer = value => Number(value || 0).toLocaleString()
const formatDate = value => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const load = async () => {
  loading.value = true
  loadError.value = false
  emit('loading-change', true)
  const response = await registrationHelper.getRegistrationAnalytics(props.selectedYear, props.companyWindow)
  if (response.ok) { analytics.value = response.data?.data ?? {}; hasLoaded.value = true } else { loadError.value = true }
  loading.value = false
  emit('loading-change', false)
}
watch(() => [props.selectedYear, props.companyWindow, props.refreshKey], load, { immediate: true })
</script>
