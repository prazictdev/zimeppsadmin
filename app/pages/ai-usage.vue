<template>
  <section class="mx-auto max-w-screen-2xl space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">Supplier chat usage</h1>
        <p class="mt-1 text-sm text-base-content/65">Daily activity in Zimbabwe time · Limits reset at midnight</p>
      </div>
      <div v-if="ready && canAccess" class="flex items-center gap-3">
        <span v-if="report" class="text-xs text-base-content/65">Updated {{ time(report.generated_at) }}</span>
        <button class="btn btn-outline btn-sm" :disabled="loading" @click="refresh">
          <span v-if="loading" class="loading loading-spinner loading-xs" />
          <Icon v-else name="lucide:refresh-cw" /> Refresh
        </button>
      </div>
    </header>
    <p v-if="!ready" role="status">Checking access…</p>
    <p v-else-if="!canAccess" class="alert alert-warning" role="alert">You do not have permission to view supplier chat activity.</p>
    <p v-else-if="error" role="alert" class="alert alert-error">{{ error }}</p>
    <p v-else-if="!report" role="status">Loading supplier activity…</p>
    <div v-else class="space-y-5" :aria-busy="loading">
      <div class="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <section class="min-w-0 rounded-xl border border-base-300 bg-base-100 p-4 sm:p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="font-semibold">{{ dateLabel(report.day, true) }}</h2>
            <div class="join" aria-label="Chart metric">
              <button v-for="key in ['tokens','messages']" :key="key" class="btn join-item btn-xs capitalize"
                :aria-pressed="metric === key" :class="metric === key ? 'btn-primary' : 'btn-ghost'" @click="metric = key">{{ key }}</button>
            </div>
          </div>
          <div class="my-4 flex flex-wrap items-baseline gap-x-3 tabular-nums">
            <strong class="text-3xl tracking-tight text-primary">{{ number(report.summary[metric]) }}</strong>
            <span class="text-sm">{{ metric === 'tokens' ? 'AI tokens' : 'messages' }}</span>
            <span class="text-sm text-base-content/65">· {{ number(report.summary[secondary]) }} {{ secondary }}</span>
          </div>
          <div class="grid grid-cols-7 gap-1" aria-label="Select a reporting day">
            <button v-for="day in report.trend" :key="day.day" :disabled="loading" :aria-pressed="day.day === report.day"
              :aria-label="dateLabel(day.day, true) + ' · ' + number(day[metric]) + ' ' + metric"
              class="group min-w-0 rounded-md py-2 text-xs hover:bg-base-200 focus-visible:outline-primary"
              :class="{ 'bg-primary/5 font-semibold text-primary': day.day === report.day }" @click="load(day.offset, report.view)">
              <span class="block tabular-nums">{{ compact(day[metric]) }}</span>
              <span class="my-2 flex h-24 items-end justify-center border-b border-base-300">
                <span class="w-7/12 max-w-10 rounded-t transition-colors group-hover:bg-primary/70"
                  :class="day.day === report.day ? 'bg-primary' : 'bg-primary/25'"
                  :style="{ height: day[metric] ? Math.max(3, day[metric] / peak * 100) + '%' : '0' }" />
              </span>
              {{ day.offset ? dateLabel(day.day) : 'Today' }}
            </button>
          </div>
          <p class="mt-3 text-xs text-base-content/65">Select a day to update the questions and activity below.</p>
        </section>
        <section class="min-w-0 rounded-xl border border-base-300 bg-base-100 p-4 sm:p-5">
          <div class="flex items-baseline justify-between gap-2">
            <h2 class="font-semibold">Frequently asked questions</h2>
            <span class="text-xs text-base-content/65">Requests</span>
          </div>
          <ol v-if="report.faqs.length" class="mt-3 max-h-64 divide-y divide-base-200 overflow-y-auto pr-1">
            <li v-for="(item, index) in report.faqs" :key="item.faq" class="flex gap-3 py-3 text-sm">
              <span class="text-base-content/50 tabular-nums">{{ index + 1 }}</span>
              <div class="flex-1">
                <div class="flex justify-between gap-2"><span>{{ item.faq }}</span><strong>{{ number(item.hits) }}</strong></div>
                <div class="mt-2 h-1 rounded-full bg-base-200"><div class="h-full rounded-full bg-info" :style="{ width: item.hits / report.faqs[0].hits * 100 + '%' }" /></div>
              </div>
            </li>
          </ol>
          <p v-else class="mt-8 text-sm text-base-content/65">No guidance questions recorded for this day.</p>
        </section>
      </div>
      <section class="overflow-hidden rounded-xl border border-base-300 bg-base-100">
        <div class="grid grid-cols-2 border-b border-base-300 sm:grid-cols-4">
          <button v-for="(name, key) in views" :key="key" :disabled="loading" :aria-pressed="report.view === key"
            class="flex flex-wrap items-center justify-between gap-2 border-b-2 p-4 text-sm font-semibold hover:bg-base-200"
            :class="report.view === key ? 'border-primary bg-primary/5 text-primary' : 'border-transparent'"
            @click="load(offset, key)">
            {{ name }}
            <span class="badge tabular-nums" :class="key === 'flags' && report.summary.flags ? 'badge-warning' : 'badge-ghost'">{{ number(report.summary[key]) }}</span>
          </button>
        </div>
        <div class="space-y-1 px-4 py-3 text-sm text-base-content/75">
          <p v-if="report.view === 'suppliers'">Each supplier’s usage includes all users who sent messages for that organisation.</p>
          <p v-else-if="report.view === 'flags'">Review users with at least {{ report.thresholds.daily }} daily limit blocks or {{ report.thresholds.minute }} minute limit blocks on this day. A flag alone does not establish abuse.</p>
          <p v-else>Daily limits apply across suppliers. An AI question needs at least {{ report.thresholds.minimum_tokens }} tokens remaining.</p>
          <p v-if="report.summary.unattributed">{{ number(report.summary.unattributed) }} messages predate supplier tracking. Their usage is included in user totals only.</p>
        </div>
        <div v-if="report.rows.length" class="overflow-x-auto">
          <table class="table tabular-nums">
            <thead class="bg-base-200/70">
              <tr><th>{{ suppliers ? 'Supplier' : 'User and suppliers' }}</th><th v-if="suppliers" class="text-right">Users</th>
                <th class="text-right">Messages</th><th class="text-right">AI tokens</th>
                <template v-if="!suppliers"><th class="text-right">Minute blocks</th><th class="text-right">Daily blocks</th><th>Status</th></template>
                <th v-else>Share of tokens</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in report.rows" :key="row.actor ?? row.organization" class="hover:bg-base-200/40">
                <td class="min-w-48">
                  <div class="font-semibold">{{ suppliers ? row.suppliers[0] : row.user }} <span class="text-xs font-normal text-base-content/55">#{{ row.actor ?? row.organization }}</span></div>
                  <span v-if="!suppliers" class="text-xs text-base-content/65">{{ row.suppliers.join(', ') || 'Supplier unavailable' }}</span>
                </td>
                <td v-if="suppliers" class="text-right">{{ number(row.users) }}</td>
                <td class="text-right whitespace-nowrap">{{ number(row.messages) }}<span v-if="!suppliers" class="text-base-content/60"> / {{ number(row.message_limit) }}</span></td>
                <td class="text-right whitespace-nowrap font-semibold">{{ number(row.tokens) }}<span v-if="!suppliers" class="font-normal text-base-content/60"> / {{ number(row.token_limit) }}</span></td>
                <td v-if="suppliers"><div class="flex items-center gap-2"><progress class="progress progress-primary w-20" :value="row.tokens" :max="report.summary.tokens || 1" />{{ share(row.tokens) }}</div></td>
                <template v-else>
                  <td class="text-right">{{ number(row.minute_blocks) }}</td><td class="text-right">{{ number(row.daily_blocks) }}</td>
                  <td><div class="flex flex-wrap gap-1">
                    <span v-if="row.flagged" class="badge badge-warning badge-sm">Review</span>
                    <span v-if="row.messages >= row.message_limit" class="badge badge-soft badge-sm">Message limit</span>
                    <span v-if="row.token_limit - row.tokens < report.thresholds.minimum_tokens" class="badge badge-soft badge-sm">Token limit</span>
                    <span v-if="!row.flagged && !row.at_limit" class="text-xs">Within limits</span>
                  </div></td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="border-t border-base-200 p-8 text-center text-sm text-base-content/65">{{ empty[report.view] }}</p>
        <footer v-if="pages > 1" class="flex items-center justify-end gap-3 border-t border-base-300 p-3 text-sm">
          <button class="btn btn-sm" :disabled="loading || report.page <= 1" @click="load(offset, report.view, report.page - 1)">Previous</button>
          Page {{ report.page }} of {{ pages }}
          <button class="btn btn-sm" :disabled="loading || report.page >= pages" @click="load(offset, report.view, report.page + 1)">Next</button>
        </footer>
      </section>
    </div>
  </section>
</template>

<script setup>
import { storeToRefs } from 'pinia'
import { useAiUsageStore } from '~/stores/aiUsage'

definePageMeta({ layout: 'default' })
useHead({ title: 'Supplier chat usage' })
const { canAccess } = useCheckPermission('aiusage')
const store = useAiUsageStore()
const { report, loading, error } = storeToRefs(store)
const { load } = store
const views = { suppliers: 'Suppliers', users: 'Users', limits: 'At daily limit', flags: 'Suspected abuse' }
const empty = { suppliers: 'No supplier activity recorded.', users: 'No user activity recorded.', limits: 'No users reached a daily limit.', flags: 'No users met the review thresholds.' }
const metric = ref('tokens')
const secondary = computed(() => metric.value === 'tokens' ? 'messages' : 'tokens')
const peak = computed(() => Math.max(1, ...report.value.trend.map(day => day[metric.value])))
const suppliers = computed(() => report.value.view === 'suppliers')
const pages = computed(() => Math.ceil(report.value.summary[report.value.view] / 20))
const offset = computed(() => report.value?.trend.find(day => day.day === report.value.day)?.offset ?? 0)
const number = value => Number(value).toLocaleString('en-GB')
const compact = value => Number(value).toLocaleString('en-GB', { notation: 'compact', maximumFractionDigits: 1 })
const share = tokens => (100 * tokens / (report.value.summary.tokens || 1)).toFixed(1) + '%'
const dateLabel = (day, full = false) => new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', {
  timeZone: 'Africa/Harare', day: 'numeric', month: full ? 'long' : 'short', year: full ? 'numeric' : undefined,
})
const time = value => new Date(value).toLocaleTimeString('en-GB', { timeZone: 'Africa/Harare', hour: '2-digit', minute: '2-digit' })
const refresh = () => load(offset.value, report.value?.view, report.value?.page)
const ready = ref(false)
onMounted(() => {
  ready.value = true
  watch(canAccess, allowed => allowed ? load() : store.clear(), { immediate: true })
})
onUnmounted(store.clear)
</script>
