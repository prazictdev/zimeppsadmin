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
        <li v-if="showCrmLink || showDeedsLink" class="mt-1">
          <details :open="route.path.startsWith('/crm-sync') || route.path.startsWith('/deeds-credentials')">
            <summary class="gap-2 rounded-lg font-medium"><Icon name="lucide:plug" class="h-4 w-4 shrink-0" /> Integrations</summary>
            <ul class="mt-1">
              <li v-if="showCrmLink"><NuxtLink to="/crm-sync" :class="['gap-2 rounded-md text-sm', route.path === '/crm-sync' ? 'bg-primary text-primary-content' : '']" @click="$emit('close')"><Icon name="lucide:refresh-cw" class="h-4 w-4 shrink-0" /> CRM synchronization</NuxtLink></li>
              <li v-if="showDeedsLink"><NuxtLink to="/deeds-credentials" :class="['gap-2 rounded-md text-sm', route.path === '/deeds-credentials' ? 'bg-primary text-primary-content' : '']" @click="$emit('close')"><Icon name="lucide:key-round" class="h-4 w-4 shrink-0" /> Deeds credentials</NuxtLink></li>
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
const { can } = useAbility()
const { logoutUser } = useAuthHelper()
const visibleModules = computed(() => user.value?.data?.modules ?? [])
const hasModuleLink = path => visibleModules.value.some(module => (module.submodules ?? []).some(submodule => submodule.url === path))
const showCrmLink = computed(() => can('can.access.crm-sync') && !hasModuleLink('/crm-sync'))
const showDeedsLink = computed(() => can('can.access.deeds-credentials') && !hasModuleLink('/deeds-credentials'))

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
