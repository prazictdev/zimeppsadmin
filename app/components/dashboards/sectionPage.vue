<template>
  <div class="space-y-4">
    <header class="flex flex-col gap-3 rounded-xl border border-base-300 bg-base-100 px-4 py-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
      <div class="flex items-center gap-3">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon :name="icon" class="h-5 w-5" /></span>
        <div><h1 class="text-lg font-bold">{{ title }}</h1><p class="text-xs text-base-content/50">{{ description }}</p></div>
      </div>
      <form v-if="section === 'payments'" class="flex shrink-0 flex-wrap items-end gap-2" @submit.prevent="applyRange">
        <label class="grid gap-1 text-xs font-medium">
          Start date
          <input v-model="startDate" type="date" required class="input input-sm w-40" />
        </label>
        <label class="grid gap-1 text-xs font-medium">
          End date
          <input v-model="endDate" type="date" required :min="startDate" class="input input-sm w-40" />
        </label>
        <button type="submit" class="btn btn-primary btn-sm" :disabled="loading || !startDate || !endDate || reversed">
          <span v-if="loading" class="loading loading-spinner loading-xs" />
          <Icon v-else :name="changed ? 'lucide:filter' : 'lucide:refresh-cw'" />
          {{ changed ? 'Apply dates' : 'Refresh' }}
        </button>
        <p v-if="reversed" class="basis-full text-xs text-error" role="alert">End date must be on or after start date.</p>
      </form>
      <div v-else class="flex items-center gap-2 self-end sm:self-auto">
        <label for="section-dashboard-year" class="text-xs font-medium text-base-content/55">Reporting year</label>
        <select id="section-dashboard-year" v-model.number="selectedYear" class="select select-sm w-24"><option v-for="year in years" :key="year" :value="year">{{ year }}</option></select>
        <button class="btn btn-sm" :disabled="loading" @click="refreshKey += 1"><span v-if="loading" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:refresh-cw" />Refresh</button>
      </div>
    </header>

    <DashboardsRevenue v-if="section === 'payments'" :start-date="applied.start" :end-date="applied.end" :refresh-key="refreshKey" @loading-change="loading = $event" />
    <DashboardsRegulator v-else :section="section" :selected-year="selectedYear" :refresh-key="refreshKey" @loading-change="loading = $event" />
  </div>
</template>

<script setup>
defineProps({
  section: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  icon: { type: String, required: true },
})

const now = new Date()
const currentYear = now.getFullYear()
const today = now.toISOString().slice(0, 10)
const startDate = ref(today.slice(0, 4) + '-01-01')
const endDate = ref(today)
const applied = ref({ start: startDate.value, end: endDate.value })
const reversed = computed(() => Boolean(startDate.value && endDate.value && startDate.value > endDate.value))
const changed = computed(() => startDate.value !== applied.value.start || endDate.value !== applied.value.end)
function applyRange() {
  if (loading.value || !startDate.value || !endDate.value || reversed.value) return
  applied.value = { start: startDate.value, end: endDate.value }
  refreshKey.value++
}

const selectedYear = ref(currentYear)
const years = Array.from({ length: 6 }, (_, index) => currentYear + 1 - index)
const refreshKey = ref(0)
const loading = ref(false)
</script>
