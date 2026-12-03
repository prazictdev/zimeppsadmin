<template>
  <div class="p-4 lg:p-6">
    <div class="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div>
        <div class="breadcrumbs text-sm"><ul><li><NuxtLink to="/">Home</NuxtLink></li><li>Framework settings</li></ul></div>
        <h1 class="text-2xl font-bold">Framework agreement control settings</h1>
        <p class="mt-1 max-w-3xl text-sm text-base-content/65">Effective-dated PRAZ controls for framework duration, call-offs, supplier admission and allocation methods. Approved versions are immutable and fully auditable.</p>
      </div>
      <button v-if="canEdit" class="btn btn-primary btn-sm" :disabled="store.loading" @click="openCreate">
        <Icon name="lucide:file-plus-2" /> Create new version
      </button>
    </div>

    <div v-if="!canAccess" role="alert" class="alert alert-error"><Icon name="lucide:shield-alert" /><span>You do not have permission to access framework settings.</span></div>

    <template v-else>
      <div role="alert" class="alert alert-info alert-soft mb-5">
        <Icon name="lucide:landmark" />
        <span>A framework's duration starts on the original award publication date. Expiry, suspension or cancellation blocks new call-offs, while already-concluded call-offs may complete delivery.</span>
      </div>

      <section class="mb-6 rounded-box border border-base-300 bg-base-100">
        <div class="flex flex-col gap-2 border-b border-base-300 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wide text-base-content/55">Effective control baseline</p>
            <h2 class="text-lg font-semibold">{{ store.active ? `Version ${store.active.version}` : 'No approved version is currently effective' }}</h2>
          </div>
          <span v-if="store.active" class="badge badge-success badge-outline">Approved</span>
        </div>

        <div v-if="store.active" class="grid gap-0 md:grid-cols-3">
          <div class="border-b border-base-300 p-4 md:border-b-0 md:border-r">
            <p class="text-sm text-base-content/60">Validity</p>
            <p class="mt-1 font-medium">{{ formatDate(store.active.effective_from) }} – {{ store.active.effective_to ? formatDate(store.active.effective_to) : 'Open ended' }}</p>
            <p class="mt-3 text-sm text-base-content/60">Authority</p>
            <p class="mt-1 text-sm font-medium">{{ store.active.authority_reference }}</p>
          </div>
          <div class="border-b border-base-300 p-4 md:border-b-0 md:border-r">
            <p class="text-sm text-base-content/60">Maximum duration</p>
            <dl class="mt-2 space-y-2 text-sm">
              <div class="flex justify-between gap-3"><dt>Single-supplier</dt><dd class="font-semibold">{{ store.active.single_supplier_max_years }} years</dd></div>
              <div class="flex justify-between gap-3"><dt>Multi-supplier</dt><dd class="font-semibold">{{ store.active.multi_supplier_max_years }} years</dd></div>
              <div class="flex justify-between gap-3"><dt>Starts from</dt><dd class="text-right font-semibold">Award publication</dd></div>
            </dl>
          </div>
          <div class="p-4">
            <p class="text-sm text-base-content/60">Operational posture</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <span :class="store.active.operational_calloffs_enabled ? 'badge-success' : 'badge-warning'" class="badge badge-outline">Call-offs {{ store.active.operational_calloffs_enabled ? 'enabled' : 'held' }}</span>
              <span class="badge badge-outline">SPOC required</span>
              <span class="badge badge-outline">Price assessment required</span>
              <span v-if="store.active.inflight_calloffs_continue" class="badge badge-outline">In-flight deliveries continue</span>
            </div>
          </div>
        </div>
        <div v-else class="p-6 text-sm text-base-content/60">Create and approve a settings version before framework rules can be resolved centrally.</div>
      </section>

      <section class="rounded-box border border-base-300 bg-base-100">
        <div class="border-b border-base-300 p-4">
          <h2 class="font-semibold">Version register</h2>
          <p class="text-sm text-base-content/60">Drafts remain editable until submitted. Approval must be performed by a different user.</p>
        </div>
        <div class="overflow-x-auto">
          <table class="table table-sm">
            <thead><tr><th>Version</th><th>Status</th><th>Effective period</th><th>Authority</th><th>Change reason</th><th>Maker / approver</th><th class="text-right">Actions</th></tr></thead>
            <tbody>
              <tr v-for="row in store.items" :key="row.uuid">
                <td class="font-semibold">v{{ row.version }}</td>
                <td><span class="badge badge-sm badge-outline" :class="statusClass(row.status)">{{ statusLabel(row.status) }}</span></td>
                <td class="whitespace-nowrap">{{ formatDate(row.effective_from) }}<br><span class="text-xs text-base-content/55">to {{ row.effective_to ? formatDate(row.effective_to) : 'open ended' }}</span></td>
                <td class="max-w-52 text-sm">{{ row.authority_reference }}</td>
                <td class="max-w-64 text-sm">{{ row.change_reason }}</td>
                <td class="text-xs"><span>{{ actorName(row.creator) }}</span><br><span v-if="row.approver" class="text-base-content/55">Approved: {{ actorName(row.approver) }}</span></td>
                <td>
                  <div class="flex justify-end gap-2 whitespace-nowrap">
                    <button v-if="row.status === 'DRAFT' && canEdit" class="btn btn-ghost btn-xs" @click="openEdit(row)"><Icon name="lucide:pencil" /> Edit</button>
                    <button v-if="row.status === 'DRAFT' && canEdit" class="btn btn-outline btn-xs" :disabled="store.loading" @click="store.submit(row.uuid)">Submit</button>
                    <button v-if="row.status === 'PENDING_APPROVAL' && canApprove" class="btn btn-success btn-xs" :disabled="store.loading" @click="store.approve(row.uuid)">Approve</button>
                    <button v-if="row.status === 'PENDING_APPROVAL' && canApprove" class="btn btn-error btn-outline btn-xs" :disabled="store.loading" @click="openReject(row)">Return</button>
                  </div>
                </td>
              </tr>
              <tr v-if="store.items.length === 0"><td colspan="7" class="py-8 text-center text-base-content/55">No settings versions have been recorded.</td></tr>
            </tbody>
          </table>
        </div>
        <div v-if="store.pagination.lastPage > 1" class="flex justify-end gap-2 border-t border-base-300 p-3">
          <button class="btn btn-sm" :disabled="store.pagination.currentPage <= 1 || store.loading" @click="store.fetchAll(store.pagination.currentPage - 1)">Previous</button>
          <span class="btn btn-sm btn-ghost no-animation">Page {{ store.pagination.currentPage }} of {{ store.pagination.lastPage }}</span>
          <button class="btn btn-sm" :disabled="store.pagination.currentPage >= store.pagination.lastPage || store.loading" @click="store.fetchAll(store.pagination.currentPage + 1)">Next</button>
        </div>
      </section>
    </template>

    <dialog ref="formDialog" class="modal">
      <div class="modal-box max-w-4xl">
        <div class="flex items-start justify-between gap-4">
          <div><h2 class="text-xl font-bold">{{ editingUuid ? 'Edit draft settings' : 'Create settings version' }}</h2><p class="mt-1 text-sm text-base-content/60">Record the authority and effective period for every policy change.</p></div>
          <button class="btn btn-circle btn-ghost btn-sm" aria-label="Close" @click="closeForm"><Icon name="lucide:x" /></button>
        </div>

        <form class="mt-5 space-y-6" @submit.prevent="saveDraft">
          <fieldset class="fieldset rounded-box border border-base-300 p-4">
            <legend class="fieldset-legend px-2">Legal authority and effective dates</legend>
            <div class="grid gap-4 md:grid-cols-2">
              <label class="fieldset md:col-span-2"><span class="fieldset-label">PRAZ / statutory authority reference</span><input v-model.trim="form.authority_reference" required class="input w-full" placeholder="Decision, circular or regulation reference" /></label>
              <label class="fieldset"><span class="fieldset-label">Effective from</span><input v-model="form.effective_from" required type="date" class="input w-full" /></label>
              <label class="fieldset"><span class="fieldset-label">Effective to (optional)</span><input v-model="form.effective_to" type="date" class="input w-full" :min="form.effective_from" /></label>
              <label class="fieldset md:col-span-2"><span class="fieldset-label">Change reason</span><textarea v-model.trim="form.change_reason" required class="textarea w-full" rows="2" placeholder="Why this version is required"></textarea></label>
              <label class="fieldset md:col-span-2"><span class="fieldset-label">Internal notes (optional)</span><textarea v-model.trim="form.notes" class="textarea w-full" rows="2"></textarea></label>
            </div>
          </fieldset>

          <fieldset class="fieldset rounded-box border border-base-300 p-4">
            <legend class="fieldset-legend px-2">Duration and call-off rules</legend>
            <div class="grid gap-4 md:grid-cols-3">
              <label class="fieldset"><span class="fieldset-label">Single-supplier maximum years</span><input v-model.number="form.single_supplier_max_years" required type="number" min="1" max="20" class="input w-full" /></label>
              <label class="fieldset"><span class="fieldset-label">Multi-supplier maximum years</span><input v-model.number="form.multi_supplier_max_years" required type="number" min="1" max="20" class="input w-full" /></label>
              <label class="fieldset"><span class="fieldset-label">Duration commences</span><select v-model="form.duration_commencement" disabled class="select w-full"><option value="ORIGINAL_AWARD_PUBLICATION">Original award publication</option></select></label>
            </div>
            <div class="mt-4 grid gap-3 md:grid-cols-2">
              <ToggleRow v-model="form.all_frameworks_spoc_required" label="SPOC required for every framework" />
              <ToggleRow v-model="form.direct_calloff_price_assessment_required" label="Direct call-off price assessment required" />
              <ToggleRow v-model="form.supplier_admission_amendment_required" label="Supplier admission requires amendment" />
              <ToggleRow v-model="form.inflight_calloffs_continue" label="Concluded call-offs continue to delivery" />
            </div>
          </fieldset>

          <fieldset class="fieldset rounded-box border border-base-300 p-4">
            <legend class="fieldset-legend px-2">Operational rollout controls</legend>
            <p class="mb-3 text-sm text-base-content/60">Keep deferred mechanisms disabled until PRAZ has approved their operating procedure.</p>
            <div class="grid gap-3 md:grid-cols-2">
              <ToggleRow v-model="form.operational_calloffs_enabled" label="Enable operational call-offs" />
              <ToggleRow v-model="form.automatic_rotation_enabled" label="Enable automatic rotation" />
              <ToggleRow v-model="form.percentage_allocation_enabled" label="Enable percentage allocation" />
              <ToggleRow v-model="form.ranked_cascade_enabled" label="Enable ranked cascade" />
              <ToggleRow v-model="form.exceptional_extension_enabled" label="Enable exceptional extensions" />
              <ToggleRow v-model="form.discretionary_price_changes_enabled" label="Enable discretionary price changes" />
            </div>
          </fieldset>

          <div class="modal-action"><button type="button" class="btn" @click="closeForm">Cancel</button><button class="btn btn-primary" :disabled="store.loading || !formValid">Save draft</button></div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>

    <dialog ref="rejectDialog" class="modal">
      <div class="modal-box">
        <h2 class="text-xl font-bold">Return settings to maker</h2>
        <p class="mt-1 text-sm text-base-content/60">Give a clear reason so the draft can be corrected and resubmitted.</p>
        <label class="fieldset mt-4"><span class="fieldset-label">Rejection reason</span><textarea v-model.trim="rejectionReason" class="textarea w-full" rows="4" placeholder="Required"></textarea></label>
        <div class="modal-action"><button class="btn" @click="rejectDialog?.close()">Cancel</button><button class="btn btn-error" :disabled="store.loading || rejectionReason.length < 3" @click="rejectVersion">Return to maker</button></div>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>

    <Loader :loading="store.loading" />
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' })
useHead({ title: 'Framework Agreement Settings' })

const store = useFrameworkSettingsStore()
const { canAccess, canEdit, can, guardPage } = useCheckPermission('frameworksettings')
const canApprove = computed(() => can('can.approve.frameworksettings'))
const formDialog = ref(null)
const rejectDialog = ref(null)
const editingUuid = ref(null)
const rejectingUuid = ref(null)
const rejectionReason = ref('')

const blankForm = () => ({
  operational_calloffs_enabled: false,
  all_frameworks_spoc_required: true,
  direct_calloff_price_assessment_required: true,
  supplier_admission_amendment_required: true,
  automatic_rotation_enabled: false,
  percentage_allocation_enabled: false,
  ranked_cascade_enabled: false,
  exceptional_extension_enabled: false,
  discretionary_price_changes_enabled: false,
  single_supplier_max_years: 1,
  multi_supplier_max_years: 3,
  duration_commencement: 'ORIGINAL_AWARD_PUBLICATION',
  inflight_calloffs_continue: true,
  authority_reference: '',
  change_reason: '',
  notes: '',
  effective_from: new Date().toISOString().slice(0, 10),
  effective_to: '',
})
const form = ref(blankForm())
const formValid = computed(() => form.value.authority_reference && form.value.change_reason && form.value.effective_from && form.value.single_supplier_max_years >= 1 && form.value.multi_supplier_max_years >= 1 && (!form.value.effective_to || form.value.effective_to >= form.value.effective_from))

const booleanFields = ['operational_calloffs_enabled', 'all_frameworks_spoc_required', 'direct_calloff_price_assessment_required', 'supplier_admission_amendment_required', 'automatic_rotation_enabled', 'percentage_allocation_enabled', 'ranked_cascade_enabled', 'exceptional_extension_enabled', 'discretionary_price_changes_enabled', 'inflight_calloffs_continue']
const payload = () => ({ ...form.value, effective_to: form.value.effective_to || null, notes: form.value.notes || null })
const openCreate = () => { editingUuid.value = null; form.value = blankForm(); formDialog.value?.showModal() }
const openEdit = row => {
  editingUuid.value = row.uuid
  form.value = { ...blankForm(), ...JSON.parse(JSON.stringify(row)), effective_from: row.effective_from?.slice(0, 10), effective_to: row.effective_to?.slice(0, 10) || '' }
  booleanFields.forEach(field => { form.value[field] = Boolean(row[field]) })
  formDialog.value?.showModal()
}
const closeForm = () => formDialog.value?.close()
const saveDraft = async () => {
  if (!formValid.value) return
  const saved = editingUuid.value ? await store.update(editingUuid.value, payload()) : await store.create(payload())
  if (saved) closeForm()
}
const openReject = row => { rejectingUuid.value = row.uuid; rejectionReason.value = ''; rejectDialog.value?.showModal() }
const rejectVersion = async () => { if (await store.reject(rejectingUuid.value, rejectionReason.value)) rejectDialog.value?.close() }
const formatDate = value => value ? new Intl.DateTimeFormat('en-ZW', { dateStyle: 'medium' }).format(new Date(`${value.slice(0, 10)}T00:00:00`)) : '—'
const actorName = actor => actor?.name || actor?.email || 'System'
const statusLabel = value => value?.replaceAll('_', ' ').toLowerCase().replace(/^./, letter => letter.toUpperCase())
const statusClass = value => ({ DRAFT: 'badge-neutral', PENDING_APPROVAL: 'badge-warning', APPROVED: 'badge-success', SUPERSEDED: 'badge-ghost' }[value] || '')

onMounted(async () => {
  if (await guardPage()) await store.fetchAll()
})
</script>
