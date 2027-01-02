<template>
  <dialog ref="dialog" class="modal" aria-labelledby="revenue-invoice-title" @close="cancel">
    <div class="modal-box flex max-h-[90vh] w-11/12 max-w-6xl flex-col overflow-hidden p-0">
      <header class="flex items-start justify-between gap-4 border-b border-base-300 p-5">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-primary">{{ awaiting ? 'Awaiting verification' : 'Revenue collected' }} &middot; {{ query.currency }}</p>
          <h2 id="revenue-invoice-title" class="mt-1 text-lg font-bold">{{ label }}</h2>
          <p class="text-sm text-base-content/70">{{ query.start_date }} &ndash; {{ query.end_date }} UTC</p>
        </div>
        <button type="button" class="btn btn-sm btn-circle btn-ghost" aria-label="Close invoice details" @click="dialog.close()"><Icon name="lucide:x" /></button>
      </header>
      <div v-if="loading" role="status" class="flex items-center justify-center gap-2 p-12">
        <span class="loading loading-spinner" /> Loading invoices
      </div>
      <div v-else-if="error" role="alert" class="space-y-3 p-5">
        <p class="text-error">{{ error }}</p>
        <button type="button" class="btn btn-sm" @click="load(page)">Try again</button>
      </div>
      <template v-else-if="result">
        <div class="space-y-1 bg-base-200/50 px-5 py-3">
          <p class="font-bold tabular-nums">{{ query.currency }} {{ money(result.total_cents) }} &middot; {{ result.count }} {{ result.count === 1 ? 'invoice' : 'invoices' }}</p>
          <p class="text-xs text-base-content/70">{{ awaiting ? 'Included shows the balance still awaiting verification.' : 'Included shows the portion of each invoice counted in this total.' }}</p>
          <p v-if="result.total_cents !== expected" role="status" class="text-sm font-semibold">The total has changed since the dashboard loaded. Refresh the dashboard for the latest figures.</p>
        </div>
        <div class="min-h-0 overflow-auto">
          <table class="table table-sm">
            <thead class="sticky top-0 z-10 bg-base-100">
              <tr>
                <th class="pl-5">Invoice / customer</th>
                <th>Inventory item</th>
                <th class="text-right">Invoice total</th>
                <th>Settlement breakdown</th>
                <th class="pr-5 text-right">Included</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in result.invoices" :key="row.id">
                <td class="pl-5">
                  <strong class="whitespace-nowrap">{{ row.invoice_number }}</strong>
                  <p class="mt-1">{{ row.company || 'Customer unavailable' }}</p>
                  <p class="mt-1 whitespace-nowrap text-xs text-base-content/65">{{ awaiting ? 'Waiting since' : 'Settled' }} {{ row.date || 'Date unavailable' }}</p>
                </td>
                <td>{{ row.item }}</td>
                <td class="text-right tabular-nums">{{ money(row.total_cents) }}</td>
                <td class="min-w-64">
                  <p v-if="awaiting" class="mb-1 text-xs font-semibold">{{ row.received_cents ? 'Partially receipted' : 'Awaiting verification' }}</p>
                  <div v-for="method in methods.filter(m => row.settlements[m.key])" :key="method.key"
                    class="flex justify-between gap-4 text-xs" :class="{ 'font-bold text-primary': query.channel === method.key }">
                    <span>{{ method.label }}</span><span class="tabular-nums">{{ money(row.settlements[method.key]) }}</span>
                  </div>
                  <p v-if="row.receipts.length" class="mt-1 break-words text-xs text-base-content/65">Receipts &middot; {{ row.receipts.join(', ') }}</p>
                </td>
                <td class="pr-5 text-right font-bold tabular-nums text-primary">{{ money(row.included_cents) }}</td>
              </tr>
              <tr v-if="!result.invoices.length"><td class="p-6 text-center" colspan="5">No matching invoices on this page.</td></tr>
            </tbody>
          </table>
        </div>
        <footer class="flex items-center justify-between gap-2 border-t border-base-300 p-4">
          <button type="button" class="btn btn-sm" :disabled="page <= 1" @click="load(page - 1)">Previous</button>
          <span class="text-sm">Page {{ page }} of {{ result.last_page }}</span>
          <button type="button" class="btn btn-sm" :disabled="page >= result.last_page" @click="load(page + 1)">Next</button>
        </footer>
      </template>
    </div>
    <form method="dialog" class="modal-backdrop"><button>Close</button></form>
  </dialog>
</template>

<script setup>
defineProps({ methods: { type: Array, required: true } })
const client = useSanctumClient()
const dialog = ref(null)
const query = ref({})
const label = ref('')
const expected = ref(0)
const result = ref(null)
const page = ref(1)
const loading = ref(false)
const error = ref('')
const awaiting = computed(() => query.value.detail === 'awaiting')
const money = cents => (cents / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
let request

function cancel() {
  request?.abort()
}
onBeforeUnmount(cancel)

function open(filters, title, amount) {
  query.value = filters
  label.value = title
  expected.value = amount
  dialog.value.showModal()
  return load(1)
}

async function load(nextPage) {
  cancel()
  const controller = new AbortController()
  request = controller
  page.value = nextPage
  loading.value = true
  error.value = ''
  try {
    const response = await client('/api/v1/registrations/revenue', {
      query: { ...query.value, page: nextPage }, signal: controller.signal,
    })
    if (!controller.signal.aborted) result.value = response.data
  } catch (err) {
    if (!controller.signal.aborted) error.value = err.data?.message || 'Could not load the invoice breakdown.'
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}

defineExpose({ open })
</script>
