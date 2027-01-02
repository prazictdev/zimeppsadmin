<template>
  <div v-if="error" class="alert alert-error" role="alert">{{ error }}</div>
  <div v-else-if="!report" class="flex items-center justify-center gap-3 py-16" role="status">
    <span class="loading loading-spinner text-primary" /> Loading revenue
  </div>
  <div v-else class="space-y-5">
    <div class="grid gap-4 sm:grid-cols-2">
      <section v-for="code in report.currencies" :key="code" class="rounded-xl border border-base-300 bg-base-100 p-5 shadow-sm">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold">Revenue collected &middot; {{ dateLabel(report.start_date) }} &ndash; {{ dateLabel(report.end_date) }}</h2>
          <span class="badge badge-soft font-bold" :class="code === 'USD' ? 'badge-primary' : 'badge-info'">{{ code }}</span>
        </div>
        <button type="button" class="amount-link mt-2 break-words text-3xl tabular-nums"
          :aria-label="'View collected revenue invoices in ' + code" :disabled="!report.collected[code]?.count"
          @click="inspect('paid', code)">{{ money(report.collected[code]?.amount_cents) }}</button>
        <p class="mt-1 text-xs text-base-content/65">{{ number(report.collected[code]?.count) }} paid invoices</p>
        <div class="mt-4 flex h-2 overflow-hidden rounded-full bg-base-200" aria-hidden="true">
          <span v-for="method in methods" :key="method.key" :class="method.color" :style="{ width: share(method.key, code) + '%' }" />
        </div>
      </section>
    </div>
    <p v-if="report.unclassified_paid" class="alert alert-warning text-sm">{{ number(report.unclassified_paid) }} paid invoices excluded because the inventory item or account type is missing or unrecognised.</p>

    <div class="grid items-start gap-4 xl:grid-cols-2">
      <section class="min-w-0 overflow-hidden rounded-xl border border-base-300 bg-base-100 shadow-sm">
        <h2 class="px-5 pt-4 font-bold">Revenue by inventory item</h2>
        <p class="px-5 pb-3 text-xs text-base-content/65">Non-refundable items only. Amounts are in the original currency.</p>
        <RevenueTotals @inspect="(code, row) => inspect('paid', code, row)" :rows="report.revenue" :totals="report.collected" :currencies="report.currencies" empty="No non-refundable revenue for these dates." />
      </section>
      <section class="min-w-0 overflow-hidden rounded-xl border border-base-300 bg-base-100 shadow-sm">
        <h2 class="px-5 pt-4 font-bold">Revenue by payment method</h2>
        <p class="px-5 pb-3 text-xs text-base-content/65">Each percentage represents the share of that currency's revenue.</p>
        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead class="bg-base-200/60"><tr>
              <th class="pl-5">Method</th><th v-for="code in report.currencies" :key="code" class="text-right">{{ code }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="method in methods" :key="method.key">
                <th scope="row" class="pl-5 font-medium">
                  <span class="flex items-center gap-2"><span class="size-2.5 shrink-0 rounded-full" :class="method.color" />{{ method.label }}</span>
                </th>
                <td v-for="code in report.currencies" :key="code" class="text-right tabular-nums">
                  <button type="button" class="amount-link" :disabled="!report.channels[method.key][code]?.count"
                    :aria-label="'View ' + code + ' invoices for ' + method.label"
                    @click="inspect('paid', code, null, method)">{{ money(report.channels[method.key][code]?.amount_cents) }}</button>
                  <p class="text-xs text-base-content/65">{{ share(method.key, code).toFixed(1) }}%</p>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="border-t border-base-200 px-5 py-3 text-xs text-base-content/65">AI verification includes automatic bank matches. Wallet or other covers the balance with no confirmed payment method.</p>
      </section>
    </div>

    <section class="overflow-hidden rounded-xl border border-base-300 bg-base-100 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <div>
          <h2 class="flex items-center gap-2 font-bold">Invoices awaiting verification <span class="badge badge-neutral badge-sm">{{ number(report.wait.count) }}</span></h2>
          <p class="mt-1 text-xs text-base-content/65">Still waiting from the selected dates, including refundable items. Updated {{ timestamp(report.as_of) }}.</p>
        </div>
        <NuxtLink v-if="can('can.verify.payments')" to="/invoices" class="btn btn-sm btn-primary">Open verification queue <Icon name="lucide:arrow-up-right" /></NuxtLink>
      </div>
      <div v-if="report.wait.count" class="grid gap-3 px-5 pt-4 lg:grid-cols-3">
        <div class="rounded-lg border border-primary/20 bg-primary/5 p-4">
          <h3 class="text-xs font-semibold text-primary">Average waiting time</h3>
          <p class="my-1 text-2xl font-bold tabular-nums">{{ duration(report.wait.average_seconds) }}</p>
          <p class="text-xs text-base-content/70">Across {{ number(report.wait.timed) }} invoices with a recorded start time</p>
        </div>
        <div v-for="key in ['longest', 'shortest']" :key="key" class="rounded-lg border border-base-300 p-4">
          <h3 class="text-xs font-semibold" :class="key === 'longest' ? 'text-orange-700' : 'text-primary'">{{ key === 'longest' ? 'Longest wait' : 'Shortest wait' }}</h3>
          <template v-if="report.wait[key]">
            <p class="my-1 text-2xl font-bold tabular-nums">{{ duration(report.wait[key].seconds) }}</p>
            <button type="button" class="amount-link break-words text-left text-sm"
              @click="inspect('awaiting', report.wait[key].currency, null, null, report.wait[key])">
              {{ report.wait[key].invoice_number }} &middot; {{ report.wait[key].currency }} {{ money(report.wait[key].amount_cents) }}
            </button>
            <p class="mt-1 text-xs text-base-content/65">{{ report.wait[key].item }} &middot; Since {{ timestamp(report.wait[key].since) }}</p>
          </template>
          <p v-else>Time unavailable</p>
        </div>
      </div>
      <p v-if="report.wait.count" class="px-5 py-3 text-xs text-base-content/65">
        Waits start at the latest active proof submission.
        <span v-if="report.wait.estimated">For {{ report.wait.estimated }} invoices without a submission time, the estimate starts at invoice creation.</span>
        Amounts below exclude receipted funds.
      </p>
      <RevenueTotals @inspect="(code, row) => inspect('awaiting', code, row)" :rows="report.awaiting" :totals="report.outstanding" :currencies="report.currencies" empty="No invoices from these dates are awaiting verification." />
    </section>
    <RevenueInvoices ref="invoices" :methods="methods" />
  </div>
</template>

<script setup>
import RevenueInvoices from './RevenueInvoices.vue'
import RevenueTotals from './RevenueTotals.vue'

const props = defineProps({ startDate: { type: String, required: true }, endDate: { type: String, required: true }, refreshKey: Number })
const emit = defineEmits(['loading-change'])
const { can } = useCheckPermission()
const client = useSanctumClient()
const report = ref(null)
const error = ref('')
const methods = [
  { key: 'online', label: 'Online payments', color: 'bg-emerald-600' },
  { key: 'manual', label: 'Manually verified bank transfers', color: 'bg-blue-600' },
  { key: 'automatic', label: 'AI-verified bank transfers', color: 'bg-violet-500' },
  { key: 'other', label: 'Wallet or other', color: 'bg-slate-400' },
]
const invoices = ref(null)
function inspect(detail, currency, row, method, invoice) {
  const data = report.value
  const query = { detail, currency, start_date: data.start_date, end_date: data.end_date }
  let cell = (detail === 'paid' ? data.collected : data.outstanding)[currency]
  if (row) {
    query.item_id = row.id
    cell = row.totals[currency]
  } else if (method) {
    query.channel = method.key
    cell = data.channels[method.key][currency]
  } else if (invoice) {
    query.invoice_id = invoice.invoice_id
    cell = invoice
  }
  const label = row?.name || method?.label || invoice?.invoice_number || 'All inventory items'
  invoices.value.open(query, label, cell.amount_cents)
}
const number = value => (value ?? 0).toLocaleString('en-GB')
const money = cents => ((cents ?? 0) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateLabel = value => new Date(value).toLocaleDateString('en-GB', { dateStyle: 'medium', timeZone: 'UTC' })
const timestamp = value => new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
function duration(seconds) {
  if (seconds == null) return 'Unavailable'
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  return [hours >= 24 && Math.floor(hours / 24) + 'd', hours > 0 && hours % 24 + 'h', minutes > 0 && minutes % 60 + 'm', minutes === 0 && seconds + 's'].filter(Boolean).join(' ')
}
function share(method, code) {
  const total = report.value.collected[code]?.amount_cents
  return total ? (report.value.channels[method][code]?.amount_cents ?? 0) * 100 / total : 0
}

watch(() => [props.startDate, props.endDate, props.refreshKey], async ([start, end], _, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  emit('loading-change', true)
  error.value = ''
  report.value = null
  try {
    const result = await client('/api/v1/registrations/revenue', { query: { start_date: start, end_date: end }, signal: controller.signal })
    if (!controller.signal.aborted) report.value = result.data
  } catch (err) {
    if (!controller.signal.aborted) error.value = err.data?.message || 'Revenue could not be loaded. Please refresh.'
  } finally {
    if (!controller.signal.aborted) emit('loading-change', false)
  }
}, { immediate: true })
</script>

<style scoped>
:deep(.amount-link) {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
:deep(.amount-link:enabled) {
  cursor: pointer;
  color: var(--color-primary);
  text-decoration: underline;
  text-decoration-color: color-mix(in srgb, currentColor 35%, transparent);
  text-underline-offset: 4px;
}
:deep(.amount-link:enabled:hover) {
  text-decoration-color: currentColor;
}
</style>
