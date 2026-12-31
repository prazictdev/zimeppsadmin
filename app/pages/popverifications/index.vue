<template>
  <div class="space-y-3">
    <header class="border-b border-base-300 bg-base-100 px-4 py-4 sm:px-5">
      <div class="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div class="flex items-start gap-3">
          <span class="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#126B45] text-white">
            <Icon name="lucide:receipt-text" class="h-5 w-5" />
          </span>
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h1 class="text-xl font-bold tracking-tight">Invoice operations</h1>
              <span class="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2 py-1 text-[11px] font-semibold text-success">
                <span class="h-1.5 w-1.5 rounded-full bg-success" />
                Live register
              </span>
            </div>
            <p class="mt-1 text-sm text-base-content/55">Invoice activity, settlement position and receipt work across every invoice type.</p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:flex xl:items-end">
          <label class="form-control col-span-2 sm:col-span-4 xl:w-64">
            <span class="mb-1 text-[11px] font-medium text-base-content/55">Find invoice</span>
            <span class="input input-sm input-bordered flex items-center gap-2">
              <Icon name="lucide:search" class="h-4 w-4 text-base-content/40" />
              <input v-model="searchInput" type="search" class="min-w-0 grow" placeholder="Number, company or reference" @input="onSearch" />
            </span>
          </label>
          <label class="form-control">
            <span class="mb-1 text-[11px] font-medium text-base-content/55">Invoice type</span>
            <select v-model="type" class="select select-sm select-bordered w-full xl:w-44" @change="reload">
              <option value="">All invoice types</option>
              <option v-for="invoiceType in invoiceTypes" :key="invoiceType" :value="invoiceType">{{ invoiceTypeLabel(invoiceType) }}</option>
            </select>
          </label>
          <label class="form-control">
            <span class="mb-1 text-[11px] font-medium text-base-content/55">Status</span>
            <select v-model="statusFilter" class="select select-sm select-bordered w-full xl:w-36" @change="reload">
              <option value="">All statuses</option>
              <option v-for="status in availableFilters.statuses" :key="status" :value="status">{{ statusLabel(status) }}</option>
            </select>
          </label>
          <label class="form-control">
            <span class="mb-1 text-[11px] font-medium text-base-content/55">Currency</span>
            <select v-model="currencyFilter" class="select select-sm select-bordered w-full xl:w-28" @change="reload">
              <option value="">All currencies</option>
              <option v-for="currency in availableFilters.currencies" :key="currency.id" :value="String(currency.id)">{{ currency.code }}</option>
            </select>
          </label>
          <button class="btn btn-sm mt-auto" :disabled="loading" @click="fetchList(meta.current_page)">
            <Icon name="lucide:refresh-cw" :class="['h-4 w-4', { 'animate-spin': loading }]" />
            Refresh
          </button>
        </div>
      </div>
    </header>

    <div v-if="!canAccess" role="alert" class="alert alert-error mx-3 lg:mx-4">
      <Icon name="lucide:alert-circle" />
      <span>You do not have permission to access this page.</span>
    </div>

    <div v-else class="space-y-3 px-3 pb-4 lg:px-4">
      <div class="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-base-content/50">
        <span class="inline-flex items-center gap-1.5"><span class="h-1.5 w-1.5 rounded-full bg-success" />Updated {{ lastUpdatedLabel }}</span>
        <span>{{ meta.total }} invoices in the current view</span>
      </div>

      <section class="flex snap-x gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3 xl:grid-cols-6">
        <button
          v-for="card in summaryCards"
          :key="card.label"
          type="button"
          :aria-pressed="card.active"
          :class="['relative min-w-52 snap-start overflow-hidden border bg-base-100 px-4 py-3 text-left sm:min-w-0', card.active ? 'border-[#126B45] ring-1 ring-[#126B45]/20' : 'border-base-300']"
          @click="applySummaryCard(card)"
        >
          <span :class="['absolute inset-y-0 left-0 w-1', card.accent]" />
          <div class="flex items-start justify-between gap-2">
            <div><p class="text-2xl font-bold leading-none tabular-nums text-[#17211C]">{{ card.value }}</p><p class="mt-2 text-xs font-medium text-base-content/65">{{ card.label }}</p></div>
            <Icon :name="card.icon" :class="['h-4 w-4', card.tone]" />
          </div>
          <p class="mt-2 truncate text-[10px] text-base-content/40">{{ card.note }}</p>
        </button>
      </section>

      <div class="grid gap-3 xl:grid-cols-12">
        <section class="border border-base-300 bg-base-100 xl:col-span-4">
          <div class="flex items-center gap-2 border-b border-base-200 px-4 py-3">
            <Icon name="lucide:layers-3" class="h-4 w-4 text-[#126B45]" />
            <div><h2 class="text-sm font-bold">Invoice types</h2><p class="text-[10px] text-base-content/45">Volume by source of charge</p></div>
          </div>
          <div class="divide-y divide-base-200">
            <button
              v-for="stat in statistics.by_type"
              :key="stat.type"
              type="button"
              :class="['grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left hover:bg-base-200/40', type === stat.type ? 'bg-success/5' : '']"
              @click="type = stat.type; reload()"
            >
              <span class="truncate text-xs font-medium">{{ invoiceTypeLabel(stat.type) }}</span>
              <strong class="rounded bg-base-200 px-2 py-1 text-xs tabular-nums">{{ stat.count }}</strong>
            </button>
            <div v-if="!statistics.by_type.length" class="grid min-h-44 place-items-center px-4 text-center text-xs text-base-content/45">No invoice types are available.</div>
          </div>
        </section>

        <section class="overflow-hidden border border-base-300 bg-base-100 xl:col-span-8">
          <div class="flex items-center gap-2 border-b border-base-200 px-4 py-3">
            <Icon name="lucide:landmark" class="h-4 w-4 text-[#247BA0]" />
            <div><h2 class="text-sm font-bold">Settlement position by currency</h2><p class="text-[10px] text-base-content/45">Invoice count and value at each payment stage</p></div>
          </div>
          <div v-if="statistics.by_status_currency.length" class="overflow-x-auto">
            <table class="table table-xs min-w-[650px]">
              <thead><tr><th>Status</th><th v-for="currency in statisticCurrencies" :key="currency">{{ currency }}</th><th class="text-right">Invoices</th></tr></thead>
              <tbody>
                <tr v-for="row in statusCurrencyRows" :key="row.status">
                  <td><span :class="['badge badge-xs', invoiceStatusBadge(row.status)]">{{ statusLabel(row.status) }}</span></td>
                  <td v-for="currency in statisticCurrencies" :key="currency">
                    <template v-if="row.currencies[currency]"><span class="font-semibold tabular-nums">{{ row.currencies[currency].count }}</span><span class="ml-1 text-[10px] text-base-content/45">{{ currency }} {{ formatAmount(row.currencies[currency].total) }}</span></template>
                    <span v-else class="text-base-content/25">—</span>
                  </td>
                  <td class="text-right font-bold tabular-nums">{{ row.count }}</td>
                </tr>
              </tbody>
              <tfoot><tr class="border-t-2 border-base-300 bg-base-200/60 font-bold"><td>Totals</td><td v-for="currency in statisticCurrencies" :key="currency" class="tabular-nums">{{ currencyTotalCount(currency) }} <span class="ml-1 text-[10px] font-normal text-base-content/45">{{ currency }} {{ formatAmount(currencyTotalValue(currency)) }}</span></td><td class="text-right tabular-nums">{{ statistics.total }}</td></tr></tfoot>
            </table>
          </div>
          <div v-else class="grid min-h-44 place-items-center px-4 text-center text-xs text-base-content/45">No settlement data is available for this view.</div>
        </section>
      </div>

      <section class="border border-base-300 bg-base-100">
        <div class="flex flex-col gap-3 border-b border-base-200 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div><h2 class="text-sm font-bold">Invoice register</h2><p class="text-[11px] text-base-content/60">Your picked invoices awaiting receipt appear first.</p></div>
          <div class="flex items-center justify-between gap-3 text-xs text-base-content/55 lg:justify-end">
            <span>{{ sortedItems.length }} shown</span>
            <span class="hidden sm:inline">{{ meta.total }} total</span>
          </div>
        </div>

        <div v-if="loading" class="flex justify-center py-16">
          <span class="loading loading-spinner loading-lg text-success" />
        </div>

        <div v-else-if="!sortedItems.length" class="py-16 text-center text-base-content/50">
          <Icon name="lucide:inbox" class="mx-auto mb-2 h-8 w-8" />
          <p class="font-medium">No invoices match this view</p>
          <p class="mt-1 text-xs">Change the invoice filters or search term to see more results.</p>
        </div>

        <template v-else>
          <div class="hidden overflow-visible xl:block">
            <table class="table table-xs">
              <thead>
                <tr class="border-base-200 bg-base-200/45 text-base-content/65">
                  <th><button class="flex items-center gap-1" @click="toggleSort('company')">Invoice / company <Icon :name="sortIcon('company')" /></button></th>
                  <th><button class="flex items-center gap-1" @click="toggleSort('type')">Invoice type <Icon :name="sortIcon('type')" /></button></th>
                  <th class="text-right"><button class="ml-auto flex items-center gap-1" @click="toggleSort('amount')">Amount <Icon :name="sortIcon('amount')" /></button></th>
                  <th><button class="flex items-center gap-1" @click="toggleSort('status')">Status <Icon :name="sortIcon('status')" /></button></th>
                  <th>Payment reference</th>
                  <th><button class="flex items-center gap-1" @click="toggleSort('submitted')">Issued / activity <Icon :name="sortIcon('submitted')" /></button></th>
                  <th class="text-right">Receipted</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="inv in sortedItems" :key="inv.id" class="border-base-200" :class="isMyPick(inv) ? 'bg-[#126B45]/10 hover:bg-[#126B45]/15' : 'hover:bg-base-200/35'">
                  <td class="max-w-64 py-2.5">
                    <p v-if="isMyPick(inv)" class="mb-1 flex items-center gap-1 text-xs font-bold text-[#126B45]"><Icon name="lucide:pin" /> Picked by you</p>
                    <p class="truncate font-mono font-semibold">{{ inv.invoice_number }}</p>
                    <p class="mt-0.5 truncate text-[11px] text-base-content/55" :title="inv.company?.name">{{ inv.company?.name || 'Unknown company' }}</p>
                  </td>
                  <td><span class="badge badge-ghost badge-sm whitespace-nowrap">{{ invoiceTypeLabel(inv.type) }}</span></td>
                  <td class="whitespace-nowrap text-right font-mono font-semibold tabular-nums">{{ inv.currency?.code }} {{ formatAmount(inv.total) }}</td>
                  <td><span :class="['badge badge-xs whitespace-nowrap', invoiceStatusBadge(inv.status)]">{{ statusLabel(inv.status) }}</span><p v-if="inv.latest_transaction?.status" class="mt-1 text-[10px] text-base-content/45">Payment: {{ matchStatusLabel(inv.latest_transaction.status) }}</p></td>
                  <td class="max-w-48"><p class="truncate font-mono text-xs">{{ inv.paymentreference || '—' }}</p><p class="truncate text-[10px] text-base-content/45">{{ inv.latest_transaction?.source_bank || 'No proof submitted' }}</p></td>
                  <td class="whitespace-nowrap text-xs"><p>{{ formatDate(inv.invoice_date || inv.created_at) }}</p><p class="text-[10px] text-base-content/45">{{ inv.latest_transaction ? `Payment ${formatDate(inv.latest_transaction.created_at)}` : 'No payment activity' }}</p></td>
                  <td class="whitespace-nowrap text-right"><p class="font-mono font-semibold">{{ inv.currency?.code }} {{ formatAmount(inv.total_receipted) }}</p><p class="text-[10px] text-base-content/45">{{ formatAmount(inv.remaining_balance) }} outstanding</p></td>
                  <td>
                    <details class="dropdown dropdown-end block text-left">
                      <summary class="btn btn-ghost btn-xs list-none whitespace-nowrap">
                        Actions <Icon name="lucide:chevron-down" class="h-3.5 w-3.5" />
                      </summary>
                      <ul class="menu dropdown-content z-30 mt-1 w-52 rounded-box border border-base-200 bg-base-100 p-1 shadow-lg">
                        <li><button @click="runMenuAction($event, () => openHistory(inv))"><Icon name="lucide:history" /> View invoice history</button></li>
                        <li v-if="inv.latest_transaction?.id"><button @click="runMenuAction($event, () => openPop(inv.id))"><Icon name="lucide:file-text" /> View proof of payment</button></li>
                        <li v-if="isActionable(inv) && !activeClaim(inv)"><button :disabled="claimBusyId === inv.id" @click="runMenuAction($event, () => pickInvoice(inv))"><Icon name="lucide:hand" /> Pick invoice</button></li>
                        <template v-if="activeClaim(inv)?.is_mine">
                        <li class="my-1 border-t border-base-200" />
                        <li>
                          <button class="text-success" @click="runMenuAction($event, () => openVerify(inv))">
                            <Icon name="lucide:receipt" /> Receipt invoice
                          </button>
                        </li>
                        <li v-if="inv.latest_transaction?.id">
                          <PaymenttransactionsLogs
                            menu-item
                            :item="{ ...inv.latest_transaction, currency_code: inv.latest_transaction?.currency?.code || inv.currency?.code }"
                            :logs-url="`/api/v1/pop-verifications/${inv.id}/attempt-logs`"
                            @opened="closeActionMenu"
                          />
                        </li>
                        <li class="my-1 border-t border-base-200" />
                        <li>
                          <button @click="runMenuAction($event, () => releaseInvoice(inv))">
                            <Icon name="lucide:log-out" /> Release invoice
                          </button>
                        </li>
                        <li>
                          <button class="text-error" @click="runMenuAction($event, () => openCancel(inv))">
                            <Icon name="lucide:circle-x" /> Cancel proof of payment
                          </button>
                        </li>
                        </template>
                        <li v-else-if="activeClaim(inv)" class="menu-disabled"><span><Icon name="lucide:lock-keyhole" /> {{ activeClaim(inv)?.owner?.name || 'Another officer' }} is working</span></li>
                      </ul>
                    </details>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div class="divide-y divide-base-200 xl:hidden">
            <article v-for="inv in sortedItems" :key="inv.id" class="p-4" :class="{ 'bg-[#126B45]/10': isMyPick(inv) }">
              <p v-if="isMyPick(inv)" class="mb-1 flex items-center gap-1 text-xs font-bold text-[#126B45]"><Icon name="lucide:pin" /> Picked by you</p>
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="truncate font-mono font-semibold">{{ inv.invoice_number }}</p>
                  <p class="truncate text-xs text-base-content/55">{{ inv.company?.name || 'Unknown company' }}</p>
                </div>
                <p class="shrink-0 font-mono text-sm font-bold">{{ inv.currency?.code }} {{ formatAmount(inv.total) }}</p>
              </div>
              <div class="mt-2 flex items-center gap-2"><span class="badge badge-ghost badge-xs">{{ invoiceTypeLabel(inv.type) }}</span><span :class="['badge badge-xs', invoiceStatusBadge(inv.status)]">{{ statusLabel(inv.status) }}</span></div>
              <div class="mt-3 grid grid-cols-2 gap-3 text-xs">
                <div><p class="text-base-content/45">Payment reference</p><p class="truncate font-mono">{{ inv.paymentreference || '—' }}</p></div>
                <div><p class="text-base-content/45">Receipted</p><p>{{ inv.currency?.code }} {{ formatAmount(inv.total_receipted) }}</p></div>
                <div><p class="text-base-content/45">Issued</p><p>{{ formatDate(inv.invoice_date || inv.created_at) }}</p></div>
                <div><p class="text-base-content/45">Outstanding</p><p>{{ inv.currency?.code }} {{ formatAmount(inv.remaining_balance) }}</p></div>
              </div>
              <div class="mt-3 flex items-center justify-between gap-2 border-t border-base-200 pt-3">
                <span class="text-[11px] text-base-content/50">{{ inv.latest_transaction ? matchStatusLabel(inv.latest_transaction.status) : 'No payment activity' }}</span>
                <details class="dropdown dropdown-end dropdown-top">
                  <summary class="btn btn-sm list-none">Actions <Icon name="lucide:chevron-down" class="h-4 w-4" /></summary>
                  <ul class="menu dropdown-content z-30 mb-1 w-56 rounded-box border border-base-200 bg-base-100 p-1 shadow-lg">
                    <li><button @click="runMenuAction($event, () => openHistory(inv))"><Icon name="lucide:history" /> View invoice history</button></li>
                    <li v-if="inv.latest_transaction?.id"><button @click="runMenuAction($event, () => openPop(inv.id))"><Icon name="lucide:file-text" /> View proof of payment</button></li>
                    <li v-if="isActionable(inv) && !activeClaim(inv)"><button @click="runMenuAction($event, () => pickInvoice(inv))"><Icon name="lucide:hand" /> Pick invoice</button></li>
                    <template v-if="activeClaim(inv)?.is_mine">
                    <li class="my-1 border-t border-base-200" />
                    <li><button class="text-success" @click="runMenuAction($event, () => openVerify(inv))"><Icon name="lucide:receipt" /> Receipt invoice</button></li>
                    <li v-if="inv.latest_transaction?.id">
                      <PaymenttransactionsLogs
                        menu-item
                        :item="{ ...inv.latest_transaction, currency_code: inv.latest_transaction?.currency?.code || inv.currency?.code }"
                        :logs-url="`/api/v1/pop-verifications/${inv.id}/attempt-logs`"
                        @opened="closeActionMenu"
                      />
                    </li>
                    <li class="my-1 border-t border-base-200" />
                    <li><button @click="runMenuAction($event, () => releaseInvoice(inv))"><Icon name="lucide:log-out" /> Release invoice</button></li>
                    <li><button class="text-error" @click="runMenuAction($event, () => openCancel(inv))"><Icon name="lucide:circle-x" /> Cancel proof of payment</button></li>
                    </template>
                  </ul>
                </details>
              </div>
            </article>
          </div>

          <div v-if="meta.last_page > 1" class="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div class="text-xs text-base-content/60">
              Page {{ meta.current_page }} of {{ meta.last_page }} · {{ meta.total }} total
            </div>
            <div class="join">
              <button class="btn btn-sm join-item" :disabled="meta.current_page <= 1 || loading" @click="goTo(meta.current_page - 1)">Prev</button>
              <button class="btn btn-sm join-item btn-disabled">{{ meta.current_page }}</button>
              <button class="btn btn-sm join-item" :disabled="meta.current_page >= meta.last_page || loading" @click="goTo(meta.current_page + 1)">Next</button>
            </div>
          </div>
        </template>
      </section>
    </div>

    <dialog id="invoice_history_modal" class="modal">
      <div class="modal-box max-w-3xl">
        <div class="flex items-start justify-between border-b border-base-200 pb-3">
          <div><h3 class="text-lg font-bold">Invoice history</h3><p class="font-mono text-xs text-base-content/50">{{ historyInvoice?.invoice_number }}</p></div>
          <button class="btn btn-ghost btn-circle btn-sm" @click="closeHistory"><Icon name="lucide:x" /></button>
        </div>
        <div v-if="historyLoading" class="flex justify-center py-14"><span class="loading loading-spinner text-success" /></div>
        <div v-else-if="!historyEvents.length" class="py-14 text-center text-sm text-base-content/50">No history is available for this invoice.</div>
        <ol v-else class="mt-4 space-y-0">
          <li v-for="event in historyEvents" :key="event.key" class="grid grid-cols-[28px_1fr] gap-3">
            <div class="flex flex-col items-center"><span class="mt-1 h-2.5 w-2.5 rounded-full bg-success" /><span class="h-full w-px bg-base-300" /></div>
            <div class="pb-5"><div class="flex flex-wrap items-start justify-between gap-2"><p class="font-semibold">{{ event.title }}</p><time class="text-[11px] text-base-content/45">{{ formatDate(event.occurred_at) }}</time></div><p class="mt-1 text-sm text-base-content/65">{{ event.description }}</p><p v-if="event.actor" class="mt-1 text-[11px] text-base-content/45">By {{ event.actor }}</p></div>
          </li>
        </ol>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>

    <!-- Wallet top-ups and invoice receipt -->
    <dialog id="pop_verify_modal" class="modal grid-cols-1" aria-labelledby="receipt-title" @close="endReview" @cancel="busy && $event.preventDefault()">
      <div class="flex h-dvh w-full min-w-0 flex-col bg-base-100">
        <div class="flex items-center justify-between gap-3 px-3 pt-3 sm:px-6">
          <div class="min-w-0">
            <h3 id="receipt-title" class="text-base font-bold sm:text-lg">Receipt invoice</h3>
            <p class="truncate text-sm text-base-content/70">{{ activeInvoice?.invoice_number }} · {{ activeInvoice?.company?.name }}</p>
          </div>
          <button class="btn btn-ghost btn-circle shrink-0" aria-label="Close" :disabled="busy" @click="closeVerify">
            <Icon name="lucide:x" />
          </button>
        </div>
        <div class="tabs tabs-border shrink-0 border-b border-base-300 px-1 sm:px-6" role="tablist" aria-label="Invoice review" @keydown.left.prevent="switchReviewTab" @keydown.right.prevent="switchReviewTab">
          <button id="receipt-tab" :tabindex="showProof ? -1 : 0" role="tab" aria-controls="receipt-panel" :aria-selected="!showProof" class="tab px-2 sm:px-4" :class="{ 'tab-active text-primary font-bold': !showProof }" @click="showProof = false">Wallet &amp; bank transaction</button>
          <button id="proof-tab" :tabindex="showProof ? 0 : -1" role="tab" aria-controls="proof-panel" :aria-selected="showProof" class="tab px-2 sm:px-4" :class="{ 'tab-active text-primary font-bold': showProof }" @click="viewProof">Proof of payment</button>
        </div>
        <div v-show="showProof" id="proof-panel" role="tabpanel" aria-labelledby="proof-tab" class="flex min-h-0 flex-1 flex-col bg-base-200">
          <section class="mx-3 my-3 shrink-0 overflow-hidden rounded-lg border border-base-300 bg-base-100 sm:mx-6">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 bg-base-200/40 px-3 py-2">
              <h4 class="text-sm font-bold">Submitted proof of payment</h4>
              <div v-if="proofUrl && !proofLoading && !proofError" class="flex gap-2">
                <button class="btn btn-sm btn-ghost" @click="loadProof">Reload</button>
                <a :href="proofUrl" target="_blank" rel="noopener noreferrer" class="btn btn-sm"><Icon name="lucide:external-link" /> Open in new tab</a>
              </div>
            </div>
            <div v-if="contextLoading" class="flex items-center justify-center gap-2 px-3 py-5 text-xs text-base-content/50"><span class="loading loading-spinner loading-xs" /> Loading proof details…</div>
            <div v-else class="overflow-x-auto">
              <table class="table table-xs min-w-[1150px]">
                <thead><tr><th>Source bank</th><th>Account name</th><th>Account number</th><th>Source reference</th><th>STAN code</th><th class="text-right">Amount</th><th>Payment date</th><th>Submitted at</th><th>Notes</th></tr></thead>
                <tbody><tr><td>{{ pop?.source_bank || '—' }}</td><td>{{ pop?.account_name || '—' }}</td><td class="font-mono">{{ pop?.account_number || '—' }}</td><td class="font-mono">{{ pop?.source_reference || '—' }}</td><td class="font-mono">{{ pop?.stan_code || '—' }}</td><td class="text-right font-mono font-semibold">{{ pop?.currency?.code || activeInvoice?.currency?.code }} {{ formatAmount(pop?.amount) }}</td><td>{{ formatDate(pop?.payment_date) }}</td><td>{{ formatDate(pop?.created_at) }}</td><td class="max-w-56 truncate" :title="pop?.notes">{{ pop?.notes || '—' }}</td></tr></tbody>
              </table>
            </div>
          </section>
          <div v-if="proofLoading" class="m-auto flex items-center gap-2" role="status"><span class="loading loading-spinner" /> Loading proof…</div>
          <div v-else-if="proofError" class="m-auto p-4 text-center" role="alert">
            <p>{{ proofError }}</p>
            <button class="btn btn-sm mt-3" @click="viewProof">Try again</button>
          </div>
          <template v-else-if="proofUrl">
            <img v-if="/\.(png|jpe?g|webp|gif)(\?|$)/i.test(proofUrl)" :src="proofUrl" alt="Submitted proof of payment" class="min-h-0 w-full flex-1 object-contain" @error="proofError = 'Could not load the proof image.'" />
            <iframe v-else :src="proofUrl" title="Submitted proof of payment" class="min-h-0 w-full flex-1 border-0" referrerpolicy="no-referrer" />
          </template>
        </div>
        <div v-show="!showProof" id="receipt-panel" role="tabpanel" aria-labelledby="receipt-tab" class="min-h-0 flex-1 overflow-y-auto px-3 pb-4 sm:px-6">

        <!-- Wallet balances are the first reconciliation context an officer sees. -->
        <section class="mt-3 overflow-hidden rounded-lg border border-base-300">
          <div class="flex items-center justify-between border-b border-base-200 bg-base-200/40 px-3 py-2">
            <div class="flex items-center gap-2">
              <Icon name="lucide:wallet-cards" class="h-4 w-4 text-primary" />
              <h4 class="text-sm font-bold">{{ walletSource === 'CRM' ? 'ZEPPS wallet · CRM balance' : walletSource === 'ZEPPS' ? 'ZEPPS company wallets' : 'Company wallet balances' }}</h4>
            </div>
            <button type="button" class="btn btn-xs btn-ghost" :disabled="contextLoading || busy" @click="refreshBalances()">
              <Icon name="lucide:refresh-cw" class="size-3.5" /> Refresh
            </button>
          </div>
          <div v-if="contextLoading" class="flex items-center justify-center gap-2 px-3 py-5 text-xs text-base-content/50">
            <span class="loading loading-spinner loading-xs" /> Loading balances…
          </div>
          <div v-else-if="contextError" role="alert" class="px-3 py-5 text-center text-sm text-error">
            <p>{{ contextError }}</p>
            <button v-if="canRepick" type="button" class="btn btn-primary btn-sm mt-2" :disabled="!!claimBusyId" @click="repickInvoice">Pick invoice and reload</button>
          </div>
          <div v-else-if="walletSource === 'CONTINUITY'" role="status" class="alert alert-warning m-3 text-sm">
            <Icon name="lucide:cloud-off" class="size-5" />
            <div><strong>Wallet receipting unavailable</strong>
              <p>Only new online payments can be verified locally during CRM downtime. Bank claims and wallet receipts require CRM.</p>
            </div>
          </div>
          <div v-else-if="walletSource === 'UNLINKED'" class="p-3 text-sm">Sync this customer to check both wallet balances.</div>
          <div v-else class="bg-base-200 p-3">
            <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Available wallet balances">
              <li v-for="card in walletCards" :key="card.key" class="min-w-0 rounded-xl bg-base-100 p-4">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="break-words text-2xl font-bold tabular-nums">{{ formatAmount(card.cents / 100) }}</p>
                    <p class="mt-1 text-sm font-medium text-base-content/65">{{ card.currency }} balance</p>
                  </div>
                  <span aria-hidden="true" class="grid size-9 shrink-0 place-items-center rounded-field bg-base-200 font-bold text-primary">{{ card.symbol }}</span>
                </div>
                <p class="mt-3 border-t border-base-300 pt-3 text-xs uppercase text-base-content/60">{{ card.type }}</p>
              </li>
            </ul>
            <details v-if="wallet.length" class="mt-2 text-xs">
              <summary class="w-fit cursor-pointer font-medium text-primary">Balance breakdown</summary>
              <div class="mt-2 overflow-x-auto rounded-lg bg-base-100">
                <table class="table table-xs">
                  <thead><tr><th>Account type</th><th>Currency</th><th class="text-right">Deposited</th><th class="text-right">Used</th><th class="text-right">Available</th><th class="text-right">Credits</th></tr></thead>
                  <tbody>
                    <tr v-for="(w, i) in wallet" :key="i">
                      <td>{{ w.bankaccount_type || '—' }}</td><td>{{ w.currency_code || '—' }}</td>
                      <td class="text-right tabular-nums">{{ formatAmount(w.deposited) }}</td>
                      <td class="text-right tabular-nums">{{ formatAmount(w.used) }}</td>
                      <td class="text-right font-semibold tabular-nums">{{ formatAmount(w.available) }}</td>
                      <td class="text-right">{{ w.suspense_count ?? '—' }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </details>
          </div>
          <div
            v-if="claimFeedback"
            role="alert"
            :class="['alert mt-3 alert-soft', claimFeedback.type === 'error' ? 'alert-error' : 'alert-success']"
          >
            <Icon :name="claimFeedback.type === 'error' ? 'lucide:circle-alert' : 'lucide:circle-check'" class="h-5 w-5" />
            <span>{{ claimFeedback.message }}</span>
          </div>

          <div v-if="walletReceipting?.eligible" class="flex items-center gap-2 border-t border-base-300 bg-success/5 px-3 py-3 text-sm text-success">
            <Icon name="lucide:circle-check" class="h-4 w-4 shrink-0" />
            <span>{{ walletReceipting.currency }} {{ formatAmount(walletReceipting.available) }} is available in the {{ walletReceipting.account_type }} wallet. You can receipt this invoice directly from the wallet.</span>
          </div>
          <div v-if="crmOpening" class="space-y-3 border-t border-base-300 p-3 text-sm" aria-live="polite">
            <div>
              <h5 class="font-semibold">Unreserved EGP wallet balances</h5>
              <p class="text-xs text-base-content/65">These funds are available to be reserved for ZEPPS usage.</p>
            </div>
            <p v-if="reservationNotice" class="rounded-md bg-success/10 p-2 text-success">{{ reservationNotice }}</p>
            <p v-if="reservationError" role="alert" class="text-error">{{ reservationError }}</p>
            <p v-if="crmOpening.status === 'loading'">Checking the customer link and CRM balance…</p>
            <div v-else-if="crmOpening.status === 'unverified'" class="flex flex-wrap items-center gap-3">
              <button type="button" class="btn btn-sm btn-outline" :disabled="busy" @click="loadCrmOpening(activeInvoice.id, walletPreviewRequest, true)">Sync customer and check balances</button>
              <NuxtLink v-if="can('can.access.crm-sync')" class="link link-primary" to="/crm-sync/reconciliation">Customer reconciliation</NuxtLink>
            </div>
            <p v-else-if="crmOpening.status === 'pending'" class="text-xs">Checking the ZEPPS balance for delivery…</p>
            <div v-else-if="crmOpening.status !== 'ready'">
              <span v-if="!reservationError">EGP balances could not be checked.</span>
              <button class="btn btn-link btn-xs" type="button" :disabled="busy" @click="refreshBalances()">Refresh both wallets</button>
            </div>
            <ul v-else-if="crmOpening.balances?.length" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <li v-for="row in crmOpening.balances" :key="row.currency + row.type" class="rounded-xl border p-3"
                :class="row === crmBalance ? 'border-primary/40 bg-primary/5' : 'border-base-300'">
                <p class="text-lg font-bold tabular-nums">{{ row.currency }} {{ formatAmount(row.amount) }}</p>
                <p class="text-xs text-base-content/65">{{ row.type === 'REFUNDABLE' ? 'Refundable' : 'Non-refundable' }}
                  <span v-if="row === crmBalance" class="font-medium text-primary"> · Invoice wallet</span>
                </p>
              </li>
            </ul>
            <div v-if="crmOpening.status === 'ready' && shortfallCents > 0" class="rounded-lg bg-base-200 p-3 text-sm">
              <span>Outstanding {{ walletReceipting.currency }} {{ formatAmount(walletReceipting.remaining) }} − ZEPPS {{ formatAmount(walletReceipting.available ?? 0) }}</span>
              <strong class="ml-2">Shortfall {{ walletReceipting.currency }} {{ formatAmount(shortfallCents / 100) }}</strong>
              <p v-if="!crmBalance" class="mt-1 text-xs">No unreserved EGP funds match this invoice’s currency and wallet type.</p>
              <p v-else-if="availableCents < shortfallCents" class="mt-1 text-xs">After reserving all matching funds, {{ crmBalance.currency }} {{ formatAmount((shortfallCents - availableCents) / 100) }} would still be needed.</p>
            </div>
            <p v-if="crmOpening.status === 'ready' && !crmOpening.balances?.length && !shortfallCents">No unreserved EGP funds available.</p>
            <form v-if="crmBalance && crmOpening.snapshot && shortfallCents > 0" class="space-y-3" @submit.prevent="reserveWallet">
              <div class="grid gap-3 sm:grid-cols-3">
                <div>
                  <p class="text-xs text-base-content/65">Available in EGP · {{ walletReceipting.account_type }}</p>
                  <p class="mt-1 font-semibold tabular-nums">{{ crmBalance.currency }} {{ formatAmount(crmBalance.amount) }}</p>
                </div>
                <label class="text-xs">Amount to reserve ({{ crmBalance.currency }})
                  <input v-model="reserveAmount" class="input input-sm mt-1 w-full" inputmode="decimal" required placeholder="0.00"
                    :disabled="busy" :aria-invalid="!!reserveAmount && !reserveValid" @input="reserveConfirmed = false">
                  <span v-if="reserveAmount && !reserveValid" class="mt-1 block text-error">Enter 0.01 to {{ crmBalance.amount }} with up to two decimal places.</span>
                </label>
                <div class="rounded-md bg-base-200/60 px-3 py-2">
                  <p class="text-xs text-base-content/65">Remaining in EGP</p>
                  <p class="font-semibold tabular-nums">{{ reserveValid ? crmBalance.currency + ' ' + formatAmount((availableCents - reserveCents) / 100) : '—' }}</p>
                </div>
              </div>
              <button v-if="shortfallCents <= availableCents && !isShortfall" class="btn btn-link btn-xs" type="button" :disabled="busy"
                @click="reserveAmount = (shortfallCents / 100).toFixed(2); reserveConfirmed = false">Use invoice shortfall</button>
              <div class="flex flex-wrap items-center justify-between gap-3">
                <label class="flex items-center gap-2 text-xs">
                  <input v-model="reserveConfirmed" class="checkbox checkbox-sm checkbox-primary" type="checkbox" :disabled="busy || !reserveValid">
                  Reserve these funds exclusively for {{ activeInvoice?.company?.name || 'this company' }} in ZEPPS. Receipt separately.
                </label>
                <button class="btn btn-primary btn-sm" type="submit" :disabled="busy || !reserveConfirmed || !reserveValid">
                  {{ isShortfall ? 'Reserve shortfall' : 'Reserve' }} {{ reserveValid ? crmBalance.currency + ' ' + formatAmount(reserveCents / 100) : 'from EGP' }}
                </button>
              </div>
            </form>
          </div>
        </section>

        <!-- Invoice details -->
        <section class="mt-3 overflow-hidden rounded-lg border border-base-300">
          <div class="border-b border-base-200 bg-base-200/40 px-3 py-2"><h4 class="text-sm font-bold">Invoice details</h4></div>
          <div class="overflow-x-auto">
            <table class="table table-xs min-w-[900px]">
              <thead><tr><th>Invoice number</th><th>Company</th><th class="text-right">Total</th><th class="text-right">Outstanding</th><th>Bank account</th><th>Payment reference</th></tr></thead>
              <tbody><tr><td class="font-mono font-semibold">{{ activeInvoice?.invoice_number || '—' }}</td><td>{{ activeInvoice?.company?.name || '—' }}</td><td class="text-right font-mono">{{ activeInvoice?.currency?.code }} {{ formatAmount(activeInvoice?.total) }}</td><td class="text-right font-mono font-bold text-error">{{ activeInvoice?.currency?.code }} {{ formatAmount(activeInvoice?.remaining_balance) }}</td><td>{{ activeInvoice?.inventoryitem?.bankaccounttype?.name || '—' }}</td><td class="font-mono">{{ activeInvoice?.paymentreference || '—' }}</td></tr></tbody>
            </table>
          </div>
        </section>

        <!-- Officer-initiated search -->
        <template v-if="walletSource !== 'CONTINUITY' && !contextError && !contextLoading">
        <div class="mt-3 rounded-lg border border-base-300 p-3">
          <p class="mb-1 flex items-center gap-1 text-sm font-bold">
            <Icon name="lucide:search" class="h-4 w-4" />
            Top up from a bank transaction
          </p>
          <p class="mb-2 text-xs text-base-content/55">
            Search by description, reference or STAN. Claiming a deposit adds funds to the wallet. Use Receipt from wallet to pay the invoice separately.
          </p>
          <form class="flex gap-2" @submit.prevent="runManualSearch">
            <input
              v-model="manualQuery"
              type="text"
              class="input input-bordered input-sm flex-1"
              placeholder="Enter at least 3 characters"
              minlength="3"
              autocomplete="off"
            />
            <button type="submit" class="btn btn-sm" :disabled="searching || manualQuery.trim().length < 3">
              <span v-if="searching" class="loading loading-spinner loading-xs" />
              <Icon v-else name="lucide:search" class="h-4 w-4" /> Search
            </button>
          </form>
        </div>

        <!-- Candidates -->
        <div class="mt-3">
          <div class="mb-2 flex items-center justify-between"><p class="text-sm font-bold">Bank transaction search results</p><span v-if="hasSearched" class="text-xs text-base-content/45">{{ candidates.length }} found</span></div>

          <div v-if="searching" class="flex justify-center py-6">
            <span class="loading loading-spinner loading-md" />
          </div>
          <div v-else-if="!hasSearched" class="border border-dashed border-base-300 py-8 text-center text-sm text-base-content/55">
            <Icon name="lucide:text-cursor-input" class="mx-auto mb-1 h-5 w-5" />
            Enter a search phrase above to find pending bank transactions.
          </div>
          <div v-else-if="!candidates.length" class="border border-dashed border-base-300 py-8 text-center text-sm text-base-content/55">
            <Icon name="lucide:search-x" class="mx-auto mb-1 h-5 w-5" />
            No pending bank transactions matched that search phrase.
          </div>
          <div v-else class="overflow-x-auto">
            <table class="table table-xs">
              <thead>
                <tr>
                  <th></th>
                  <th>Ref / STAN</th>
                  <th>Source reference</th>
                  <th>Bank account</th>
                  <th>Account type</th>
                  <th>Status</th>
                  <th>Description</th>
                  <th class="text-right">Amount</th>
                  <th>Date</th>
                  <th class="text-right">Confidence</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="c in candidates"
                  :key="c.bank_transaction_id"
                  :class="{ 'bg-success/10': selectedBtId === c.bank_transaction_id }"
                >
                  <td>
                    <input
                      type="radio"
                      name="bt_pick"
                      class="radio radio-sm"
                      :value="c.bank_transaction_id"
                      v-model="selectedBtId"
                    />
                  </td>
                  <td class="font-mono text-xs">
                    {{ c.referencenumber || '—' }}
                    <Icon v-if="c.stan_exact_match" name="lucide:check-circle" class="h-3 w-3 inline text-success" title="STAN exact match" />
                  </td>
                  <td class="font-mono text-xs">
                    {{ c.sourcereference || '—' }}
                    <Icon v-if="c.sourcereference_exact_match" name="lucide:check-circle" class="h-3 w-3 inline text-success" title="Source ref exact match" />
                  </td>
                  <td class="text-xs">
                    <span class="block">{{ c.bank || '—' }}</span>
                    <span class="font-mono text-base-content/60">{{ c.bank_account || '—' }}</span>
                  </td>
                  <td>
                    <span
                      v-if="c.bank_account_type"
                      :class="['badge badge-sm badge-soft', c.refundable ? 'badge-info' : 'badge-warning']"
                    >
                      {{ c.refundable ? 'Refundable' : 'Non-refundable' }}
                    </span>
                    <span v-else class="text-base-content/40">—</span>
                  </td>
                  <td><span class="badge badge-success badge-soft badge-sm">{{ c.status || 'PENDING' }}</span></td>
                  <td class="text-xs max-w-xs truncate" :title="c.description">{{ c.description || '—' }}</td>
                  <td class="text-right font-mono">{{ c.currency }} {{ formatAmount(c.amount) }}</td>
                  <td class="text-xs">{{ c.transactiondate || '—' }}</td>
                  <td class="text-right">
                    <span v-if="c.confidence === null" class="text-base-content/40">—</span>
                    <span v-else :class="['badge badge-sm', confidenceBadge(c.confidence)]">{{ c.confidence }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-if="candidates.length" class="mt-3 flex justify-end">
          <button class="btn btn-outline btn-primary" :disabled="busy || contextLoading || !selectedBtId || !!contextError" @click="claimDeposit">
            <span v-if="claimingDeposit" class="loading loading-spinner loading-sm" />
            <Icon v-else name="lucide:landmark" class="size-4" />
            Claim &amp; top up wallet
          </button>
        </div>

        </template>
        <fieldset class="fieldset mt-3">
          <legend class="fieldset-legend">Receipt notes (optional)</legend>
          <textarea v-model="verifyNotes" rows="2" class="textarea textarea-bordered w-full" placeholder="Internal notes for the audit trail..."></textarea>
        </fieldset>

        </div>
        <div v-show="!showProof" class="flex flex-wrap shrink-0 justify-end gap-2 border-t border-base-300 px-3 py-3 sm:px-6">
          <button class="btn" :disabled="busy" @click="closeVerify">Cancel</button>
          <button class="btn btn-primary" :disabled="busy || contextLoading || !!contextError || walletSource === 'CONTINUITY' || !walletReceipting?.eligible" @click="confirmReceiptFromWallet">
            <span v-if="walletSettling" class="loading loading-spinner loading-sm" />
            <Icon v-else name="lucide:wallet-cards" class="size-4" />
            Receipt from wallet
          </button>
        </div>
      </div>
    </dialog>

    <!-- Cancel modal -->
    <dialog id="pop_cancel_modal" class="modal">
      <div class="modal-box max-w-lg">
        <div class="flex items-center justify-between border-b border-base-200 pb-2">
          <h3 class="text-lg font-bold">Cancel proof of payment</h3>
          <button class="btn btn-ghost btn-circle" @click="closeCancel">
            <Icon name="lucide:x" />
          </button>
        </div>
        <p class="mt-3 text-sm text-base-content/70">
          The invoice <span class="font-mono">{{ activeInvoice?.invoice_number }}</span>
          will be returned to <span class="badge badge-warning badge-sm">PENDING</span> so the user can resubmit.
          Your comment will be shared with the user.
        </p>
        <fieldset class="fieldset mt-3">
          <legend class="fieldset-legend">Reason (required)</legend>
          <textarea
            v-model="cancelNotes"
            rows="4"
            class="textarea textarea-bordered w-full"
            placeholder="Explain what's wrong with the proof of payment..."
          ></textarea>
          <p v-if="cancelError" class="mt-1 text-xs text-error">{{ cancelError }}</p>
        </fieldset>
        <div class="modal-action">
          <button class="btn" @click="closeCancel">Back</button>
          <button class="btn btn-error" :disabled="busy" @click="confirmCancel">
            <span v-if="busy">Cancelling...</span>
            <span v-else><Icon name="lucide:x-circle" /> Cancel POP</span>
          </button>
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default', alias: ['/invoices'] })
useHead({ title: 'Invoices' })

const helper = usePopVerificationHelper()
const toast = useToast()
const route = useRoute()
const { can } = useCheckPermission()
const canAccess = computed(() => can('can.verify.payments'))
const requestedType = String(route.query.type ?? '')

const invoiceTypes = [
  'REGISTRATION',
  'UPGRADE',
  'PLAN_AUTHORIZATION',
  'CONTRACT',
  'BID_SUBMISSION_KEY',
  'BID_SECURITY',
  'TENDER_ADMIN_FEE',
]

const items = ref([])
const meta = ref({ current_page: 1, last_page: 1, total: 0, per_page: 200 })
const loading = ref(false)
const type = ref(invoiceTypes.includes(requestedType) ? requestedType : '')
const statusFilter = ref('')
const currencyFilter = ref('')
const statistics = ref({ total: 0, by_type: [], by_status_currency: [] })
const availableFilters = ref({ statuses: [], currencies: [] })
const searchInput = ref(String(route.query.invoice ?? ''))
const sortKey = ref('deadline')
const sortDirection = ref('asc')
const activeInvoice = ref(null)
const verifyNotes = ref('')
const cancelNotes = ref('')
const cancelError = ref('')
const busy = ref(false)
const claimBusyId = ref(null)
const candidates = ref([])
const pop = ref(null)
const wallet = ref([])
const walletCards = computed(() => {
  const cards = new Map()
  function addBalance(type, currency, symbol, available) {
    const key = type + ':' + currency
    const card = cards.get(key) ?? { key, type, currency, symbol: '$', cents: 0 }
    if (symbol) card.symbol = symbol
    card.cents += toCents(available)
    cards.set(key, card)
  }

  for (const type of ['NON-REFUNDABLE', 'REFUNDABLE']) {
    for (const currency of ['ZiG', 'USD']) addBalance(type, currency, '$', 0)
  }
  for (const row of wallet.value) {
    const type = row.bankaccount_type?.trim().toUpperCase() || 'Other'
    const code = row.currency_code?.trim().toUpperCase() || '—'
    addBalance(
      type.replace(/[-_\s]/g, '') === 'NONREFUNDABLE' ? 'NON-REFUNDABLE' : type,
      ['ZIG', 'ZWG'].includes(code) ? 'ZiG' : code,
      row.currency_symbol,
      row.available,
    )
  }
  return [...cards.values()]
})
const crmOpening = ref(null)
let walletPreviewRequest = 0
const walletReceipting = ref(null)
const reserveAmount = ref('')
const reserveConfirmed = ref(false)
const reservationNotice = ref('')
const reservationError = ref('')
let deliveryTimer
const crmBalance = computed(() => {
  const due = walletReceipting.value
  const type = due?.account_type?.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return crmOpening.value?.balances?.find(row => row.type === type && row.currency.toUpperCase() === due?.currency?.toUpperCase())
})
const toCents = value => Math.round(Number(value ?? 0) * 100)
const shortfallCents = computed(() => toCents(walletReceipting.value?.shortfall))
const availableCents = computed(() => toCents(crmBalance.value?.amount))
const reserveCents = computed(() => toCents(reserveAmount.value))
const isShortfall = computed(() => shortfallCents.value > 0 && reserveCents.value === shortfallCents.value)
const reserveValid = computed(() => /^[0-9]{1,12}(\.[0-9]{1,2})?$/.test(reserveAmount.value) && reserveCents.value > 0 && reserveCents.value <= availableCents.value)
const walletSettling = ref(false)
const claimingDeposit = ref(false)
const contextLoading = ref(false)
const contextError = ref('')
const canRepick = ref(false)
const walletSource = ref('')
const searching = ref(false)
const hasSearched = ref(false)
const selectedBtId = ref(null)
const manualQuery = ref('')
const claimFeedback = ref(null)
const linkedInvoiceOpened = ref(null)
const historyInvoice = ref(null)
const historyEvents = ref([])
const historyLoading = ref(false)
const nowTick = ref(Date.now())
const lastUpdatedAt = ref(null)
let searchTimer = null
let clockTimer = null

const isWeekend = date => date.getDay() === 0 || date.getDay() === 6

const nextDayStart = (date) => {
  const next = new Date(date)
  next.setHours(24, 0, 0, 0)
  return next
}

const businessMillisecondsBetween = (fromValue, toValue) => {
  const from = new Date(fromValue)
  const to = new Date(toValue)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to <= from) return 0

  let total = 0
  let cursor = new Date(from)
  while (cursor < to) {
    const boundary = nextDayStart(cursor)
    const segmentEnd = boundary < to ? boundary : to
    if (!isWeekend(cursor)) total += segmentEnd.getTime() - cursor.getTime()
    cursor = boundary
  }
  return total
}

const addBusinessHours = (fromValue, hours) => {
  let cursor = new Date(fromValue)
  if (Number.isNaN(cursor.getTime())) return null

  let remaining = hours * 60 * 60 * 1000
  while (remaining > 0) {
    if (isWeekend(cursor)) {
      cursor = nextDayStart(cursor)
      continue
    }

    const boundary = nextDayStart(cursor)
    const available = boundary.getTime() - cursor.getTime()
    const consumed = Math.min(available, remaining)
    cursor = new Date(cursor.getTime() + consumed)
    remaining -= consumed
  }
  return cursor
}

const submittedAt = inv => inv.latest_transaction?.created_at || inv.created_at

const queueStage = (inv) => {
  const submitted = submittedAt(inv)
  const elapsed = businessMillisecondsBetween(submitted, nowTick.value)
  if (elapsed >= 48 * 60 * 60 * 1000) return 'manual'
  if (inv.latest_transaction?.first_verification_at || Number(inv.latest_transaction?.verification_attempts) > 0) return 'progress'
  return 'pending'
}

const filteredItems = computed(() => items.value)

const statisticCurrencies = computed(() => [...new Set(statistics.value.by_status_currency.map(row => row.currency))].sort())

const statusCurrencyRows = computed(() => {
  const rows = new Map()
  for (const item of statistics.value.by_status_currency) {
    if (!rows.has(item.status)) rows.set(item.status, { status: item.status, count: 0, currencies: {} })
    const row = rows.get(item.status)
    row.currencies[item.currency] = item
    row.count += Number(item.count) || 0
  }
  return [...rows.values()]
})

const statusCount = status => statusCurrencyRows.value
  .find(row => row.status === status)?.count ?? 0

const typeCount = invoiceType => statistics.value.by_type
  .find(row => row.type === invoiceType)?.count ?? 0

const summaryCards = computed(() => [
  { label: 'All invoices', value: statistics.value.total, note: 'Across every invoice type', icon: 'lucide:files', accent: 'bg-[#126B45]', tone: 'text-[#126B45]', type: '', status: '', active: !type.value && !statusFilter.value },
  { label: 'Awaiting receipt', value: statusCount('AWAITING'), note: 'Ready for officer action', icon: 'lucide:scan-search', accent: 'bg-[#D89414]', tone: 'text-[#D89414]', type: '', status: 'AWAITING', active: statusFilter.value === 'AWAITING' },
  { label: 'Pending payment', value: statusCount('PENDING'), note: 'No settlement recorded', icon: 'lucide:clock-3', accent: 'bg-[#247BA0]', tone: 'text-[#247BA0]', type: '', status: 'PENDING', active: statusFilter.value === 'PENDING' },
  { label: 'Paid invoices', value: statusCount('PAID'), note: 'Fully settled', icon: 'lucide:badge-check', accent: 'bg-[#126B45]', tone: 'text-[#126B45]', type: '', status: 'PAID', active: statusFilter.value === 'PAID' },
  { label: 'Submission keys', value: typeCount('BID_SUBMISSION_KEY'), note: 'Annual signing licences', icon: 'lucide:key-round', accent: 'bg-[#7656A8]', tone: 'text-[#7656A8]', type: 'BID_SUBMISSION_KEY', status: '', active: type.value === 'BID_SUBMISSION_KEY' },
  { label: 'Supplier registrations', value: typeCount('REGISTRATION'), note: 'Registration charges', icon: 'lucide:building-2', accent: 'bg-[#4E8D7C]', tone: 'text-[#4E8D7C]', type: 'REGISTRATION', status: '', active: type.value === 'REGISTRATION' },
])

const lastUpdatedLabel = computed(() => lastUpdatedAt.value
  ? new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(lastUpdatedAt.value)
  : 'not yet')

const currencyTotalCount = currency => statistics.value.by_status_currency
  .filter(row => row.currency === currency)
  .reduce((sum, row) => sum + Number(row.count || 0), 0)

const currencyTotalValue = currency => statistics.value.by_status_currency
  .filter(row => row.currency === currency)
  .reduce((sum, row) => sum + Number(row.total || 0), 0)

const applySummaryCard = (card) => {
  type.value = card.type
  statusFilter.value = card.status
  reload()
}

const sortValue = (inv, key) => {
  if (key === 'company') return inv.company?.name || ''
  if (key === 'type') return invoiceTypeLabel(inv.type)
  if (key === 'amount') return Number(inv.total) || 0
  if (key === 'submitted') return new Date(submittedAt(inv) || 0).getTime()
  if (key === 'status') return inv.status || ''
  if (key === 'deadline') return addBusinessHours(submittedAt(inv), 48)?.getTime() || 0
  if (key === 'attempts') return Number(inv.latest_transaction?.verification_attempts) || 0
  return ''
}

const sortedItems = computed(() => [...filteredItems.value].sort((left, right) => {
  const priority = Number(isMyPick(right)) - Number(isMyPick(left))
  if (priority) return priority

  const leftValue = sortValue(left, sortKey.value)
  const rightValue = sortValue(right, sortKey.value)
  const comparison = typeof leftValue === 'string'
    ? leftValue.localeCompare(String(rightValue), undefined, { sensitivity: 'base' })
    : leftValue - rightValue

  return sortDirection.value === 'asc' ? comparison : -comparison
}))

const toggleSort = (key) => {
  if (sortKey.value === key) {
    sortDirection.value = sortDirection.value === 'asc' ? 'desc' : 'asc'
    return
  }

  sortKey.value = key
  sortDirection.value = key === 'company' || key === 'status' ? 'asc' : 'desc'
}

const sortIcon = key => sortKey.value !== key
  ? 'lucide:chevrons-up-down'
  : sortDirection.value === 'asc'
    ? 'lucide:chevron-up'
    : 'lucide:chevron-down'

const deadlineLabel = (inv) => {
  const submitted = submittedAt(inv)
  if (!submitted) return 'Submission time unavailable'

  const deadline = addBusinessHours(submitted, 48)
  if (!deadline) return 'Deadline unavailable'

  if (nowTick.value >= deadline.getTime()) {
    const overdueHours = Math.floor(businessMillisecondsBetween(deadline, nowTick.value) / 3600000)
    return overdueHours > 0 ? `Forwarded ${overdueHours} business hour${overdueHours === 1 ? '' : 's'} ago` : 'Forwarded for manual verification'
  }

  const remainingHours = Math.ceil(businessMillisecondsBetween(nowTick.value, deadline) / 3600000)
  return `${remainingHours} business hour${remainingHours === 1 ? '' : 's'} remaining`
}

const activeClaim = (inv) => {
  const claim = inv.verification_claim
  const expiresAt = new Date(claim?.expires_at).getTime()

  return claim && Number.isFinite(expiresAt) && expiresAt > nowTick.value ? claim : null
}

const queueAgeHours = (inv) => {
  const claimedAt = activeClaim(inv)?.claimed_at
  const end = claimedAt ? new Date(claimedAt).getTime() : nowTick.value

  return Math.max(0, businessMillisecondsBetween(submittedAt(inv), end) / 3600000)
}

const queueAgeLabel = (inv) => {
  const hours = queueAgeHours(inv)
  const roundedHours = Math.floor(hours)
  const days = Math.floor(roundedHours / 24)
  const remainingHours = roundedHours % 24
  const duration = days > 0 ? `${days}d ${remainingHours}h` : `${roundedHours}h`

  return activeClaim(inv) ? `Picked after ${duration}` : `Waiting ${duration}`
}

const queueAgeProgressClass = (inv) => {
  const hours = queueAgeHours(inv)
  if (hours >= 48) return 'progress-error'
  if (hours >= 24) return 'progress-warning'
  return 'progress-info'
}

const claimRemainingLabel = (inv) => {
  const expiresAt = new Date(activeClaim(inv)?.expires_at).getTime()
  if (!Number.isFinite(expiresAt)) return 'Claim expired'

  const minutes = Math.max(1, Math.ceil((expiresAt - nowTick.value) / 60000))
  return `${minutes} min remaining`
}

const deadlineTextClass = inv => queueStage(inv) === 'manual'
  ? 'text-error'
  : queueStage(inv) === 'progress'
    ? 'text-warning'
    : 'text-info'

const queueStageLabel = (inv) => {
  const stage = queueStage(inv)
  if (stage === 'manual') return 'Manual verification'
  if (stage === 'progress') return 'Verification in progress'
  return 'Pending verification'
}

const confidenceBadge = (n) => {
  const v = Number(n) || 0
  if (v >= 60) return 'badge-success'
  if (v >= 30) return 'badge-warning'
  return 'badge-ghost'
}

const matchStatusLabel = (status) => {
  if (status === 'MATCH_FAILED') return 'Match failed'
  if (status === 'PENDING') return 'Matching'
  if (status === 'VERIFIED') return 'Verified'
  if (status === 'REJECTED') return 'Rejected'
  return status || 'Awaiting review'
}

const matchStatusBadge = (status) => {
  if (status === 'MATCH_FAILED' || status === 'REJECTED') return 'badge-error'
  if (status === 'VERIFIED') return 'badge-success'
  if (status === 'PENDING') return 'badge-warning'
  return 'badge-ghost'
}

const invoiceTypeLabel = (value) => ({
  REGISTRATION: 'Supplier registration',
  UPGRADE: 'Supplier upgrade',
  PLAN_AUTHORIZATION: 'Plan authorization',
  CONTRACT: 'Contract',
  BID_SUBMISSION_KEY: 'Submission key',
  BID_SECURITY: 'Bid security',
  TENDER_ADMIN_FEE: 'Tender administration',
}[value || 'REGISTRATION'] || String(value || 'Registration').replaceAll('_', ' ').toLowerCase().replace(/^./, character => character.toUpperCase()))

const statusLabel = value => String(value || 'PENDING')
  .replaceAll('_', ' ')
  .toLowerCase()
  .replace(/^./, character => character.toUpperCase())

const invoiceStatusBadge = (status) => {
  const value = String(status || '').toUpperCase()
  if (value === 'PAID') return 'badge-success'
  if (['AWAITING', 'PARTIALLY_PAID'].includes(value)) return 'badge-warning'
  if (['CANCELLED', 'REJECTED', 'OVERDUE'].includes(value)) return 'badge-error'
  if (value === 'PENDING') return 'badge-info'
  return 'badge-ghost'
}

const isActionable = inv => String(inv?.status || '').toUpperCase() === 'AWAITING'
const isMyPick = inv => isActionable(inv) && activeClaim(inv)?.is_mine === true

const closeActionMenu = (event) => {
  event?.currentTarget?.closest('details')?.removeAttribute('open')
}

const runMenuAction = (event, action) => {
  closeActionMenu(event)
  action()
}

const updateInvoiceClaim = (invoiceId, claim) => {
  const invoice = items.value.find(item => item.id === invoiceId)
  if (invoice) invoice.verification_claim = claim
}

const pickInvoice = async (inv) => {
  claimBusyId.value = inv.id
  const { data, error } = await helper.claim(inv.id)
  claimBusyId.value = null

  if (error.value) {
    const message = error.value?.data?.message || error.value?.message || 'This invoice could not be picked.'
    toast.error({ title: 'Invoice unavailable', message, position: 'topRight', layout: 2 })
    await fetchList(meta.value.current_page)
    return
  }

  updateInvoiceClaim(inv.id, data.value?.data?.claim ?? null)
  if (meta.value.current_page > 1) await reload()
  refreshMyTasks()
  toast.success({ title: 'Invoice picked', message: 'Verification actions are now available to you.', position: 'topRight', layout: 2 })
}

const releaseInvoice = async (inv) => {
  claimBusyId.value = inv.id
  const { error } = await helper.release(inv.id)
  claimBusyId.value = null

  if (error.value) {
    const message = error.value?.data?.message || error.value?.message || 'This invoice could not be released.'
    toast.error({ title: 'Release failed', message, position: 'topRight', layout: 2 })
    await fetchList(meta.value.current_page)
    return
  }

  updateInvoiceClaim(inv.id, null)
  refreshMyTasks()
  toast.success({ title: 'Invoice released', message: 'Another officer can now pick this invoice.', position: 'topRight', layout: 2 })
}

const openPop = async (invoiceId) => {
  const { data, error } = await helper.popUrl(invoiceId)
  if (error.value) return
  const url = data.value?.data?.url
  if (url) window.open(url, '_blank', 'noopener')
}

const openHistory = async (invoice) => {
  historyInvoice.value = invoice
  historyEvents.value = []
  historyLoading.value = true
  document.getElementById('invoice_history_modal').showModal()
  const { data, error } = await helper.history(invoice.id)
  historyLoading.value = false
  if (error.value) {
    toast.error({ title: 'History unavailable', message: error.value?.data?.message || 'Invoice history could not be loaded.', position: 'topRight', layout: 2 })
    return
  }
  historyEvents.value = data.value?.data?.events ?? []
}

const closeHistory = () => document.getElementById('invoice_history_modal').close()

const fetchList = async (page = 1) => {
  loading.value = true
  const { data, error } = await helper.list({
    page,
    per_page: meta.value.per_page,
    type: type.value || undefined,
    status: statusFilter.value || undefined,
    currency_id: currencyFilter.value || undefined,
    search: searchInput.value || undefined,
  })
  if (!error.value) {
    const payload = data.value?.data ?? {}
    const invoices = payload.invoices ?? {}
    items.value = invoices.data ?? []
    statistics.value = payload.statistics ?? { total: 0, by_type: [], by_status_currency: [] }
    availableFilters.value = payload.filters ?? { statuses: [], currencies: [] }
    meta.value = {
      current_page: invoices.current_page ?? 1,
      last_page: invoices.last_page ?? 1,
      total: invoices.total ?? 0,
      per_page: invoices.per_page ?? meta.value.per_page,
    }
    lastUpdatedAt.value = new Date()
    openLinkedInvoice()
  }
  loading.value = false
}

const reload = () => fetchList(1)
const goTo = (p) => fetchList(p)
const onSearch = () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(() => fetchList(1), 300)
}

const refreshMyTasks = () => window.dispatchEvent(new Event('my-tasks:refresh'))

const openLinkedInvoice = () => {
  const invoiceNumber = String(route.query.invoice ?? '')
  if (!invoiceNumber || linkedInvoiceOpened.value === invoiceNumber) return

  const invoice = items.value.find(item => item.invoice_number === invoiceNumber)
  if (!invoice || !activeClaim(invoice)?.is_mine) return

  linkedInvoiceOpened.value = invoiceNumber
  openVerify(invoice)
}

const showProof = ref(false)
const proofUrl = ref('')
const proofLoading = ref(false)
const proofError = ref('')
let proofRequest = 0

const resetProof = () => {
  proofRequest++
  showProof.value = false
  proofUrl.value = ''
  proofError.value = ''
  proofLoading.value = false
}

const loadProof = async () => {
  const request = ++proofRequest
  proofLoading.value = true
  proofError.value = ''
  const { data, error } = await helper.popUrl(activeInvoice.value.id)
  if (request !== proofRequest) return
  proofLoading.value = false
  proofUrl.value = data.value?.data?.url || ''
  if (!proofUrl.value) proofError.value = error.value?.data?.message || 'Could not load the proof of payment.'
}

const viewProof = () => {
  showProof.value = true
  if (!proofLoading.value && (!proofUrl.value || proofError.value)) loadProof()
}

const switchReviewTab = () => {
  if (showProof.value) showProof.value = false
  else viewProof()
  document.getElementById(showProof.value ? 'proof-tab' : 'receipt-tab').focus()
}

const openVerify = async (inv) => {
  document.getElementById('receipt-panel').scrollTop = 0
  activeInvoice.value = inv
  walletSource.value = ''
  verifyNotes.value = ''
  candidates.value = []
  pop.value = inv?.latest_transaction || null // Seed immediately; the context endpoint refreshes the full POP.
  wallet.value = []
  walletReceipting.value = null
  contextError.value = ''
  selectedBtId.value = null
  manualQuery.value = ''
  hasSearched.value = false
  claimFeedback.value = null
  document.getElementById('pop_verify_modal').showModal()
  await refreshBalances()
}

async function repickInvoice() {
  const inv = activeInvoice.value
  const request = walletPreviewRequest
  await pickInvoice(inv)
  if (request === walletPreviewRequest) await refreshBalances()
}

function handleClaimConflict(error) {
  if ((error?.response?.status ?? error?.status) !== 409) return false
  const claim = error.data?.data?.claim
  updateInvoiceClaim(activeInvoice.value.id, claim ?? null)
  canRepick.value = !claim
  contextError.value = claim
    ? (claim.owner?.name || 'Another officer') + ' is working on this invoice.'
    : 'Your invoice pick has expired. Pick the invoice again to continue.'
  walletReceipting.value = null
  selectedBtId.value = null
  return true
}

async function refreshBalances() {
  clearTimeout(deliveryTimer)
  crmOpening.value = null
  reservationError.value = reservationNotice.value = ''
  const inv = activeInvoice.value
  const request = ++walletPreviewRequest
  contextError.value = ''
  canRepick.value = false
  walletReceipting.value = null
  contextLoading.value = true
  const { data, error } = await helper.verificationContext(inv.id)
  if (request !== walletPreviewRequest) return
  contextLoading.value = false
  if (!error.value) {
    const payload = data.value?.data ?? {}
    updateInvoiceClaim(inv.id, payload.claim)
    walletSource.value = payload.wallet_source
    pop.value = payload.pop ?? pop.value
    wallet.value = payload.wallet ?? []
    walletReceipting.value = payload.wallet_receipting ?? null
    if (payload.crm_wallet_preview_enabled && walletSource.value !== 'CONTINUITY') {
      if (walletSource.value === 'UNLINKED') crmOpening.value = { status: 'unverified' }
      else void loadCrmOpening(inv.id, request)
    }
    if (walletSource.value === 'CONTINUITY') {
      candidates.value = []
      selectedBtId.value = null
    }
  } else {
    if (handleClaimConflict(error.value)) return
    const message = error.value?.data?.message || error.value?.message || 'Verification details could not be loaded.'
    contextError.value = message
    toast.error({ title: 'Unable to load details', message, position: 'topRight', layout: 2 })
  }
}
async function loadCrmOpening(invoiceId, request, syncCustomer = false) {
  reservationError.value = reservationNotice.value = ''
  reserveAmount.value = ''
  reserveConfirmed.value = false
  crmOpening.value = { status: 'loading' }
  try {
    const { data } = await helper.crmWalletPreview(invoiceId, syncCustomer)
    if (request !== walletPreviewRequest) return
    if (syncCustomer) return refreshBalances()
    crmOpening.value = data
    if (shortfallCents.value > 0 && shortfallCents.value <= availableCents.value) {
      reserveAmount.value = (shortfallCents.value / 100).toFixed(2)
    }
  } catch (error) {
    if (request !== walletPreviewRequest) return
    crmOpening.value = { status: 'refresh' }
    reservationError.value = error?.data?.message || 'Unable to confirm the customer and balance in CRM.'
  }
}
function endReview() {
  ++walletPreviewRequest
  clearTimeout(deliveryTimer)
  resetProof()
}

async function reserveWallet() {
  if (busy.value || !reserveValid.value || !reserveConfirmed.value) return
  const request = walletPreviewRequest
  const invoiceId = activeInvoice.value.id
  const { currency, type } = crmBalance.value
  const target = toCents(walletReceipting.value.available) + reserveCents.value
  const amount = reserveAmount.value
  const remainder = (availableCents.value - reserveCents.value) / 100
  busy.value = true
  reservationNotice.value = reservationError.value = ''
  try {
    await helper.reserveCrmWallet(invoiceId, { currency, type, amount, shortfall: isShortfall.value, snapshot: crmOpening.value.snapshot, confirmed: true })
    if (request !== walletPreviewRequest) return
    selectedBtId.value = null
    reservationNotice.value = currency + ' ' + formatAmount(amount) + ' reserved for ZEPPS. ' + currency + ' ' + formatAmount(remainder) + ' remains in EGP.'
    if (walletSource.value === 'CRM' || walletSource.value === 'UNLINKED') {
      const message = reservationNotice.value
      await refreshBalances()
      if (activeInvoice.value?.id === invoiceId) toast.success({ title: 'Reserved in CRM', message, position: 'topRight', layout: 2 })
      return
    }
    crmOpening.value = { status: 'pending' }
    void checkDelivery(invoiceId, request, target, 10)
  } catch (error) {
    if (request !== walletPreviewRequest) return
    crmOpening.value = { status: 'refresh' }
    reservationError.value = [403, 409, 422].includes(error?.status) ? error.data?.message : 'Reservation not confirmed. Check both balances before trying again.'
  } finally {
    busy.value = false
  }
}

async function checkDelivery(invoiceId, request, target, attempts) {
  const { data, error } = await helper.verificationContext(invoiceId)
  if (request !== walletPreviewRequest) return
  if (!error.value) {
    updateInvoiceClaim(invoiceId, data.value.data.claim)
    wallet.value = data.value.data.wallet
    walletReceipting.value = data.value.data.wallet_receipting
    if (toCents(walletReceipting.value?.available) >= target) {
      await loadCrmOpening(invoiceId, request)
      if (request === walletPreviewRequest) reservationNotice.value = 'Wallet updated. The invoice remains open.'
      return
    }
  }
  if (handleClaimConflict(error.value)) return
  if (attempts > 1 && !error.value) {
    deliveryTimer = setTimeout(() => checkDelivery(invoiceId, request, target, attempts - 1), 3000)
  } else {
    crmOpening.value = { status: 'refresh' }
    reservationError.value = 'ZEPPS balance update pending. Refresh balances to check delivery before reserving more.'
  }
}

const closeVerify = () => document.getElementById('pop_verify_modal').close()

const runManualSearch = async () => {
  if (!activeInvoice.value) return
  const q = manualQuery.value.trim()
  if (q.length < 3) return
  hasSearched.value = true
  selectedBtId.value = null
  claimFeedback.value = null
  searching.value = true
  const { data, error } = await helper.manualBankSearch(activeInvoice.value.id, q)
  searching.value = false
  if (!error.value) {
    candidates.value = claimableTransactions(data.value?.data?.results)
  } else {
    candidates.value = []
    const message = error.value?.data?.message || error.value?.message || 'Bank transactions could not be searched.'
    toast.error({ title: 'Search failed', message, position: 'topRight', layout: 2 })
  }
}

const openCancel = (inv) => {
  activeInvoice.value = inv
  cancelNotes.value = ''
  cancelError.value = ''
  document.getElementById('pop_cancel_modal').showModal()
}
const closeCancel = () => document.getElementById('pop_cancel_modal').close()

const claimDeposit = async () => {
  if (!activeInvoice.value || !selectedBtId.value || busy.value || contextLoading.value) return
  busy.value = claimingDeposit.value = true
  claimFeedback.value = null
  try {
    const { data, error } = await helper.claimDeposit(activeInvoice.value.id, { bank_transaction_id: selectedBtId.value })
    selectedBtId.value = null
    candidates.value = []
    hasSearched.value = false
    if (error.value) {
      if (error.value.data?.data?.claim !== undefined && handleClaimConflict(error.value)) return
      const message = error.value.data?.message || 'Claim not confirmed. Refresh balances before trying again.'
      claimFeedback.value = { type: 'error', message }
      toast.error({ title: 'Claim not confirmed', message, position: 'topRight', layout: 2 })
    } else {
      const message = data.value.message
      claimFeedback.value = { type: 'success', message }
      toast.success({ title: 'Bank deposit claimed', message, position: 'topRight', layout: 2 })
    }
    await refreshBalances()
    document.getElementById('receipt-panel')?.scrollTo({ top: 0, behavior: 'smooth' })
  } finally {
    busy.value = claimingDeposit.value = false
  }
}

const confirmReceiptFromWallet = async () => {
  if (!activeInvoice.value || !walletReceipting.value?.eligible || busy.value) return
  busy.value = true
  walletSettling.value = true
  claimFeedback.value = null
  const { data, error } = await helper.receiptFromWallet(activeInvoice.value.id, { notes: verifyNotes.value || null })
  busy.value = false
  walletSettling.value = false

  if (error.value) {
    if (handleClaimConflict(error.value)) return
    const message = error.value?.data?.message || error.value?.message || 'The invoice could not be receipted from the wallet.'
    claimFeedback.value = { type: 'error', message }
    toast.error({ title: 'Wallet receipting failed', message, position: 'topRight', layout: 2 })
    return
  }

  toast.success({ title: 'Invoice receipted', message: data.value?.message || 'Invoice settled from the company wallet.', position: 'topRight', layout: 2 })
  refreshMyTasks()
  closeVerify()
  await fetchList(meta.value.current_page)
}


const confirmCancel = async () => {
  if (!activeInvoice.value) return
  if (!cancelNotes.value || cancelNotes.value.trim().length < 5) {
    cancelError.value = 'Please provide at least 5 characters explaining the issue.'
    return
  }
  busy.value = true
  cancelError.value = ''
  const { error } = await helper.cancel(activeInvoice.value.id, { notes: cancelNotes.value })
  busy.value = false
  if (!error.value) {
    refreshMyTasks()
    closeCancel()
    await fetchList(meta.value.current_page)
  }
}

const formatAmount = (v) => {
  if (v == null || v === '') return '—'
  const n = Number(v)
  if (!Number.isFinite(n)) return '—'
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

const claimableTransactions = (rows) => (Array.isArray(rows) ? rows : [])
  .filter(row => !row.status || String(row.status).toUpperCase() === 'PENDING')

const formatDate = (v) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString()
}

onMounted(() => {
  clockTimer = window.setInterval(() => {
    nowTick.value = Date.now()
  }, 60000)
  if (canAccess.value) fetchList(1)
})

watch(() => route.query.invoice, async (invoiceNumber) => {
  const value = String(invoiceNumber ?? '')
  if (!value) return

  linkedInvoiceOpened.value = null
  const linkedType = String(route.query.type ?? '')
  if (invoiceTypes.includes(linkedType)) type.value = linkedType
  searchInput.value = value
  await fetchList(1)
})

onBeforeUnmount(() => {
  endReview()
  if (searchTimer) clearTimeout(searchTimer)
  if (clockTimer) clearInterval(clockTimer)
})
</script>
