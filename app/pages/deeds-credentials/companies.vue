<template>
  <div class="space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <NuxtLink to="/deeds-credentials" class="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          <Icon name="lucide:arrow-left" /> Deeds integrations
        </NuxtLink>
        <h1 class="mt-1 text-2xl font-semibold">Deeds company statistics</h1>
      </div>
      <button v-if="canAccess" class="btn btn-sm btn-outline" :disabled="loading" @click="load">
        <Icon name="lucide:refresh-cw" :class="{ 'animate-spin': loading }" /> Refresh statistics
      </button>
    </header>

    <div v-if="!canAccess" role="alert" class="alert alert-error">You do not have permission to view Deeds company statistics.</div>
    <div v-else-if="error && !stats" role="alert" class="alert alert-error">{{ error }}</div>
    <div v-else-if="!stats" class="space-y-4" role="status">
      <span class="sr-only">Loading company statistics</span>
      <div class="skeleton h-24" />
      <div class="skeleton h-72" />
    </div>
    <template v-else>
      <div v-if="error" role="alert" class="alert alert-warning">{{ error }}</div>
      <section class="flex flex-wrap items-center justify-between gap-5 rounded-box border border-base-300 bg-base-100 p-5" aria-label="CIPZ sync">
        <div class="flex items-center gap-3">
          <Icon name="lucide:clock" class="size-6 shrink-0 text-primary" />
          <div>
            <h2 class="text-sm text-base-content/70">Last successful CIPZ sync</h2>
            <time v-if="sync" :datetime="sync.completed_at" class="font-semibold">{{ dateFormat.format(new Date(sync.completed_at)) }} CAT</time>
            <p v-else class="font-medium">No successful sync recorded yet</p>
          </div>
        </div>
        <dl v-if="sync" class="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div v-for="item in syncMetrics" :key="item.label">
            <dt class="text-base-content/70">{{ item.label }}</dt>
            <dd class="text-lg font-semibold tabular-nums">{{ number.format(item.value) }}</dd>
          </div>
        </dl>
      </section>

      <div v-if="!stats.total" class="rounded-box border border-base-300 p-10 text-center">No company records have been imported yet.</div>
      <template v-else>
        <dl class="grid gap-4 sm:grid-cols-3">
          <div v-for="item in metrics" :key="item.label" class="rounded-box border border-base-300 bg-base-100 p-5">
            <dt class="flex items-center gap-2 text-sm text-base-content/70">
              <Icon :name="item.icon" class="size-4 shrink-0 text-primary" /> {{ item.label }}
            </dt>
            <dd class="mt-2 text-3xl font-semibold tabular-nums">{{ number.format(item.value) }}</dd>
          </div>
        </dl>
        <section class="rounded-box border border-base-300 bg-base-100 p-5" aria-labelledby="people-coverage">
          <h2 id="people-coverage" class="text-lg font-semibold">Director and shareholder sync</h2>
          <dl class="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div v-for="metric in coverage" :key="metric.label">
              <dt class="text-sm text-base-content/70">{{ metric.label }}</dt>
              <dd class="mt-1 text-2xl font-semibold tabular-nums" :class="{ 'text-primary': metric.highlight }">
                {{ number.format(metric.count) }}
              </dd>
            </div>
          </dl>
          <p class="mt-3 text-xs text-base-content/65">Each figure counts companies. Completed syncs include empty lists.</p>
        </section>
        <div class="grid items-start gap-4 lg:grid-cols-2">
          <section v-for="group in groups" :key="group.title" class="rounded-box border border-base-300 bg-base-100 p-5">
            <h2 class="mb-4 text-lg font-semibold">{{ group.title }}</h2>
            <ul class="space-y-4">
              <li v-for="row in group.rows" :key="row.label">
                <div class="flex items-baseline justify-between gap-3 text-sm">
                  <span class="break-words">{{ row.label }}</span>
                  <span class="flex shrink-0 gap-3 font-medium tabular-nums">
                    {{ number.format(row.total) }}
                    <span class="w-16 text-right font-normal text-base-content/65">{{ share(row.total) }}</span>
                  </span>
                </div>
                <progress aria-hidden="true" :class="['progress mt-1.5 block h-1.5 w-full', group.color]" :value="row.total" :max="stats.total" />
              </li>
            </ul>
          </section>
        </div>
        <DeedsCompanyDirectory :statuses="stats.statuses" :types="stats.types" @synced="load" />
      </template>
    </template>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Deeds company statistics' })

const client = useSanctumClient()
const { canAccess } = useCheckPermission('deeds-credentials')
const stats = ref(null)
const loading = ref(false)
const error = ref('')
const number = new Intl.NumberFormat('en-GB')
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Harare', dateStyle: 'medium', timeStyle: 'medium',
})
const sync = computed(() => stats.value?.last_sync)
const syncMetrics = computed(() => [
  { label: 'Rows downloaded', value: sync.value.exported },
  { label: 'New or updated', value: sync.value.written },
])
const metrics = computed(() => [
  { label: 'Company records', value: stats.value.total, icon: 'lucide:building-2' },
  { label: 'With registration number', value: stats.value.with_registration_number, icon: 'lucide:file-check-2' },
  { label: 'Missing registration number', value: stats.value.total - stats.value.with_registration_number, icon: 'lucide:file-question-mark' },
])
const coverage = computed(() => [
  { label: 'Completed syncs', count: stats.value.details_synced },
  { label: 'With directors', count: stats.value.with_directors },
  { label: 'With shareholders', count: stats.value.with_shareholders },
  { label: 'With both', count: stats.value.with_both, highlight: true },
])
const groups = computed(() => [
  { title: 'Company status', rows: stats.value.statuses, color: 'progress-primary' },
  { title: 'Company type', rows: stats.value.types, color: 'progress-secondary' },
])

function share(count) {
  const percent = count * 100 / stats.value.total
  return percent < 0.01 ? '<0.01%' : percent.toFixed(2) + '%'
}

async function load() {
  if (!canAccess.value || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const response = await client('/api/v1/deeds-credentials/companies')
    if (!response?.data) throw new Error()
    stats.value = response.data
  } catch {
    error.value = 'Could not load company statistics. Refresh to try again.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>
