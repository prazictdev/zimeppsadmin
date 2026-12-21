<template>
  <div class="p-4 sm:p-6">
    <div class="mx-auto max-w-[1700px] space-y-4">
      <header class="overflow-hidden rounded-2xl border border-base-300 bg-base-100">
        <div class="flex flex-col gap-4 border-b border-base-200 px-5 py-5 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex min-w-0 items-start gap-3">
            <div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-success/10 text-success">
              <Icon name="lucide:landmark" class="h-5 w-5" />
            </div>
            <div>
              <div class="breadcrumbs py-0 text-xs text-base-content/50">
                <ul><li><NuxtLink to="/">Home</NuxtLink></li><li>Finance settings</li></ul>
              </div>
              <h1 class="mt-1 text-xl font-bold tracking-tight text-base-content">Finance reference desk</h1>
              <p class="mt-1 text-sm text-base-content/60">Live currencies, banking details, and exchange rates supplied by PRAZ CRM.</p>
            </div>
          </div>

          <div class="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            <label class="input input-bordered input-sm flex min-w-0 flex-1 items-center gap-2 lg:w-72">
              <Icon name="lucide:search" class="h-4 w-4 text-base-content/40" />
              <input v-model="search" type="search" class="grow" placeholder="Filter reference data" />
            </label>
            <button type="button" class="btn btn-sm border-base-300 bg-base-100" :disabled="loading" @click="load">
              <span v-if="loading" class="loading loading-spinner loading-xs"></span>
              <Icon v-else name="lucide:refresh-cw" class="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 divide-x divide-y divide-base-200 sm:grid-cols-3 lg:grid-cols-5 lg:divide-y-0">
          <div v-for="metric in metrics" :key="metric.label" class="flex min-h-24 items-center gap-3 px-5 py-4">
            <div :class="['h-9 w-1 shrink-0 rounded-full', metric.accent]"></div>
            <div class="min-w-0">
              <p class="text-2xl font-bold tabular-nums text-base-content">{{ metric.value }}</p>
              <p class="truncate text-xs text-base-content/55">{{ metric.label }}</p>
            </div>
          </div>
        </div>
      </header>

      <div v-if="errorMessage" role="alert" class="alert alert-error">
        <Icon name="lucide:circle-alert" class="h-5 w-5" />
        <span>{{ errorMessage }}</span>
        <button type="button" class="btn btn-sm" @click="load">Try again</button>
      </div>

      <template v-if="canAccess">
        <section class="rounded-2xl border border-base-300 bg-base-100">
          <div class="flex flex-col gap-3 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="font-semibold text-base-content">Exchange rates</h2>
              <p class="text-xs text-base-content/50">Newest CRM rate appears first. Invoice generation takes a snapshot of the selected rate.</p>
            </div>
            <div v-if="latestRate" class="flex items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-sm">
              <span class="text-base-content/55">Latest</span>
              <strong>{{ currencyName(latestRate.primarycurrency) }} → {{ currencyName(latestRate.secondarycurrency) }}</strong>
              <span class="font-bold tabular-nums text-warning">{{ formatNumber(latestRate.value, 4) }}</span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm min-w-[760px]">
              <thead><tr>
                <th><SortButton label="ID" :active="sorts.rates.key === 'id'" :direction="sorts.rates.direction" @click="setSort('rates', 'id')" /></th>
                <th><SortButton label="Base currency" :active="sorts.rates.key === 'primarycurrency.name'" :direction="sorts.rates.direction" @click="setSort('rates', 'primarycurrency.name')" /></th>
                <th><SortButton label="Quoted currency" :active="sorts.rates.key === 'secondarycurrency.name'" :direction="sorts.rates.direction" @click="setSort('rates', 'secondarycurrency.name')" /></th>
                <th class="text-right"><SortButton label="Rate" align="right" :active="sorts.rates.key === 'value'" :direction="sorts.rates.direction" @click="setSort('rates', 'value')" /></th>
                <th><SortButton label="Type" :active="sorts.rates.key === 'type'" :direction="sorts.rates.direction" @click="setSort('rates', 'type')" /></th>
                <th><SortButton label="Updated" :active="sorts.rates.key === 'updated_at'" :direction="sorts.rates.direction" @click="setSort('rates', 'updated_at')" /></th>
              </tr></thead>
              <tbody>
                <tr v-for="rate in sortedFiltered('rates', referenceData.exchange_rates)" :key="rate.id">
                  <td class="font-mono text-xs text-base-content/55">{{ rate.id }}</td>
                  <td class="font-medium">{{ currencyName(rate.primarycurrency) }}</td>
                  <td class="font-medium">{{ currencyName(rate.secondarycurrency) }}</td>
                  <td class="text-right font-semibold tabular-nums">{{ formatNumber(rate.value, 6) }}</td>
                  <td><span class="badge badge-ghost badge-sm">{{ rate.type || 'Standard' }}</span></td>
                  <td class="whitespace-nowrap text-xs text-base-content/55">{{ formatDate(rate.updated_at) }}</td>
                </tr>
                <EmptyRow v-if="sortedFiltered('rates', referenceData.exchange_rates).length === 0" :colspan="6" label="No exchange rates match this filter." />
              </tbody>
            </table>
          </div>
        </section>

        <div class="grid gap-4 xl:grid-cols-[0.85fr_1.15fr]">
          <section class="rounded-2xl border border-base-300 bg-base-100">
            <div class="border-b border-base-200 px-5 py-4">
              <h2 class="font-semibold">Currencies</h2>
              <p class="text-xs text-base-content/50">Currencies available for CRM financial records.</p>
            </div>
            <div class="overflow-x-auto">
              <table class="table table-sm min-w-[520px]">
                <thead><tr>
                  <th><SortButton label="Currency" :active="sorts.currencies.key === 'name'" :direction="sorts.currencies.direction" @click="setSort('currencies', 'name')" /></th>
                  <th><SortButton label="Status" :active="sorts.currencies.key === 'status'" :direction="sorts.currencies.direction" @click="setSort('currencies', 'status')" /></th>
                  <th><SortButton label="Updated" :active="sorts.currencies.key === 'updated_at'" :direction="sorts.currencies.direction" @click="setSort('currencies', 'updated_at')" /></th>
                </tr></thead>
                <tbody>
                  <tr v-for="currency in sortedFiltered('currencies', referenceData.currencies)" :key="currency.id">
                    <td><span class="font-semibold">{{ currency.name }}</span><span class="ml-2 text-xs text-base-content/40">#{{ currency.id }}</span></td>
                    <td><StatusBadge :status="currency.status" /></td>
                    <td class="whitespace-nowrap text-xs text-base-content/55">{{ formatDate(currency.updated_at) }}</td>
                  </tr>
                  <EmptyRow v-if="sortedFiltered('currencies', referenceData.currencies).length === 0" :colspan="3" label="No currencies match this filter." />
                </tbody>
              </table>
            </div>
          </section>

          <section class="rounded-2xl border border-base-300 bg-base-100">
            <div class="flex items-center justify-between border-b border-base-200 px-5 py-4">
              <div><h2 class="font-semibold">Bank directory</h2><p class="text-xs text-base-content/50">CRM banks used by settlement accounts.</p></div>
              <span class="badge badge-outline badge-sm">{{ referenceData.bank_account_types.length }} account types</span>
            </div>
            <div class="overflow-x-auto">
              <table class="table table-sm min-w-[620px]">
                <thead><tr>
                  <th><SortButton label="Bank" :active="sorts.banks.key === 'name'" :direction="sorts.banks.direction" @click="setSort('banks', 'name')" /></th>
                  <th><SortButton label="Status" :active="sorts.banks.key === 'status'" :direction="sorts.banks.direction" @click="setSort('banks', 'status')" /></th>
                  <th>Identifier</th>
                  <th><SortButton label="Updated" :active="sorts.banks.key === 'updated_at'" :direction="sorts.banks.direction" @click="setSort('banks', 'updated_at')" /></th>
                </tr></thead>
                <tbody>
                  <tr v-for="bank in sortedFiltered('banks', referenceData.banks)" :key="bank.id">
                    <td class="font-medium">{{ bank.name }}</td>
                    <td><StatusBadge :status="bank.status" /></td>
                    <td class="max-w-48 truncate font-mono text-[11px] text-base-content/45" :title="bank.uuid">{{ bank.uuid || '—' }}</td>
                    <td class="whitespace-nowrap text-xs text-base-content/55">{{ formatDate(bank.updated_at) }}</td>
                  </tr>
                  <EmptyRow v-if="sortedFiltered('banks', referenceData.banks).length === 0" :colspan="4" label="No banks match this filter." />
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <section class="rounded-2xl border border-base-300 bg-base-100">
          <div class="flex flex-col gap-2 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 class="font-semibold">Settlement bank accounts</h2><p class="text-xs text-base-content/50">Account, currency, and bank relationships returned by PRAZ CRM.</p></div>
            <div class="flex flex-wrap gap-1">
              <span v-for="type in referenceData.bank_account_types" :key="type" class="badge badge-ghost badge-sm">{{ type }}</span>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="table table-sm min-w-[1050px]">
              <thead><tr>
                <th><SortButton label="Bank" :active="sorts.accounts.key === 'bank.name'" :direction="sorts.accounts.direction" @click="setSort('accounts', 'bank.name')" /></th>
                <th><SortButton label="Account number" :active="sorts.accounts.key === 'account_number'" :direction="sorts.accounts.direction" @click="setSort('accounts', 'account_number')" /></th>
                <th><SortButton label="Account type" :active="sorts.accounts.key === 'account_type'" :direction="sorts.accounts.direction" @click="setSort('accounts', 'account_type')" /></th>
                <th><SortButton label="Currency" :active="sorts.accounts.key === 'currency.name'" :direction="sorts.accounts.direction" @click="setSort('accounts', 'currency.name')" /></th>
                <th>Account status</th><th>Record status</th>
                <th><SortButton label="Updated" :active="sorts.accounts.key === 'updated_at'" :direction="sorts.accounts.direction" @click="setSort('accounts', 'updated_at')" /></th>
              </tr></thead>
              <tbody>
                <tr v-for="account in sortedFiltered('accounts', referenceData.bank_accounts)" :key="account.id">
                  <td><span class="block font-medium">{{ account.bank?.name || 'Unknown bank' }}</span><span class="text-[11px] text-base-content/40">#{{ account.bank_id }}</span></td>
                  <td class="font-mono text-xs font-semibold">{{ account.account_number || '—' }}</td>
                  <td><span class="badge badge-outline badge-sm">{{ account.account_type || '—' }}</span></td>
                  <td class="font-medium">{{ account.currency?.name || '—' }}</td>
                  <td><StatusBadge :status="account.account_status" /></td>
                  <td><StatusBadge :status="account.status" /></td>
                  <td class="whitespace-nowrap text-xs text-base-content/55">{{ formatDate(account.updated_at) }}</td>
                </tr>
                <EmptyRow v-if="sortedFiltered('accounts', referenceData.bank_accounts).length === 0" :colspan="7" label="No bank accounts match this filter." />
              </tbody>
            </table>
          </div>
        </section>
      </template>

      <div v-else class="alert alert-error"><Icon name="lucide:lock-keyhole" /><span>You do not have permission to view finance settings.</span></div>
    </div>
    <Loader :loading="loading && !hasLoaded" />
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Finance settings' })

const { canAccess } = useCheckPermission('financesettings')
const { getFinanceReferenceData } = useFinanceSettingHelper()

const emptyReferenceData = () => ({ currencies: [], banks: [], bank_account_types: [], bank_accounts: [], exchange_rates: [] })
const referenceData = ref(emptyReferenceData())
const loading = ref(false)
const hasLoaded = ref(false)
const errorMessage = ref('')
const search = ref('')
const sorts = reactive({
  rates: { key: 'id', direction: 'desc' },
  currencies: { key: 'name', direction: 'asc' },
  banks: { key: 'name', direction: 'asc' },
  accounts: { key: 'bank.name', direction: 'asc' },
})

const metrics = computed(() => [
  { label: 'Currencies', value: referenceData.value.currencies.length, accent: 'bg-success' },
  { label: 'Banks', value: referenceData.value.banks.length, accent: 'bg-info' },
  { label: 'Account types', value: referenceData.value.bank_account_types.length, accent: 'bg-secondary' },
  { label: 'Bank accounts', value: referenceData.value.bank_accounts.length, accent: 'bg-warning' },
  { label: 'Exchange rates', value: referenceData.value.exchange_rates.length, accent: 'bg-error' },
])
const latestRate = computed(() => [...referenceData.value.exchange_rates].sort((a, b) => Number(b.id) - Number(a.id))[0] || null)

const valueAt = (row, path) => path.split('.').reduce((value, segment) => value?.[segment], row)
const setSort = (table, key) => {
  const current = sorts[table]
  current.direction = current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
  current.key = key
}
const sortedFiltered = (table, rows) => {
  const needle = search.value.trim().toLowerCase()
  const filtered = needle ? rows.filter(row => JSON.stringify(row).toLowerCase().includes(needle)) : rows
  const { key, direction } = sorts[table]
  return [...filtered].sort((left, right) => {
    const a = valueAt(left, key)
    const b = valueAt(right, key)
    const numeric = Number(a) - Number(b)
    const result = a !== '' && b !== '' && Number.isFinite(numeric) ? numeric : String(a ?? '').localeCompare(String(b ?? ''), undefined, { numeric: true })
    return direction === 'asc' ? result : -result
  })
}

const currencyName = currency => currency?.name || '—'
const formatNumber = (value, decimals = 2) => Number(value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: decimals })
const formatDate = value => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'

const load = async () => {
  if (!canAccess.value) return
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await getFinanceReferenceData()
    referenceData.value = { ...emptyReferenceData(), ...(response.data || {}) }
    hasLoaded.value = true
  } catch (error) {
    errorMessage.value = error?.data?.message || 'Finance reference data could not be loaded from PRAZ CRM.'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>
