<template>
  <div class="space-y-3">
    <header class="border-b border-base-300 bg-base-100 px-4 py-4 sm:px-5">
      <div class="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div class="flex items-start gap-3">
          <span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#126B45] text-white"><Icon name="lucide:radio-tower" class="h-5 w-5" /></span>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-xl font-bold tracking-tight">Supplier registration live</h1>
              <span class="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2 py-1 text-[11px] font-semibold text-success"><span class="h-1.5 w-1.5 animate-pulse rounded-full bg-success"></span>Live</span>
            </div>
            <p class="mt-1 text-sm text-base-content/55">Bidder activity, supplier-category demand and registration decisions.</p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 sm:flex sm:items-end">
          <label class="form-control"><span class="mb-1 text-[11px] font-medium text-base-content/55">Registration session</span><select v-model.number="selectedSessionYear" class="select select-bordered select-sm w-full sm:w-44" :disabled="!registrationSessions.length"><option v-if="!registrationSessions.length" :value="null">Loading sessions…</option><option v-for="session in registrationSessions" :key="session.id" :value="session.year">{{ session.year }} · {{ sessionLabel(session.window_status) }}</option></select></label>
          <label class="form-control"><span class="mb-1 text-[11px] font-medium text-base-content/55">New bidders</span><select v-model="companyWindow" class="select select-bordered select-sm w-full sm:w-36"><option value="today">Today</option><option value="1h">Last 1 hour</option><option value="3h">Last 3 hours</option><option value="7d">Last 7 days</option></select></label>
          <button type="button" class="btn btn-sm col-span-2 sm:col-auto" :disabled="loading" @click="refreshKey += 1"><span v-if="loading" class="loading loading-spinner loading-xs"></span><Icon v-else name="lucide:refresh-cw" class="h-4 w-4" />Refresh</button>
        </div>
      </div>
    </header>

    <DashboardsSupplierRegistration :selected-session-year="selectedSessionYear" :company-window="companyWindow" :refresh-key="refreshKey" @loading-change="loading = $event" @sessions-change="setSessions" />
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Supplier Registration Live Dashboard' })
const registrationSessions = ref([])
const selectedSessionYear = ref(null)
const companyWindow = ref('today')
const refreshKey = ref(0)
const loading = ref(false)
const sessionLabel = status => ({ OPEN: 'Open', SCHEDULED: 'Scheduled', CLOSED: 'Closed', INACTIVE: 'Inactive' })[status] ?? status
const setSessions = ({ sessions, selectedYear }) => {
  registrationSessions.value = sessions
  if (!selectedSessionYear.value || !sessions.some(session => session.year === selectedSessionYear.value)) selectedSessionYear.value = selectedYear ?? sessions[0]?.year ?? null
}
</script>
