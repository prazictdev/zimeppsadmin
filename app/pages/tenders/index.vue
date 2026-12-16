<template>
  <div class="space-y-5">
    <div class="breadcrumbs text-sm">
      <ul><li><NuxtLink to="/">Home</NuxtLink></li><li>Tenders</li></ul>
    </div>

    <div v-if="!canAccess" class="alert alert-warning">
      <Icon name="lucide:lock" class="h-5 w-5" />
      You need system-audit access to view this dashboard.
    </div>

    <template v-else>
      <section class="card card-border overflow-hidden bg-base-100 shadow-sm">
        <div class="card-body gap-5 p-5 sm:p-6">
          <div class="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div class="flex items-start gap-4">
              <div class="grid h-12 w-12 shrink-0 place-items-center rounded-box bg-primary text-primary-content">
                <Icon name="lucide:layout-dashboard" class="h-6 w-6" />
              </div>
              <div>
                <h1 class="text-2xl font-bold tracking-tight sm:text-3xl">System tender dashboard</h1>
                <p class="mt-1 max-w-2xl text-sm leading-6 text-base-content/60">
                  Monitor every procurement entity’s tender, response activity and current workflow stage.
                </p>
              </div>
            </div>
            <button class="btn btn-sm" :disabled="loading" @click="load">
              <Icon name="lucide:refresh-cw" :class="['h-4 w-4', loading && 'animate-spin']" />
              Refresh
            </button>
            <NuxtLink v-if="can('can.review.tenders')" to="/evaluation-extensions" class="btn btn-primary btn-sm">
              <Icon name="lucide:timer-reset" class="h-4 w-4" />Evaluation extensions
            </NuxtLink>
          </div>

          <div class="stats stats-vertical border border-base-200 bg-base-200/30 shadow-none sm:stats-horizontal">
            <div v-for="metric in metrics" :key="metric.label" class="stat py-4">
              <div class="stat-figure text-base-content/35"><Icon :name="metric.icon" class="h-5 w-5" /></div>
              <div class="stat-title text-xs">{{ metric.label }}</div>
              <div class="stat-value text-2xl">{{ metric.value }}</div>
              <div class="stat-desc">{{ metric.description }}</div>
            </div>
          </div>
        </div>
      </section>

      <section class="card card-border bg-base-100 shadow-sm">
        <div class="card-body gap-4 p-5">
          <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(16rem,1fr)_14rem_10rem_14rem_auto]">
            <label class="input w-full">
              <Icon name="lucide:search" class="h-4 w-4 opacity-50" />
              <input v-model.trim="search" type="search" placeholder="Search title, number or entity" />
            </label>
            <select v-model="companyUuid" class="select w-full" aria-label="Procurement entity">
              <option value="">All procurement entities</option>
              <option v-for="company in companies" :key="company.uuid" :value="company.uuid">{{ company.name }}</option>
            </select>
            <select v-model="year" class="select w-full" aria-label="Tender year">
              <option value="">All years</option>
              <option v-for="option in years" :key="option" :value="option">{{ option }}</option>
            </select>
            <select v-model="status" class="select w-full" aria-label="Tender status">
              <option value="">All statuses</option>
              <option v-for="option in statuses" :key="option" :value="option">{{ label(option) }}</option>
            </select>
            <button class="btn btn-ghost" :disabled="!hasFilters" @click="clearFilters">
              <Icon name="lucide:list-restart" class="h-4 w-4" /> Clear
            </button>
          </div>

          <div v-if="errorMessage" class="alert alert-error">
            <Icon name="lucide:triangle-alert" class="h-5 w-5" />{{ errorMessage }}
          </div>

          <div v-if="loading && !rows.length" class="flex justify-center py-16">
            <span class="loading loading-spinner loading-lg" />
          </div>
          <div v-else-if="!rows.length" class="rounded-box border border-dashed border-base-300 py-16 text-center text-base-content/50">
            <Icon name="lucide:inbox" class="mx-auto mb-3 h-8 w-8" />
            <p class="font-medium">No tenders match these filters</p>
            <p class="mt-1 text-sm">Try a different entity, year or workflow status.</p>
          </div>
          <div v-else class="overflow-x-auto">
            <table class="table table-sm">
              <thead>
                <tr><th>Tender</th><th>Procurement entity</th><th>Method</th><th>Current stage</th><th class="text-center">Responses</th><th>Closing</th><th class="text-right">Action</th></tr>
              </thead>
              <tbody>
                <tr v-for="tender in rows" :key="tender.uuid" class="align-middle">
                  <td class="min-w-72">
                    <p class="font-semibold">{{ tender.title }}</p>
                    <div class="mt-1 flex flex-wrap items-center gap-2 text-xs text-base-content/50">
                      <span class="font-mono">{{ tender.tendernumber || 'Number pending' }}</span>
                      <span>·</span><span>{{ tender.year }}</span><span>·</span><span>{{ tender.item_count }} item{{ tender.item_count === 1 ? '' : 's' }}</span>
                    </div>
                  </td>
                  <td class="min-w-52"><p class="font-medium">{{ tender.company?.name || '—' }}</p><p class="text-xs text-base-content/50">{{ tender.company?.regnumber || 'No registration number' }}</p></td>
                  <td class="min-w-44"><p>{{ tender.procurement_method?.name || 'Not set' }}</p><p class="text-xs text-base-content/50">{{ tender.procurement_group?.name || 'Unclassified' }}</p></td>
                  <td class="min-w-40"><p class="font-medium">{{ tender.current_stage }}</p><span :class="['badge badge-sm mt-1', statusBadge(tender.status)]">{{ label(tender.status) }}</span></td>
                  <td class="text-center"><span class="badge badge-outline badge-lg font-mono">{{ tender.response_count }}</span></td>
                  <td class="whitespace-nowrap"><p>{{ dateTime(tender.closing_at) }}</p><p v-if="tender.opening_at" class="text-xs text-base-content/50">Opens {{ dateTime(tender.opening_at) }}</p></td>
                  <td class="text-right"><NuxtLink :to="`/system-audits/tenders/${tender.uuid}`" class="btn btn-ghost btn-sm"><Icon name="lucide:eye" class="h-4 w-4" />View</NuxtLink></td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="pagination.total" class="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 pt-4">
            <p class="text-sm text-base-content/55">Showing {{ pagination.from }}–{{ pagination.to }} of {{ pagination.total }} tenders</p>
            <div class="join">
              <button class="btn join-item btn-sm" :disabled="page <= 1 || loading" @click="page--">Previous</button>
              <button class="btn join-item btn-sm btn-disabled">{{ page }} / {{ pagination.lastPage }}</button>
              <button class="btn join-item btn-sm" :disabled="page >= pagination.lastPage || loading" @click="page++">Next</button>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'System tender dashboard' })

const { can } = useCheckPermission()
const api = useSystemAuditHelper()
const canAccess = computed(() => can('can.access.systemtenders'))
const currentYear = new Date().getFullYear()
const years = Array.from({ length: 8 }, (_, index) => currentYear + 1 - index)
const statuses = ['DRAFT', 'METHOD_DETERMINED', 'PENDING_REVIEW', 'PENDING_APPROVAL', 'APPROVED', 'PUBLISHED', 'SUBMISSIONS_CLOSED', 'OPENED', 'UNDER_EVALUATION', 'EVALUATED', 'INTENTION_TO_AWARD', 'STANDSTILL', 'AWARDED', 'CONTRACTED', 'SUSPENDED', 'CANCELLATION_PENDING', 'CANCELLED']
const search = ref('')
const companyUuid = ref('')
const year = ref('')
const status = ref('')
const companies = ref([])
const rows = ref([])
const page = ref(1)
const loading = ref(false)
const errorMessage = ref('')
const summary = reactive({ total: 0, published: 0, awaiting_opening: 0, evaluation: 0, award: 0 })
const pagination = reactive({ total: 0, lastPage: 1, from: 0, to: 0 })
let searchTimer

const metrics = computed(() => [
  { label: 'All tenders', value: summary.total, description: 'Across current filters', icon: 'lucide:files' },
  { label: 'Published', value: summary.published, description: 'Accepting responses', icon: 'lucide:megaphone' },
  { label: 'Awaiting opening', value: summary.awaiting_opening, description: 'Submissions closed', icon: 'lucide:folder-key' },
  { label: 'Evaluation', value: summary.evaluation, description: 'Opened or under review', icon: 'lucide:clipboard-check' },
  { label: 'Award stage', value: summary.award, description: 'Intention through contract', icon: 'lucide:award' },
])
const hasFilters = computed(() => Boolean(search.value || companyUuid.value || year.value || status.value))
const label = value => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, letter => letter.toUpperCase())
const dateTime = value => value ? new Intl.DateTimeFormat('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Not set'
const statusBadge = value => {
  if (['AWARDED', 'CONTRACTED'].includes(value)) return 'badge-success'
  if (['CANCELLED', 'CANCELLATION_PENDING', 'SUSPENDED'].includes(value)) return 'badge-error'
  if (['PUBLISHED', 'SUBMISSIONS_CLOSED'].includes(value)) return 'badge-info'
  if (['OPENED', 'UNDER_EVALUATION', 'EVALUATED', 'INTENTION_TO_AWARD', 'STANDSTILL'].includes(value)) return 'badge-warning'
  return 'badge-ghost'
}

async function load() {
  loading.value = true
  errorMessage.value = ''
  const { data, error } = await api.listTenders({ search: search.value, company_uuid: companyUuid.value, year: year.value, status: status.value, page: page.value, per_page: 20 })
  loading.value = false
  if (error || data?.status === false) {
    errorMessage.value = error?.data?.message || data?.message || 'System tenders could not be loaded.'
    return
  }
  const result = data?.data ?? {}
  Object.assign(summary, result.summary ?? {})
  rows.value = result.tenders?.data ?? []
  pagination.total = result.tenders?.total ?? 0
  pagination.lastPage = result.tenders?.last_page ?? 1
  pagination.from = result.tenders?.from ?? 0
  pagination.to = result.tenders?.to ?? 0
}

function clearFilters() {
  search.value = ''
  companyUuid.value = ''
  year.value = ''
  status.value = ''
  page.value = 1
}

watch([companyUuid, year, status], () => { page.value = 1; load() })
watch(page, load)
watch(search, () => { page.value = 1; clearTimeout(searchTimer); searchTimer = setTimeout(load, 350) })
onMounted(async () => {
  if (!canAccess.value) return
  const companyResult = await api.companies()
  companies.value = companyResult.data?.data ?? []
  await load()
})
onBeforeUnmount(() => clearTimeout(searchTimer))
</script>
