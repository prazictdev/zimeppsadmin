<template>
  <div class="space-y-5">
    <header>
      <h1 class="text-2xl font-semibold">Deeds verification credentials</h1>
      <p class="mt-1 text-sm text-base-content/60">Generate the access token used for Companies and Deeds verification.</p>
    </header>
    <div v-if="!canAccess" class="alert alert-error" role="alert">You do not have permission to view deeds credentials.</div>
    <div v-else class="grid gap-4 lg:grid-cols-2">
      <div class="card border border-base-300 bg-base-100">
        <div class="card-body">
          <h2 class="card-title text-base"><Icon name="lucide:key-round" class="h-5 w-5 text-primary" /> Token status</h2>
          <div v-if="loading" class="skeleton h-24" />
          <div v-else-if="loadError" class="alert alert-error text-sm">{{ loadError }}</div>
          <dl v-else class="mt-2 divide-y divide-base-200 text-sm">
            <div class="flex justify-between gap-3 py-3"><dt>Connection</dt><dd class="badge badge-sm" :class="statusTone">{{ statusLabel }}</dd></div>
            <div class="flex justify-between gap-3 py-3"><dt>Username</dt><dd class="break-all font-medium">{{ credential?.username || '—' }}</dd></div>
            <div class="flex justify-between gap-3 py-3"><dt>Generated</dt><dd>{{ formatDate(credential?.generated_at) }}</dd></div>
            <div class="flex justify-between gap-3 py-3"><dt>Expires</dt><dd>{{ formatDate(credential?.expires_at) }}</dd></div>
          </dl>
          <p class="text-xs text-base-content/55">The access token and password are stored encrypted. Expired tokens are refreshed automatically using the saved credentials.</p>
          <button class="btn btn-sm btn-ghost self-start" :disabled="loading || saving" @click="load"><Icon name="lucide:refresh-cw" class="h-4 w-4" /> Refresh status</button>
        </div>
      </div>
      <div v-if="canEdit" class="card border border-base-300 bg-base-100">
        <form class="card-body gap-4" @submit.prevent="generate">
          <h2 class="card-title text-base">Generate token</h2>
          <label class="form-control gap-1"><span class="text-sm font-medium">Deeds username</span><input v-model.trim="username" class="input input-bordered w-full" type="text" autocomplete="off" required maxlength="255" /></label>
          <label class="form-control gap-1"><span class="text-sm font-medium">Deeds password</span><input v-model="password" class="input input-bordered w-full" type="password" autocomplete="new-password" required maxlength="1024" /></label>
          <div v-if="error" class="alert alert-error text-sm" role="alert">{{ error }}</div>
          <button type="submit" class="btn btn-primary self-start" :disabled="saving || loading"><span v-if="saving" class="loading loading-spinner loading-sm" /><Icon v-else name="lucide:key-round" class="h-4 w-4" /> Generate and save token</button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Deeds verification credentials' })
const { canAccess, canEdit } = useCheckPermission('deeds-credentials')
const client = useSanctumClient()
const toast = useToast()
const credential = ref(null)
const username = ref('')
const password = ref('')
const loading = ref(false)
const saving = ref(false)
const loadError = ref('')
const error = ref('')
const statusLabel = computed(() => ({ ACTIVE: 'Active', EXPIRED: 'Expired', NOT_CONFIGURED: 'Not configured' })[credential.value?.status] ?? 'Not configured')
const statusTone = computed(() => ({ ACTIVE: 'badge-success badge-soft', EXPIRED: 'badge-warning badge-soft' })[credential.value?.status] ?? 'badge-ghost')
function formatDate(value) { return value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }) : '—' }
async function load() {
  if (!canAccess.value) return
  loading.value = true
  loadError.value = ''
  try {
    const response = await client('/api/v1/deeds-credentials')
    credential.value = response.data
    username.value = credential.value.username ?? ''
  } catch (exception) { loadError.value = exception?.data?.message ?? 'Could not load token status.' }
  finally { loading.value = false }
}
async function generate() {
  if (!canEdit.value || saving.value) return
  saving.value = true
  error.value = ''
  try {
    const response = await client('/api/v1/deeds-credentials/generate', { method: 'POST', body: { username: username.value, password: password.value } })
    credential.value = response.data
    password.value = ''
    toast.success({ title: 'Token generated', message: response.message, position: 'topRight', layout: 2 })
  } catch (exception) { error.value = exception?.data?.message ?? 'Token generation failed.' }
  finally { saving.value = false }
}
onMounted(load)
</script>
