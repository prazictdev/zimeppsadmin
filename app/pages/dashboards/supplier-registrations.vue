<template>
  <div class="space-y-4">
    <header class="rounded-2xl border border-base-300 bg-base-100 shadow-sm">
      <div class="flex flex-col gap-4 px-5 py-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex items-start gap-3">
          <span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon name="lucide:building-2" class="h-5 w-5" /></span>
          <div><h1 class="text-xl font-bold tracking-tight">Supplier registration dashboard</h1><p class="mt-1 text-sm text-base-content/55">Bidder growth, category demand, approval flow, and supplier diversity.</p></div>
        </div>
        <div class="grid grid-cols-2 gap-2 sm:flex sm:items-end">
          <label class="form-control"><span class="mb-1 text-[11px] font-medium text-base-content/50">Reporting year</span><select v-model.number="selectedYear" class="select select-bordered select-sm w-full sm:w-28"><option v-for="year in years" :key="year" :value="year">{{ year }}</option></select></label>
          <label class="form-control"><span class="mb-1 text-[11px] font-medium text-base-content/50">New bidder window</span><select v-model="companyWindow" class="select select-bordered select-sm w-full sm:w-36"><option value="today">Today</option><option value="1h">Last 1 hour</option><option value="3h">Last 3 hours</option><option value="7d">Last 7 days</option></select></label>
          <button type="button" class="btn btn-sm col-span-2 sm:col-auto" :disabled="loading" @click="refreshKey += 1"><span v-if="loading" class="loading loading-spinner loading-xs"></span><Icon v-else name="lucide:refresh-cw" class="h-4 w-4" />Refresh</button>
        </div>
      </div>
    </header>
    <DashboardsSupplierRegistration :selected-year="selectedYear" :company-window="companyWindow" :refresh-key="refreshKey" @loading-change="loading = $event" />
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Supplier Registration Dashboard' })
const currentYear = new Date().getFullYear()
const selectedYear = ref(currentYear)
const years = Array.from({ length: 7 }, (_, index) => currentYear + 1 - index)
const companyWindow = ref('today')
const refreshKey = ref(0)
const loading = ref(false)
</script>
