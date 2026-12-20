<template>
  <div class="space-y-4">
    <DashboardsMyTasks />

    <section v-if="dashboardLinks.length" class="rounded-xl border border-base-300 bg-base-100 px-4 py-3 shadow-sm">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 class="text-sm font-bold">Specialist dashboards</h2><p class="mt-0.5 text-xs text-base-content/45">Open organisation-wide statistics from the Dashboards menu or use these shortcuts.</p></div>
        <div class="flex flex-wrap gap-2">
          <NuxtLink v-for="item in dashboardLinks" :key="item.to" :to="item.to" class="btn btn-sm btn-ghost"><Icon :name="item.icon" />{{ item.label }}</NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'My Dashboard' })

const { can } = useCheckPermission()
const dashboardLinks = computed(() => [
  { label: 'Supplier registrations', to: '/dashboards/supplier-registrations', icon: 'lucide:building-2', visible: can('can.access.supplierregistrations') || can('can.process.supplierregistrations') },
  { label: 'Annual Procurement Plans', to: '/dashboards/annual-procurement-plans', icon: 'lucide:clipboard-list', visible: can('can.review.annualprocurementplans') || can('can.review.plans') || can('can.approve.plans') || can('can.view.recommendations') },
  { label: 'Payments', to: '/dashboards/payments', icon: 'lucide:badge-dollar-sign', visible: can('can.verify.payments') },
  { label: 'Tenders', to: '/dashboards/tenders', icon: 'lucide:gavel', visible: can('can.access.tenders') },
].filter(item => item.visible))
</script>
