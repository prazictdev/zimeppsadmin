<template>
  <div class="flex h-full flex-col">
    <!-- Sidebar header -->
    <div class="flex min-h-20 items-center justify-between border-b border-base-300 px-4 py-3">
      <NuxtLink to="/" class="flex min-w-0 items-center gap-3" @click="$emit('close')">
        <img
          v-if="showLogoImage"
          :src="imgUrl"
          alt="Zimbabwe national emblem"
          class="h-11 w-11 shrink-0 object-contain"
          @error="onLogoError"
        />
        <div class="flex min-w-0 flex-col leading-tight">
          <span class="truncate text-sm font-bold text-base-content">ZimEpps Admin</span>
          <span class="text-[10px] font-medium uppercase tracking-wide text-base-content/60">Administration portal</span>
        </div>
      </NuxtLink>

      <!-- Close button — mobile only -->
      <button
        class="btn btn-ghost btn-sm lg:hidden"
        aria-label="Close sidebar"
        @click="$emit('close')"
      >
        <Icon name="lucide:x" class="h-4 w-4" />
      </button>
    </div>

    <!-- Nav links -->
    <nav class="flex-1 overflow-y-auto px-3 py-4">
      <ul class="menu w-full gap-1 p-0">
        <li>
          <NuxtLink
            to="/"
            :class="['gap-2 rounded-md', route.path === '/' ? 'bg-primary text-primary-content' : '']"
            @click="$emit('close')"
          >
            <Icon name="lucide:home" class="h-4 w-4 shrink-0" />
            <span>Home</span>
          </NuxtLink>
        </li>

        <li v-if="dashboardLinks.length" class="mt-1">
          <details :open="route.path.startsWith('/dashboards')">
            <summary class="gap-2 rounded-lg font-medium">
              <Icon name="lucide:chart-no-axes-combined" class="h-4 w-4 shrink-0" />
              Dashboards
            </summary>
            <ul class="mt-1">
              <li v-for="item in dashboardLinks" :key="item.to">
                <NuxtLink :to="item.to" :class="['gap-2 rounded-md text-sm', route.path === item.to ? 'bg-primary text-primary-content' : '']" @click="$emit('close')">
                  <Icon :name="item.icon" class="h-4 w-4 shrink-0" />
                  {{ item.label }}
                </NuxtLink>
              </li>
            </ul>
          </details>
        </li>

        <li v-if="can('can.access.financesettings')" class="mt-1">
          <NuxtLink
            to="/financesettings"
            :class="['gap-2 rounded-md font-medium', route.path.startsWith('/financesettings') ? 'bg-primary text-primary-content' : '']"
            @click="$emit('close')"
          >
            <Icon name="lucide:landmark" class="h-4 w-4 shrink-0" />
            <span>Finance settings</span>
          </NuxtLink>
        </li>

        <li v-for="module in visibleModules" :key="module.uuid" class="mt-1">
          <details :open="module.submodules.some(submodule => route.path.startsWith(submodule.url))">
            <summary class="gap-2 rounded-lg font-medium">
              <Icon :name="module.icon" class="h-4 w-4 shrink-0" />
              {{ module.name }}
            </summary>
            <ul class="mt-1">
              <li v-for="submodule in module.submodules" :key="submodule.uuid">
                <NuxtLink
                  :to="submodule.url"
                  :class="['gap-2 rounded-md text-sm', route.path === submodule.url ? 'bg-primary text-primary-content' : '']"
                  @click="$emit('close')"
                >
                  <Icon :name="submodule.icon" class="h-4 w-4 shrink-0" />
                  {{ submodule.name }}
                </NuxtLink>
              </li>
            </ul>
          </details>
        </li>
      </ul>
    </nav>

    <!-- Sidebar footer -->
    <div class="border-t border-base-200 px-4 py-3">
      <button class="btn btn-ghost btn-sm w-full justify-start gap-2 text-error" @click="logout">
        <Icon name="lucide:log-out" class="h-4 w-4" />
        Sign out
      </button>
    </div>
  </div>
</template>

<script setup>
defineEmits(['close'])

const route = useRoute()
const { user } = useSanctumAuth()
const { logoutUser } = useAuthHelper()
const { can } = useCheckPermission()
const visibleModules = computed(() => user.value?.data?.modules ?? [])
const dashboardLinks = computed(() => [
  { label: 'Supplier registrations', to: '/dashboards/supplier-registrations', icon: 'lucide:building-2', visible: can('can.access.supplierregistrations') || can('can.process.supplierregistrations') },
  { label: 'Annual Procurement Plans', to: '/dashboards/annual-procurement-plans', icon: 'lucide:clipboard-list', visible: can('can.review.annualprocurementplans') || can('can.review.plans') || can('can.approve.plans') || can('can.view.recommendations') },
  { label: 'Payments', to: '/dashboards/payments', icon: 'lucide:badge-dollar-sign', visible: can('can.verify.payments') },
  { label: 'Tenders', to: '/dashboards/tenders', icon: 'lucide:gavel', visible: can('can.access.tenders') },
].filter(item => item.visible))

const imgUrl = ref('/img/nationalemblem.png')
const showLogoImage = ref(true)

const onLogoError = () => {
  showLogoImage.value = false
}

const logout = async () => {
  const { ok } = await logoutUser()
  if (ok) {
    await navigateTo('/login')
  }
}
</script>
