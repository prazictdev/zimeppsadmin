<template>
  <div class="space-y-4">
    <header class="flex flex-col gap-3 rounded-xl border border-base-300 bg-base-100 px-4 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-3">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon :name="icon" class="h-5 w-5" /></span>
        <div><h1 class="text-lg font-bold">{{ title }}</h1><p class="text-xs text-base-content/50">{{ description }}</p></div>
      </div>
      <div class="flex items-center gap-2 self-end sm:self-auto">
        <label for="section-dashboard-year" class="text-xs font-medium text-base-content/55">Reporting year</label>
        <select id="section-dashboard-year" v-model.number="selectedYear" class="select select-sm w-24"><option v-for="year in years" :key="year" :value="year">{{ year }}</option></select>
        <button class="btn btn-sm" :disabled="loading" @click="refreshKey += 1"><span v-if="loading" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:refresh-cw" />Refresh</button>
      </div>
    </header>

    <DashboardsRevenue v-if="section === 'payments'" :selected-year="selectedYear" :refresh-key="refreshKey" @loading-change="loading = $event" />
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

const currentYear = new Date().getFullYear()
const selectedYear = ref(currentYear)
const years = Array.from({ length: 6 }, (_, index) => currentYear + 1 - index)
const refreshKey = ref(0)
const loading = ref(false)
</script>
