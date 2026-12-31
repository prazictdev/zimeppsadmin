<template>
  <div class="space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-semibold">CRM synchronization</h1>
        <p class="mt-1 text-sm text-base-content/60">{{ monitor?.crm_primary ? 'CRM processes payments. ZEPPS sends verified outage payments to CRM after recovery.' : 'Track transfers between ZEPPS and PRAZ CRM.' }}</p>
      </div>
      <div v-if="canAccess && resource !== 'cutover-readiness'" class="flex flex-wrap gap-2">
        <NuxtLink to="/crm-sync/reconciliation" class="btn btn-sm btn-primary"><Icon name="lucide:link-2" /> Reconcile customers</NuxtLink>
        <button type="button" class="btn btn-sm btn-outline self-start" :disabled="loading" @click="load()">
          <Icon name="lucide:refresh-cw" class="h-4 w-4" :class="{ 'animate-spin': loading }" /> Refresh
        </button>
      </div>
    </header>

    <div v-if="!canAccess" class="alert alert-error" role="alert">You do not have permission to view CRM synchronization records.</div>
    <template v-else>
      <section v-if="monitor && resource !== 'cutover-readiness'" aria-label="Background services" class="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl border border-base-300 bg-base-100 px-5 py-4">
        <div class="flex items-center gap-3">
          <Icon name="lucide:refresh-cw" class="size-5 text-primary" />
          <div>
            <h2 class="text-sm font-semibold">{{ monitor.enabled ? 'Automatic sync' : 'Automatic sync disabled' }}</h2>
            <p class="text-xs text-base-content/70">{{ !monitor.enabled ? 'CRM integration is disabled on the server.' : monitor.ledger ? 'Financial events every minute · Customers and open invoices every 5 min' : 'Financial events every minute · Local wallet disabled' }}</p>
          </div>
        </div>
        <template v-if="monitor.enabled">
          <div v-for="service in services" :key="service.key" class="text-sm">
            <div class="flex items-center gap-2 font-medium">
              <span class="size-2 rounded-full" :class="service.recent ? 'bg-emerald-600' : 'bg-amber-500'" />
              {{ service.label }}
            </div>
            <p class="pl-4 text-xs text-base-content/70">{{ service.status }}</p>
          </div>
        </template>
        <p class="text-xs text-base-content/70 sm:ml-auto">Checked {{ clock(monitor.now) }} · Refreshes every 30s</p>
      </section>
      <section class="overflow-hidden rounded-xl border border-base-300 bg-base-100">
        <nav aria-label="Synchronization views" class="flex gap-5 overflow-x-auto border-b border-base-300 px-5">
          <button v-for="tab in tabs" :key="tab.key" type="button"
            class="flex shrink-0 items-center gap-2 border-b-2 py-4 text-sm font-medium outline-offset-[-3px]"
            :class="resource === tab.key ? 'border-primary text-primary' : 'border-transparent text-base-content/70 hover:text-base-content'"
            :aria-pressed="resource === tab.key" @click="switchTab(tab.key)">
            <Icon :name="tab.icon" class="size-4" /> {{ tab.label }}
            <span v-if="tab.key === 'failures' && monitor" class="badge badge-sm" :class="monitor.failures ? 'badge-error badge-soft' : 'badge-ghost'">{{ monitor.failures }}</span>
          </button>
        </nav>
        <CutoverReadiness v-if="resource === 'cutover-readiness'" @inspect="switchTab" />
        <template v-else>
        <div class="flex flex-col gap-3 border-b border-base-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 class="font-semibold">{{ activeTab.label }}</h2>
            <p class="mt-0.5 text-xs text-base-content/55">{{ activeTab.description }}</p>
          </div>
          <form class="flex items-center gap-2" @submit.prevent="searchRecords">
            <label class="input input-sm w-full sm:w-64">
              <Icon name="lucide:search" class="h-4 w-4 text-base-content/50" />
              <input v-model="search" type="search" :placeholder="resource === 'wallet-reconciliation' ? 'Company, reference or ID' : resource === 'wallet-reservations' ? 'Company, number or user' : resource === 'customers' ? 'Search either name or number' : 'Search records'" aria-label="Search synchronization records" />
            </label>
            <button type="submit" class="btn btn-sm btn-primary" :disabled="loading">Search</button>
          </form>
        </div>
        <div v-if="['invoices', 'customers', 'bank-transactions', 'suspenses', 'wallet-reconciliation'].includes(resource)" role="group" :aria-label="resource === 'suspenses' ? 'Filter by utilization status' : resource === 'bank-transactions' ? 'Filter by wallet credit status' : 'Filter by sync status'" class="flex flex-wrap gap-2 border-b border-base-200 px-5 py-3">
          <button v-if="reservationId" type="button" class="btn btn-sm rounded-full btn-outline btn-primary" @click="switchTab('suspenses')" title="Show all suspenses">
            Reservation #{{ reservationId }} <Icon name="lucide:x" class="size-3" />
          </button>
          <button v-for="filter in statusFilters" :key="filter.key" type="button"
            class="btn btn-sm gap-2 rounded-full border shadow-none"
            :class="statusFilter === filter.key ? 'border-primary bg-primary/10 text-primary' : 'border-base-300 bg-base-100 hover:bg-base-200'"
            :aria-pressed="statusFilter === filter.key" @click="filterStatus(filter.key)">
            <span v-if="filter.key" class="size-2 rounded-full" :class="['failed', 'cancelled', 'overcredited'].includes(filter.key) ? 'bg-error' : ['synced', 'credited', 'utilized', 'balanced'].includes(filter.key) ? 'bg-success' : ['partially_utilized', 'pending'].includes(filter.key) ? 'bg-info' : 'bg-warning'" />
            {{ filter.label }}
            <span class="font-semibold tabular-nums">{{ filter.count?.toLocaleString() ?? '—' }}</span>
          </button>
        </div>
        <div v-if="error" role="alert" class="alert alert-error m-4"><Icon name="lucide:alert-circle" /> {{ error }}</div>
        <div v-else-if="loading" class="space-y-3 p-5"><div v-for="index in 5" :key="index" class="skeleton h-10" /></div>
        <div v-else-if="!rows.length" class="px-4 py-16 text-center">
          <Icon :name="emptyFailures ? 'lucide:circle-check' : 'lucide:search'" class="mx-auto mb-3 size-8 text-primary" />
          <p v-if="resource === 'online-payments' && !appliedSearch" class="font-semibold">No paid online payments yet</p>
          <p v-else class="font-semibold">{{ emptyFailures ? 'No transfers need attention' : 'No matching records' }}</p>
          <p v-if="emptyFailures" class="mt-1 text-sm text-base-content/70">New synchronization failures will appear here.</p>
          <button v-if="appliedSearch" class="btn btn-sm btn-ghost mt-2" @click="search = ''; searchRecords()">Clear search</button>
        </div>
        <ul v-else-if="resource === 'failures'" class="divide-y divide-base-200">
          <li v-for="row in rows" :key="rowKey(row)" class="grid items-start gap-3 px-5 py-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_auto] md:gap-6">
            <div class="min-w-0">
              <p class="flex items-start gap-2 text-sm font-semibold"><Icon name="lucide:circle-alert" class="mt-0.5 size-4 shrink-0 text-error" />{{ row.steps[0].label }}<span v-if="row.credit && row.amount != null" class="tabular-nums text-primary">{{ amountLabel(row) }}</span></p>
              <p class="mt-1 break-words pl-6 text-sm">{{ row.reference || row.secondary_reference || 'No reference' }}</p>
              <p v-if="row.credit?.crm_name" class="mt-1 break-words pl-6 text-sm font-medium">{{ row.credit.crm_name }}<span v-if="row.credit.selected_invoice_id" class="ml-2 text-xs font-normal text-base-content/70">Latest invoice match</span></p>
              <p v-else-if="row.credit?.crm_match_count > 1" class="pl-6 text-sm font-medium">{{ row.credit.crm_match_count }} CRM customers share this number</p>
              <p v-if="row.customer && !row.credit?.reason" class="break-words pl-6 text-xs text-base-content/70">{{ row.customer }}</p>
              <p v-if="row.credit" class="mt-1 pl-6 text-xs text-base-content/70">{{ [row.credit.bank, row.credit.wallet_type, creditDate(row.credit.transaction_date)].filter(Boolean).join(' · ') }}</p>
            </div>
            <div class="min-w-0 pl-6 md:pl-0">
              <p class="line-clamp-3 break-words text-sm">{{ row.steps[0].message || 'No error message was recorded.' }}</p>
              <NuxtLink v-if="row.credit?.reason && row.customer" to="/crm-sync/reconciliation" class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-2">
                <Icon name="lucide:link-2" /> Review customer link
              </NuxtLink>
              <p class="mt-1 text-xs text-base-content/70">Updated {{ dateLabel(row.updated_at, true) }}<span v-if="row.steps[0].attempts != null"> · Attempts {{ row.steps[0].attempts }}</span></p>
            </div>
            <div class="flex gap-2 pl-6 md:pl-0">
              <template v-if="row.target">
                <div v-if="row.target.resource === 'customers'" class="max-w-64 space-y-1">
                  <button class="btn btn-sm btn-outline" :disabled="!!checking[row.id]" @click="checkCustomer(row)">{{ checking[row.id] ? 'Checking…' : 'Check CRM' }}</button>
                  <button v-if="canEdit && liveMatches[row.id]?.eligible && liveMatches[row.id]?.local === row.reference" class="btn btn-primary btn-sm" @click="reconcileCustomer({ ...row, live: true, crm_regnumber: liveMatches[row.id].regnumber, reconcile_customer_id: liveMatches[row.id].customer_id })">Reconcile</button>
                  <p class="text-xs" v-if="liveMatches[row.id]?.local === row.reference">{{ liveMatches[row.id].reason || liveMatches[row.id].regnumber }}</p>
                </div>
                <ReservationCrmCheck v-else-if="row.target.resource === 'wallet-reservations'" :reservation-id="row.target.id" />
                <CrmRecordCheck v-else :key="row.target.resource + row.target.id" :resource="row.target.resource" :record-id="row.target.id" :number="row.reference" :can-edit="canEdit" @reconciled="recordReconciled" />
              </template>
              <button class="btn btn-sm btn-ghost" @click="openDetails(row)">Details</button>
              <button v-if="!row.target && canEdit && row.steps[0].can_retry" class="btn btn-sm btn-outline btn-primary" :disabled="!!retrying" @click="retryRow(row)">
                <Icon name="lucide:rotate-cw" /> Retry
              </button>
            </div>
          </li>
        </ul>
        <div v-else-if="resource === 'wallet-reconciliation'">
          <p class="flex items-center gap-2 border-b border-base-200 bg-base-200/40 px-5 py-3 text-xs text-base-content/75">
            <Icon name="lucide:calculator" class="size-4 shrink-0" />
            Variance = original deposit − EGP utilized − ZEPPS credited − available in CRM. ZEPPS credits include funds already spent.
            <button type="button" class="btn btn-sm btn-outline ml-auto" :disabled="loading" @click="load()">Check CRM</button>
          </p>
          <div class="overflow-x-auto">
            <table class="table table-sm">
              <thead class="bg-base-200/30">
                <tr>
                  <th>Company &amp; deposit</th><th class="text-right">Original deposit</th><th class="text-right">EGP utilized</th>
                  <th class="text-right">ZEPPS credited</th><th class="text-right">Available in CRM</th>
                  <th class="text-right">Variance</th><th>Status</th><th class="text-right">Details</th>
                </tr>
              </thead>
              <tbody v-for="row in rows" :key="row.id" class="border-b border-base-200">
                <tr :class="{ 'bg-error/5': row.status === 'overcredited' }">
                  <td class="min-w-52 py-3">
                    <p class="font-semibold">{{ row.company || 'Unlinked company' }}</p>
                    <p class="text-xs text-base-content/65">{{ row.regnumber }} · {{ row.reference || 'Suspense #' + row.id }}</p>
                  </td>
                  <td v-for="field in ['amount', 'egp_used', 'credited', 'available', 'variance']" :key="field"
                    class="whitespace-nowrap text-right tabular-nums" :class="{ 'font-semibold': field === 'variance', 'text-error': field === 'variance' && row.status === 'overcredited' }">
                    {{ amountLabel(row, field) }}
                  </td>
                  <td><span class="badge badge-sm badge-soft whitespace-nowrap" :class="reconciliationStates[row.status].color">{{ reconciliationStates[row.status].label }}</span>
                    <p v-if="row.status === 'overcredited' && Number(row.excess) > 0" class="mt-1 text-xs font-semibold text-error">{{ amountLabel(row, 'excess') }} excess</p>
                  </td>
                  <td class="text-right">
                    <button class="btn btn-ghost btn-sm" type="button" :aria-expanded="expandedDeposit === row.id"
                      :aria-label="'Show ledger details for ' + (row.reference || row.id)" @click="expandedDeposit = expandedDeposit === row.id ? null : row.id">
                      {{ expandedDeposit === row.id ? 'Hide' : 'View' }}<Icon name="lucide:chevron-down" class="size-4" :class="{ 'rotate-180': expandedDeposit === row.id }" />
                    </button>
                  </td>
                </tr>
                <tr v-if="expandedDeposit === row.id">
                  <td colspan="8" class="bg-base-200/30 p-5">
                    <p v-for="issue in row.issues" :key="issue" class="mb-2 flex items-center gap-2 font-medium">
                      <Icon name="lucide:info" class="size-4" />{{ issue }}
                    </p>
                    <div class="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                      <span v-if="row.bank_id">Bank transaction #{{ row.bank_id }}</span>
                      <span v-if="row.parts.length">CRM suspense #{{ row.id }}</span>
                      <span v-if="row.spent != null">ZEPPS utilized {{ amountLabel(row, 'spent') }}</span>
                      <span v-if="Number(row.primary_used) > 0">Processed directly in CRM {{ amountLabel(row, 'primary_used') }}</span>
                      <span v-if="row.mirrored != null">Recorded in CRM {{ amountLabel(row, 'mirrored') }}</span>
                    </div>
                    <div class="mt-3 grid gap-4 md:grid-cols-2">
                      <div>
                        <h3 class="mb-1 font-semibold">CRM ownership</h3>
                        <p v-if="!row.parts.length">No linked deposit</p>
                        <div v-for="part in row.parts" :key="part.id" class="py-1">
                          #{{ part.id }} · {{ part.owner }} · {{ amountLabel({ ...part, currency: row.currency }) }}
                          <span class="text-xs text-base-content/65"> · EGP used {{ amountLabel({ ...part, currency: row.currency }, 'egp_used') }}</span>
                          <p class="font-mono text-xs text-base-content/65">{{ part.uuid }}</p>
                        </div>
                      </div>
                      <div>
                        <h3 class="mb-1 font-semibold">ZEPPS wallet entries</h3>
                        <p v-if="!row.entries.length">No wallet credit posted</p>
                        <div v-for="entry in row.entries" :key="entry.id" class="py-1">
                          #{{ entry.id }} · {{ entry.source }} · {{ amountLabel(entry) }}
                          <p class="text-xs text-base-content/65">{{ entry.company }} · {{ entry.regnumber }}</p>
                          <CrmRecordCheck resource="suspenses" :record-id="entry.id" :number="'suspense #' + entry.id" :can-edit="canEdit && row.status !== 'overcredited'" @reconciled="recordReconciled" />
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div v-else-if="resource === 'wallet-reservations'" class="overflow-x-auto">
          <table class="table table-sm min-w-4xl">
            <thead><tr>
              <th>Company</th><th class="text-right">Amount reserved</th><th>Reserved by</th><th>Date requested</th><th>ZEPPS status</th><th>Live CRM check</th><th>Failure reason</th><th class="text-right">Actions</th>
            </tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id">
                <td>
                  <p class="font-medium">{{ row.company }}</p>
                  <p class="text-xs text-base-content/60">{{ row.regnumber }}</p>
                </td>
                <td class="space-y-1 whitespace-nowrap text-right">
                  <div v-for="item in row.amounts" :key="item.currency + item.type">
                    <p class="font-semibold tabular-nums">{{ amountLabel(item) }}</p>
                    <p class="text-xs text-base-content/60">{{ item.type === 'REFUNDABLE' ? 'Refundable' : 'Non-refundable' }}</p>
                  </div>
                  <p v-if="row.sync_status === 'UNCONFIRMED'" class="text-xs text-warning-content bg-warning/20 px-1 rounded">Confirmation missing</p>
                </td>
                <td>{{ row.reserved_by }}</td>
                <td class="whitespace-nowrap">{{ dateLabel(row.date, true) }}<p class="text-xs text-base-content/60">Request #{{ row.id }}</p></td>
                <td>
                  <span class="badge badge-sm whitespace-nowrap" :class="tone(row.sync_status)">{{ row.sync_status === 'CANCELLING' ? 'Removal pending' : label(row.sync_status) }}</span>
                  <p v-if="row.overlapping_requests?.length" class="mt-1 text-xs font-medium text-warning-content bg-warning/20 rounded px-1">Shares a deposit with #{{ row.overlapping_requests.join(', #') }}</p>
                  <p v-if="row.total > 1" class="mt-1 text-xs text-base-content/60">{{ row.synced }} of {{ row.total }} credits synced</p>
                </td>
                <td class="align-middle">
                  <ReservationCrmCheck :key="[row.id, row.sync_status, row.synced].join('-')" :reservation-id="row.id"
                    @missing="missingReservations[row.id] = $event ? row.sync_status : null" />
                </td>
                <td class="max-w-xs text-xs">
                  <p v-if="missingLocallyRemovable(row)" class="min-w-36">No credit posted. Review the request before removing it locally.</p>
                  <p v-else-if="row.failure_reason" class="min-w-48 break-words" :class="row.sync_status === 'FAILED' ? 'text-error' : 'text-base-content/80'">{{ row.failure_reason }}</p>
                  <span v-else class="text-base-content/40">—</span>
                </td>
                <td class="text-right">
                  <button v-if="row.synced" type="button" class="btn btn-link btn-sm whitespace-nowrap" @click="switchTab('suspenses', row.id)">View suspenses</button>
                  <button v-if="canEdit && !missingLocallyRemovable(row) && (row.sync_status === 'FAILED' || (row.sync_status === 'UNCONFIRMED' && !row.overlapping_requests?.length))" type="button"
                    class="btn btn-sm btn-outline btn-primary" :disabled="!!retrying"
                    :aria-label="'Retry wallet reservation for ' + row.company"
                    @click="retryStep({ kind: 'wallet-reservation', id: row.id, can_retry: true })">
                    <Icon name="lucide:refresh-cw" class="size-4" :class="{ 'animate-spin': retrying === 'wallet-reservation-' + row.id }" />
                    Retry
                  </button>
                  <button v-if="canEdit && !row.synced && ['PENDING', 'UNCONFIRMED', 'FAILED', 'CANCELLING'].includes(row.sync_status)"
                    type="button" class="btn btn-sm btn-ghost text-error whitespace-nowrap" :disabled="!!retrying" @click="openRemoval(row)">
                    <Icon name="lucide:trash-2" class="size-4" />
                    {{ missingLocallyRemovable(row) ? 'Remove from ZEPPS' : row.sync_status === 'CANCELLING' ? 'Retry removal' : 'Remove and start again' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="resource === 'customers'" class="overflow-x-auto">
          <table class="table table-sm min-w-4xl">
            <thead><tr class="bg-base-200/50 text-xs">
              <th class="w-1/5">ZEPPS name</th>
              <th class="w-1/5">CRM name</th>
              <th class="whitespace-nowrap">Registration number</th>
              <th>Status</th>
              <th>Comment</th>
              <th class="text-right">Action</th>
            </tr></thead>
            <tbody>
              <tr v-for="row in customerRows" :key="row.id" class="hover:bg-base-200/40">
                <th scope="row" class="py-3 font-medium wrap-anywhere">{{ row.customer }}</th>
                <td class="wrap-anywhere">{{ row.crm_name || '—' }}</td>
                <td class="font-mono text-xs">
                  <p>{{ row.reference || '—' }}</p>
                  <p v-if="row.crm_regnumber && row.crm_regnumber !== row.reference" class="mt-1 text-base-content/70">CRM · {{ row.crm_regnumber }}</p>
                </td>
                <td>
                  <span class="badge badge-sm whitespace-nowrap" :class="tone(row.sync_status)">{{ label(row.sync_status) }}</span>
                  <p v-if="row.steps[0].synced_at" class="mt-1 whitespace-nowrap text-xs text-base-content/60" title="Last successful sync">{{ dateLabel(row.steps[0].synced_at, true) }}</p>
                </td>
                <td class="max-w-xs wrap-anywhere" aria-live="polite" :class="row.live ? 'text-primary' : row.sync_status === 'FAILED' ? 'text-error' : 'text-base-content/75'">{{ row.comment }}</td>
                <td>
                  <div class="flex justify-end gap-1">
                    <button type="button" class="btn btn-sm btn-ghost" @click="openDetails(row)">Details</button>
                    <button type="button" class="btn btn-sm btn-outline whitespace-nowrap"
                      :disabled="!!checking[row.id] || !!reconciling" @click="checkCustomer(row)">
                      <span v-if="checking[row.id]" class="loading loading-spinner loading-xs" />
                      {{ checking[row.id] ? 'Checking…' : 'Check CRM' }}
                    </button>
                    <button v-if="canEdit && row.reconcile_customer_id" type="button" class="btn btn-sm btn-primary"
                      :disabled="!!reconciling || !!retrying" :title="'Update ZEPPS to ' + row.crm_regnumber"
                      @click="reconcileCustomer(row)">
                      <span v-if="reconciling === row.id" class="loading loading-spinner loading-xs" />
                      <Icon v-else name="lucide:link-2" /> Reconcile
                    </button>
                    <NuxtLink v-else-if="row.needs_review" class="btn btn-sm btn-outline btn-primary" :to="{ path: '/crm-sync/reconciliation', query: { search: row.reference || row.customer } }">Review</NuxtLink>
                    <button v-if="canEdit && !row.reconcile_customer_id && retryable(row).length" type="button" class="btn btn-sm btn-outline btn-primary" :disabled="!!retrying" @click="retryRow(row)">Retry</button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else-if="resource === 'bank-transactions'" class="overflow-x-auto">
          <table class="table table-sm min-w-4xl">
            <thead><tr class="bg-base-200/50 text-xs">
              <th>Reference</th><th>Date</th><th class="text-right">Amount</th><th>Claim status</th>
              <th>CRM customer</th><th>Customer on ZEPPS?</th><th>Wallet credit</th><th>Live CRM status</th><th class="text-right">Action</th>
            </tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="rowKey(row)" class="hover:bg-base-200/40">
                <th scope="row" class="py-3 font-medium"><p class="font-mono text-xs">{{ row.reference || '—' }}</p>
                  <p class="text-xs text-base-content/65">{{ row.credit ? row.credit.bank || row.credit.statement_reference : row.secondary_reference }}</p>
                </th>
                <td class="whitespace-nowrap">{{ creditDate(row.date) }}</td>
                <td class="whitespace-nowrap text-right font-medium tabular-nums">{{ amountLabel(row) }}</td>
                <td><span class="badge badge-sm badge-soft badge-info">Claimed</span></td>
                <td>{{ row.credit?.crm_name || '—' }}<p v-if="row.credit" class="font-mono text-xs text-base-content/65">{{ row.customer }}</p></td>
                <td>
                  <template v-if="row.on_zepps">
                    <span class="badge badge-sm badge-soft badge-success">Yes</span>
                    <p class="mt-1 text-xs">{{ row.zepps_name }}</p>
                  </template>
                  <span v-else-if="row.on_zepps === false" class="badge badge-sm badge-soft badge-warning whitespace-nowrap">{{ row.crm_only ? 'No · CRM only' : 'No match' }}</span>
                  <span v-else class="badge badge-sm badge-soft badge-warning">Review match</span>
                </td>
                <td><span class="badge badge-sm whitespace-nowrap" :class="tone(row.credit_status || row.sync_status)">{{ row.credit_status === 'CREDITED' ? 'Credited' : label(row.credit_status || row.sync_status) }}</span></td>
                <td><CrmRecordCheck :key="row.bank_id || row.id" resource="bank-transactions" :record-id="row.bank_id || row.id" :number="row.reference" :can-edit="canEdit" @reconciled="recordReconciled" /></td>
                <td class="text-right"><button type="button" class="btn btn-sm btn-ghost" @click="openDetails(row)">Details</button></td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="overflow-x-auto">
          <table class="table table-sm">
            <thead><tr class="bg-base-200/50 text-xs">
              <th>Reference</th><th>Customer</th><th v-if="resource === 'suspenses'">Platform</th><th class="hidden lg:table-cell">Date</th><th class="text-right">{{ resource === 'suspenses' ? 'Original amount' : 'Amount' }}</th>
              <template v-if="resource === 'suspenses'">
                <th class="whitespace-nowrap text-right">Total utilized</th>
                <th class="whitespace-nowrap text-right">Balance remaining</th>
              </template>
              <th>{{ resource === 'online-payments' ? 'Payment status' : 'Record status' }}</th><th>{{ resource === 'suspenses' ? 'Credit sync' : 'CRM sync' }}</th>
              <th v-if="resource === 'suspenses'" class="whitespace-nowrap">Utilization sync</th>
              <th>Live CRM status</th>
              <th class="text-right">Actions</th>
            </tr></thead>
            <tbody>
              <tr v-for="row in rows" :key="row.id" class="hover:bg-base-200/40">
                <td class="max-w-64"><p class="break-all font-mono text-xs font-medium">{{ row.reference || '—' }}</p><p v-if="row.secondary_reference" class="mt-0.5 break-all text-xs text-base-content/55">{{ row.secondary_reference }}</p></td>
                <td><p class="min-w-24 font-medium">{{ row.customer || '—' }}</p><span v-if="resource !== 'suspenses'" class="text-xs text-base-content/50">{{ row.source }}</span></td>
                <td v-if="resource === 'suspenses'">
                  <span class="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
                    <Icon :name="row.source === 'PRAZ_CRM' ? 'lucide:landmark' : 'lucide:wallet'" class="size-4 text-primary" />
                    {{ row.platform }}
                  </span>
                </td>
                <td class="hidden whitespace-nowrap text-xs lg:table-cell">{{ dateLabel(row.date) }}</td>
                <td class="whitespace-nowrap text-right font-medium tabular-nums">{{ amountLabel(row) }}</td>
                <template v-if="resource === 'suspenses'">
                  <td class="whitespace-nowrap text-right tabular-nums">{{ amountLabel(row, 'total_utilized') }}</td>
                  <td class="whitespace-nowrap text-right font-semibold tabular-nums" :class="Number(row.remaining) > 0 ? 'text-primary' : 'text-base-content/60'">{{ amountLabel(row, 'remaining') }}</td>
                </template>
                <td><span v-if="row.record_status" class="badge badge-ghost badge-sm whitespace-nowrap">{{ label(row.record_status) }}</span><span v-else>—</span></td>
                <template v-if="resource === 'suspenses'">
                  <td><span class="badge badge-sm whitespace-nowrap" :class="tone(row.steps[0].status)">{{ label(row.steps[0].status) }}</span></td>
                  <td>
                    <button type="button" class="badge badge-sm whitespace-nowrap cursor-pointer hover:underline"
                      :class="tone(row.utilization_sync_status)" title="View receipt synchronization details" @click="openDetails(row)">
                      {{ row.utilization_sync_status === 'NOT_APPLICABLE' ? 'Unused' : label(row.utilization_sync_status) }}
                    </button>
                  </td>
                </template>
                <td v-else><span class="badge badge-sm whitespace-nowrap" :class="tone(row.sync_status)">{{ resource === 'online-payments' && row.sync_status === 'UNTRACKED' ? 'No sync record' : label(row.sync_status) }}</span>
                  <p v-if="resource === 'online-payments' && row.sync_status === 'SYNCED' && row.steps[0].synced_at" class="mt-1 whitespace-nowrap text-xs text-base-content/60">{{ dateLabel(row.steps[0].synced_at, true) }}</p>
                  <button v-if="['FAILED', 'AWAITING_MATCH'].includes(row.sync_status)" class="mt-1 block max-w-56 truncate text-left text-xs text-error hover:underline" @click="openDetails(row)">{{ row.steps.find(step => step.status === row.sync_status)?.message || 'View failure' }}</button>
                </td>
                <td>
                  <CrmRecordCheck :key="[resource, row.id, row.record_status, row.sync_status].join('-')" :resource="resource" :record-id="row.id" :number="row.reference" :can-edit="canEdit" @reconciled="recordReconciled" />
                </td>
                <td class="text-right">
                  <div class="flex justify-end gap-1">
                    <button type="button" class="btn btn-sm btn-square btn-ghost" title="View synchronization details" aria-label="View synchronization details" @click="openDetails(row)"><Icon name="lucide:eye" class="h-4 w-4" /></button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-base-200 p-4 text-sm">
          <p class="text-base-content/60">{{ pagination.total }} records · Page {{ page }} of {{ pagination.last_page }}</p>
          <div class="join"><button class="join-item btn btn-sm" :disabled="page <= 1 || loading" @click="changePage(page - 1)">Previous</button><button class="join-item btn btn-sm" :disabled="page >= pagination.last_page || loading" @click="changePage(page + 1)">Next</button></div>
        </div>
        </template>
      </section>
    </template>

    <dialog ref="removalDialog" class="modal" aria-labelledby="removal-heading" @cancel="retrying && $event.preventDefault()">
      <div v-if="removal" class="modal-box space-y-4">
        <h2 id="removal-heading" class="text-lg font-bold">{{ removed ? 'Reservation removed' : 'Remove reservation #' + removal.id + '?' }}</h2>
        <div>
          <p class="font-semibold">{{ removal.company }}</p>
          <p class="text-sm text-base-content/60">{{ removal.regnumber }} · {{ dateLabel(removal.date, true) }}</p>
        </div>
        <template v-if="!removed">
          <ul class="divide-y divide-base-200 rounded-lg border border-base-200 px-3">
            <li v-for="item in removal.amounts" :key="item.currency + item.type" class="flex justify-between py-2 text-sm">
              <span>{{ item.type === 'REFUNDABLE' ? 'Refundable' : 'Non-refundable' }}</span><strong>{{ amountLabel(item) }}</strong>
            </li>
          </ul>
          <p v-if="removal.localOnly" class="text-sm">ZEPPS will check CRM again. If the request is still missing and no credit has posted, it will be removed from this list. This keeps the audit history and does not release or transfer funds in CRM.</p>
          <p v-else class="text-sm">This cancels the entire request and releases any undelivered funds it holds back to EGP. A request with posted credits cannot be removed.</p>
          <p v-if="removal.overlapping_requests?.length" class="alert alert-warning text-sm">Request #{{ removal.overlapping_requests.join(', #') }} uses the same deposit. Only request #{{ removal.id }} will be removed.</p>
          <p v-if="removalError" role="alert" class="text-sm text-error">{{ removalError }}</p>
        </template>
        <p v-else class="text-sm">Check any other reservations for this company before starting again. Refresh the wallet balances on the invoice before receipting.</p>
        <div class="modal-action">
          <button type="button" class="btn" :disabled="!!retrying" @click="removalDialog.close()">{{ removed || removalError || removal.sync_status === 'CANCELLING' ? 'Close' : 'Keep reservation' }}</button>
          <NuxtLink v-if="removed" class="btn btn-primary" :to="{path: '/invoices', query: {invoice: removal.company}}">View invoices</NuxtLink>
          <button v-else type="button" class="btn btn-error" :disabled="!!retrying" @click="removeReservation">
            <span v-if="retrying" class="loading loading-spinner loading-sm" />{{ removal.localOnly ? 'Remove from ZEPPS' : 'Remove reservation' }}
          </button>
        </div>
      </div>
    </dialog>
    <dialog ref="dialog" class="modal">
      <div v-if="selected" class="modal-box max-w-2xl">
        <form method="dialog"><button class="btn btn-sm btn-circle btn-ghost absolute right-3 top-3" aria-label="Close">✕</button></form>
        <h2 class="text-lg font-semibold">Synchronization details</h2>
        <p class="mt-1 break-all text-sm text-base-content/60">{{ selected.reference }} · {{ selected.customer || selected.source }}</p>
        <p v-if="selected.platform" class="mt-2 text-sm"><span class="text-base-content/60">Platform</span> · {{ selected.platform }}</p>
        <dl v-if="selected.total_utilized != null" class="mt-4 grid gap-3 rounded-box bg-base-200/60 p-3 sm:grid-cols-3">
          <div v-for="(title, field) in suspenseAmounts" :key="field">
            <dt class="text-xs text-base-content/65">{{ title }}</dt>
            <dd class="mt-1 font-semibold tabular-nums">{{ amountLabel(selected, field) }}</dd>
          </div>
        </dl>
        <div v-if="selected.comment" class="mt-4 rounded-box bg-base-200/60 p-3 text-sm">
          <p class="text-xs text-base-content/65">CRM name and registration number</p>
          <p class="font-medium">{{ selected.crm_name || '—' }} · {{ selected.crm_regnumber || '—' }}</p>
          <p v-if="!selected.steps[0].message" class="mt-1">{{ selected.comment }}</p>
        </div>
        <div class="mt-5 space-y-3">
          <article v-for="(step, index) in selected.steps" :key="index" class="rounded-box border border-base-300 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="font-medium">{{ step.label }}</p>
              <span class="badge badge-sm" :class="tone(step.status)">{{ label(step.status) }}</span>
            </div>
            <p v-if="step.message" class="mt-2 whitespace-pre-wrap break-words text-sm" :class="step.status === 'FAILED' ? 'text-error' : 'text-base-content/65'">{{ step.message }}</p>
            <template v-if="selected.credit">
              <h3 class="mb-2 mt-5 text-sm font-semibold">Current customer match</h3>
              <dl class="grid gap-3 rounded-lg bg-base-200/60 p-3 text-sm sm:grid-cols-2">
                <div><dt class="text-xs text-base-content/70">CRM registration number</dt><dd class="break-all font-medium">{{ selected.customer || 'Missing' }}</dd></div>
                <div><dt class="text-xs text-base-content/70">CRM link</dt><dd>{{ selected.credit.link_status }}</dd></div>
                <div><dt class="text-xs text-base-content/70">ZEPPS companies with this number</dt>
                  <dd>{{ selected.credit.company_count }}<span v-if="selected.credit.company_names.length"> · {{ selected.credit.company_names.join(', ') }}{{ selected.credit.company_count > 3 ? '…' : '' }}</span></dd>
                </div>
                <div v-if="selected.credit.selected_invoice_id" class="sm:col-span-2">
                  <dt class="text-xs text-base-content/70">How CRM selected this customer</dt>
                  <dd>Several customers share this registration number. This customer has the latest invoice, #{{ selected.credit.selected_invoice_id }} dated {{ creditDate(selected.credit.selected_invoice_at?.slice(0, 10)) }}. Verify the deposit owner before linking.</dd>
                </div>
                <div v-if="selected.credit.crm_match_count > 1"><dt class="text-xs text-base-content/70">Shared registration number</dt><dd>{{ selected.credit.crm_match_count }} CRM customers. Confirm the customer ID before linking.</dd></div>
                <div v-if="selected.credit.crm_customer_id || selected.credit.crm_name"><dt class="text-xs text-base-content/70">CRM customer</dt><dd>{{ selected.credit.crm_name }} <span v-if="selected.credit.crm_customer_id">#{{ selected.credit.crm_customer_id }}</span></dd></div>
              </dl>
              <h3 class="mb-2 mt-4 text-sm font-semibold">Credit details</h3>
              <dl class="grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                <div v-for="[field, value] in creditFields" :key="field" class="min-w-0">
                  <dt class="text-xs text-base-content/70">{{ field }}</dt>
                  <dd class="break-words font-medium tabular-nums">{{ value }}</dd>
                </div>
              </dl>
              <div v-if="selected.credit.next_step" class="mt-4 border-l-2 border-primary pl-3 text-sm">
                <h3 class="font-semibold">How to resolve this</h3>
                <p class="my-1">{{ selected.credit.next_step }}</p>
                <NuxtLink v-if="selected.customer" to="/crm-sync/reconciliation" class="link link-primary font-medium">Reconcile customers</NuxtLink>
              </div>
            </template>
            <dl class="mt-3 space-y-1 text-xs text-base-content/70">
              <div v-if="step.event_id" class="flex flex-wrap gap-1"><dt>Event ID</dt><dd class="break-all font-mono">{{ step.event_id }}</dd></div>
              <div v-if="step.attempts != null" class="flex gap-1"><dt>Attempts</dt><dd>{{ step.attempts }}</dd></div>
              <div v-if="selected.credit" class="flex gap-1"><dt>Last updated</dt><dd>{{ dateLabel(selected.updated_at, true) }}</dd></div>
              <div v-else class="flex gap-1"><dt>Last synchronized</dt><dd>{{ dateLabel(step.synced_at, true) }}</dd></div>
            </dl>
            <button v-if="canEdit && step.can_retry" class="btn btn-primary btn-sm mt-3" :disabled="!!retrying" @click="retryStep(step)"><Icon name="lucide:refresh-cw" class="h-4 w-4" :class="{ 'animate-spin': retrying === `${step.kind}-${step.id}` }" /> Retry synchronization</button>
          </article>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>Close</button></form>
    </dialog>
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'CRM synchronization' })
const { canAccess, canEdit } = useCheckPermission('crm-sync')
const client = useSanctumClient()
const toast = useToast()
const route = useRoute()
const tabs = [
  { key: 'cutover-readiness', label: 'Cutover readiness', icon: 'lucide:clipboard-check' },
  { key: 'failures', label: 'Needs attention', icon: 'lucide:circle-alert', description: 'Unresolved synchronization failures. Deposits awaiting a match are listed under Bank transactions.' },
  { key: 'invoices', label: 'Invoices', icon: 'lucide:receipt-text', description: 'Invoice registration and wallet settlement events.' },
  { key: 'customers', label: 'Customers', icon: 'lucide:users', description: 'Compare supplier names and registration numbers across ZEPPS and CRM.' },
  { key: 'bank-transactions', label: 'Bank transactions', icon: 'lucide:landmark', description: 'Claims received from CRM. Customer availability and wallet credit are shown separately.' },
  { key: 'online-payments', label: 'Online payments', icon: 'lucide:credit-card', description: 'Paid online payments and their CRM synchronization status.' },
  { key: 'wallet-reconciliation', label: 'Wallet reconciliation', icon: 'lucide:scale', description: 'Compare shared bank claims and wallet reservations. A negative variance indicates possible double crediting.' },
  { key: 'wallet-reservations', label: 'Wallet reservations', icon: 'lucide:lock-keyhole', description: 'Track funds reserved in EGP for ZEPPS. Synced means all credits reached the company wallet.' },
  { key: 'suspenses', label: 'Suspenses', icon: 'lucide:wallet', description: 'Track CRM sync for each wallet credit and the receipts that used it.' },
]
const initialTab = route.query.tab === 'incoming-credits' ? 'bank-transactions' : route.query.tab
const resource = ref(tabs.some(tab => tab.key === initialTab) ? initialTab : 'failures')
const activeTab = computed(() => tabs.find(tab => tab.key === resource.value))
const search = ref('')
const appliedSearch = ref('')
const reservationId = ref(resource.value === 'suspenses' && /^[1-9]\d*$/.test(route.query.reservation_id) ? Number(route.query.reservation_id) : null)
const statusFilter = ref('')
const reconciliationStates = {
  overcredited: { label: 'Overcredited', color: 'badge-error' },
  review: { label: 'Needs review', color: 'badge-warning' },
  pending: { label: 'Pending sync', color: 'badge-info' },
  balanced: { label: 'Balanced', color: 'badge-success' },
}
const expandedDeposit = ref(null)
const statusFilters = computed(() => {
  if (resource.value === 'wallet-reconciliation') {
    const counts = pagination.value.reconciliation_counts
    return [{ key: '', label: 'All', count: counts?.all }, ...Object.entries(reconciliationStates).map(([key, state]) => ({
      key, label: state.label, count: counts ? counts[key] ?? 0 : null,
    }))]
  }
  if (resource.value === 'suspenses') {
    const counts = pagination.value.suspense_counts
    return [
      { key: '', label: 'All', count: counts?.all },
      { key: 'utilized', label: 'Utilized', count: counts?.utilized },
      { key: 'partially_utilized', label: 'Partially utilized', count: counts?.partially_utilized },
      { key: 'pending', label: 'Pending', count: counts?.pending },
    ]
  }
  if (resource.value === 'bank-transactions') {
    const counts = pagination.value.credit_counts
    return [
      { key: '', label: 'All', count: counts?.all },
      { key: 'credited', label: 'Credited', count: counts?.credited },
      { key: 'awaiting_match', label: 'Awaiting match', count: counts?.awaiting_match },
      { key: 'failed', label: 'Failed', count: counts?.failed },
    ]
  }
  if (resource.value === 'invoices') {
    const counts = pagination.value.invoice_counts
    return [
      { key: '', label: 'All', count: counts?.all },
      { key: 'synced', label: 'Synced', count: counts?.synced },
      { key: 'unsynced', label: 'Unsynced', count: counts?.unsynced },
      { key: 'cancelled', label: 'Cancelled', count: counts?.cancelled },
    ]
  }
  const counts = pagination.value.customer_counts
  return [
    { key: '', label: 'All', count: counts ? counts.synced + counts.unsynced : null },
    { key: 'synced', label: 'Synced', count: counts?.synced },
    { key: 'unsynced', label: 'Unsynced', count: counts?.unsynced },
  ]
})
const page = ref(1)
const pagination = ref({ total: 0, last_page: 1 })
const rows = ref([])
const loading = ref(false)
const error = ref('')
const dialog = ref(null)
const selected = ref(null)
function creditDate(value) {
  if (!value) return ''
  return dateLabel(value.length === 10 ? value + 'T00:00:00' : value)
}
const creditFields = computed(() => {
  const row = selected.value
  const credit = row.credit
  return [
    ['Amount', amountLabel(row)],
    ['Transaction date', creditDate(credit.transaction_date)],
    ['Receiving bank', credit.bank],
    ['Receiving account', credit.account_suffix && '•••• ' + credit.account_suffix],
    ['Wallet type', credit.wallet_type],
    ['Bank transaction ID', credit.bank_transaction_id],
    ['Credit reference', row.reference],
    ['Statement reference', credit.statement_reference],
    ['Received by ZEPPS', dateLabel(row.received_at ?? row.date, true)],
  ].filter(([, value]) => value != null && value !== '')
})
const reconciling = ref(null)
const checking = ref({})
const liveMatches = ref({})
const customerRows = computed(() => rows.value.map(row => {
  const match = liveMatches.value[row.id]
  if (!match || match.local !== row.reference) return row
  if (!row.can_check_crm || match.linked) return { ...row, comment: match.reason }
  const reason = {
    latest_invoice: 'Latest invoice ' + (match.latest_invoice_at || '').slice(0, 10),
    first_bidder: 'First bidder without a dated invoice',
    first_customer: 'First matching customer',
    exact_match: 'Matching customer',
  }[match.match_reason]
  return {
    ...row, live: match.eligible, crm_name: match.name, crm_regnumber: match.regnumber,
    needs_review: !match.eligible, reconcile_customer_id: match.eligible ? match.customer_id : null,
    comment: match.eligible ? reason + ' · Reconcile to use ' + match.regnumber + ' in ZEPPS.' : match.reason,
  }
}))
async function checkCustomer(row) {
  if (checking.value[row.id]) return
  checking.value[row.id] = true
  delete liveMatches.value[row.id]
  try {
    const { data } = await client('/api/v1/crm-sync/customers/' + row.id + '/check', { method: 'GET', retry: 0 })
    liveMatches.value[row.id] = { ...data, local: row.reference }
  } catch {
    liveMatches.value[row.id] = { local: row.reference, eligible: false, reason: 'Unable to confirm the CRM match. Check again or review the customer link.' }
  } finally {
    checking.value[row.id] = false
  }
}
async function reconcileCustomer(row) {
  if (!canEdit.value || reconciling.value || !row.reconcile_customer_id) return
  reconciling.value = row.id
  try {
    const response = await client(`/api/v1/crm-sync/customers/${row.id}/reconcile`, {
      method: 'POST',
      body: { local_number: row.reference, crm_number: row.crm_regnumber, crm_customer_id: row.reconcile_customer_id, ...(row.live ? { live: true } : {}) },
    })
    toast.success({ title: 'Registration reconciled', message: response.message, position: 'topRight', layout: 2 })
  } catch (exception) {
    toast.error({ title: 'Reconciliation failed', message: exception?.data?.message ?? 'Could not update the registration number.', position: 'topRight', layout: 2 })
  } finally {
    delete liveMatches.value[row.id]
    reconciling.value = null
    await load()
  }
}
const retrying = ref('')
const removalDialog = ref(null)
const removal = ref(null)
const removalError = ref('')
const removed = ref(false)
const missingReservations = ref({})
function missingLocallyRemovable(row) {
  return !row.synced && missingReservations.value[row.id] === row.sync_status
}
async function openRemoval(row) {
  removal.value = { ...row, localOnly: missingLocallyRemovable(row) }
  removed.value = false
  removalError.value = ''
  await nextTick()
  removalDialog.value.showModal()
}
async function removeReservation() {
  if (!canEdit.value || retrying.value || !removal.value || removed.value) return
  retrying.value = 'remove-' + removal.value.id
  removalError.value = ''
  try {
    const action = removal.value.localOnly ? 'remove-missing' : 'cancel'
    await client('/api/v1/crm-sync/wallet-reservations/' + removal.value.id + '/' + action, { method: 'POST' })
    removed.value = true
    if (rows.value.length === 1 && page.value > 1) page.value--
  } catch (error) {
    removalError.value = error?.data?.message || 'Removal not confirmed. Refresh before trying again.'
  } finally {
    retrying.value = ''
    await load(true)
  }
}
const monitor = ref(null)
const emptyFailures = computed(() => resource.value === 'failures' && !appliedSearch.value && !monitor.value?.failures)
const services = computed(() => [
  { key: 'scheduler', label: 'Scheduler' },
  { key: 'worker', label: 'Queue worker' },
].map(service => {
  const last = monitor.value[service.key]
  const recent = last && monitor.value.now - last < 180
  return { ...service, recent, status: !last ? 'No check-in recorded' : recent ? 'Checked in at ' + clock(last) : 'Delayed · ' + dateLabel(last * 1000, true) }
}))
function clock(seconds) { return new Date(seconds * 1000).toLocaleTimeString('en-ZW', { timeStyle: 'medium' }) }
function rowKey(row) { return ['failures', 'bank-transactions'].includes(resource.value) ? row.steps[0].kind + '-' + row.id : row.id }
let timer
let requestSequence = 0

function recordReconciled() {
  toast.success({ title: 'Reconciliation confirmed', message: 'Refreshing the CRM comparison.', position: 'topRight', layout: 2 })
  load(true)
}
async function load(quiet = false) {
  if (!canAccess.value) return
  const sequence = ++requestSequence
  if (resource.value === 'cutover-readiness') {
    loading.value = false
    return
  }
  loading.value = !quiet
  try {
    const response = await client(`/api/v1/crm-sync/${resource.value}`, { query: {
      search: appliedSearch.value, page: page.value, per_page: 25,
      reconciliation_status: resource.value === 'wallet-reconciliation' && statusFilter.value || undefined,
      invoice_status: resource.value === 'invoices' && statusFilter.value || undefined,
      reservation_id: reservationId.value || undefined,
      suspense_status: resource.value === 'suspenses' && statusFilter.value || undefined,
      credit_status: resource.value === 'bank-transactions' && statusFilter.value || undefined,
      customer_status: resource.value === 'customers' && statusFilter.value || undefined,
    } })
    if (sequence !== requestSequence) return
    error.value = ''
    monitor.value = response.data.monitor
    if (page.value > response.data.last_page) {
      page.value = response.data.last_page
      return load()
    }
    pagination.value = response.data
    rows.value = response.data.data ?? []
    if (dialog.value?.open && selected.value) {
      const current = rows.value.find(row => rowKey(row) === rowKey(selected.value))
      if (current) selected.value = current
      else dialog.value.close()
    }
  } catch (exception) {
    if (sequence !== requestSequence) return
    if (resource.value === 'wallet-reconciliation') {
      rows.value = []
      pagination.value = { total: 0, last_page: 1 }
    }
    error.value = exception?.data?.message ?? 'Unable to load synchronization records.'
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}

function switchTab(key, reservation = null, term = '') {
  if (key === resource.value && reservationId.value === reservation) return
  reservationId.value = reservation
  navigateTo({ path: route.path, query: { tab: key, reservation_id: reservation || undefined } }, { replace: true })
  expandedDeposit.value = null
  pagination.value = { total: 0, last_page: 1 }
  resource.value = key
  missingReservations.value = {}
  statusFilter.value = ''
  page.value = 1
  search.value = term
  appliedSearch.value = term
  load()
}
function filterStatus(status) {
  if (statusFilter.value === status) return
  statusFilter.value = status
  page.value = 1
  load()
}
function searchRecords() { appliedSearch.value = search.value.trim(); page.value = 1; load() }
function changePage(next) { page.value = next; load() }
function openDetails(row) { selected.value = row; dialog.value?.showModal() }
function retryable(row) { return row.steps.filter(step => step.can_retry) }
function retryRow(row) {
  const steps = retryable(row)
  if (steps.length === 1) retryStep(steps[0])
  else openDetails(row)
}
async function retryStep(step) {
  if (!canEdit.value || !step.can_retry || retrying.value) return
  retrying.value = `${step.kind}-${step.id}`
  try {
    const response = await client(`/api/v1/crm-sync/retry/${step.kind}/${step.id}`, { method: 'POST' })
    toast.success({ title: 'Retry requested', message: response.message, position: 'topRight', layout: 2 })
    await load()
  } catch (exception) {
    if (step.kind === 'wallet-reservation') await load(true)
    toast.error({ title: 'Retry failed', message: exception?.data?.message ?? 'Could not request a synchronization retry.', position: 'topRight', layout: 2 })
  } finally { retrying.value = '' }
}
function label(value) { return ({ EXCLUDED: 'Excluded from ZEPPS', REVIEW: 'Ownership review', PARTIAL: 'Partially synced', UNCONFIRMED: 'Unconfirmed', UTILIZED: 'Utilized', PARTIALLY_UTILIZED: 'Partially utilized', PAID: 'Paid', DUPLICATE: 'Duplicate delivery', RECEIVED: 'Received', AWAITING_MATCH: 'Awaiting match', SYNCED: 'Synced', FAILED: 'Failed', PENDING: 'Pending', UNTRACKED: 'Untracked', NOT_APPLICABLE: 'Not applicable' })[value] ?? String(value ?? '—').replaceAll('_', ' ') }
function tone(value) { return ({ PARTIAL: 'badge-info badge-soft', UNCONFIRMED: 'badge-warning badge-soft', CREDITED: 'badge-success badge-soft', AWAITING_MATCH: 'badge-warning badge-soft', SYNCED: 'badge-success badge-soft', FAILED: 'badge-error badge-soft', PENDING: 'badge-warning badge-soft', UNTRACKED: 'badge-info badge-soft' })[value] ?? 'badge-ghost' }
function dateLabel(value, includeTime = false) { return value ? new Date(value).toLocaleString('en-ZW', { dateStyle: 'medium', ...(includeTime ? { timeStyle: 'short' } : {}) }) : '—' }
const suspenseAmounts = { amount: 'Original amount', total_utilized: 'Total utilized', remaining: 'Balance remaining' }
function amountLabel(row, field = 'amount') { return row[field] == null ? '—' : `${row.currency ?? ''} ${Number(row[field]).toLocaleString('en-ZW', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` }
function refreshVisible() {
  if (!document.hidden && !loading.value && !retrying.value && !polling) {
    polling = true
    load(true).finally(() => { polling = false })
  }
}
let polling = false
onMounted(() => {
  load()
  timer = window.setInterval(refreshVisible, 30000)
  document.addEventListener('visibilitychange', refreshVisible)
})
onBeforeUnmount(() => {
  requestSequence++
  window.clearInterval(timer)
  document.removeEventListener('visibilitychange', refreshVisible)
})
</script>
