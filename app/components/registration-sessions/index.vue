<template>
  <section class="mt-3 overflow-hidden rounded-xl border border-base-200 bg-base-100">
    <header class="flex flex-col gap-4 border-b border-base-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-start gap-3">
        <div class="grid size-10 place-items-center rounded-lg bg-success/10 text-success"><Icon name="lucide:calendar-range" class="size-5" /></div>
        <div><h1 class="text-lg font-bold">Supplier Registration Sessions</h1><p class="mt-0.5 text-sm text-base-content/55">Control which registration years suppliers can apply for and when.</p></div>
      </div>
      <button v-if="canAdd" type="button" class="btn btn-success btn-sm" @click="openForm()"><Icon name="lucide:plus" class="size-4" />New registration session</button>
    </header>

    <div class="overflow-x-auto">
      <table class="table">
        <thead><tr><th>Registration year</th><th>Window</th><th>Status</th><th>Supplier registrations</th><th class="text-right">Actions</th></tr></thead>
        <tbody>
          <tr v-for="session in store.items" :key="session.id">
            <td><span class="text-xl font-bold">{{ session.year }}</span><p class="text-xs text-base-content/45">Certificates from 1 Jan {{ session.year }}</p></td>
            <td><p class="font-medium">{{ formatDate(session.opens_at) }} → {{ formatDate(session.closes_at) }}</p></td>
            <td><span class="badge badge-sm" :class="statusClass(session.window_status)">{{ statusLabel(session.window_status) }}</span></td>
            <td>{{ session.registrations_count ?? 0 }}</td>
            <td><div class="flex justify-end gap-1"><button v-if="canEdit" class="btn btn-ghost btn-sm" @click="openForm(session)"><Icon name="lucide:pencil" /></button><button v-if="canDelete" class="btn btn-ghost btn-sm text-error" @click="remove(session)"><Icon name="lucide:trash-2" /></button></div></td>
          </tr>
          <tr v-if="!store.items.length"><td colspan="5" class="py-12 text-center text-base-content/50">No registration sessions configured.</td></tr>
        </tbody>
      </table>
    </div>

    <dialog ref="dialog" class="modal">
      <div class="modal-box max-w-xl">
        <div class="flex items-start justify-between gap-4"><div><h2 class="text-xl font-bold">{{ editingId ? 'Edit' : 'New' }} registration session</h2><p class="mt-1 text-sm text-base-content/55">A future year may open before that year begins.</p></div><button class="btn btn-circle btn-ghost btn-sm" @click="dialog.close()"><Icon name="lucide:x" /></button></div>
        <form class="mt-5 grid gap-4 sm:grid-cols-2" @submit.prevent="save">
          <label class="fieldset sm:col-span-2"><span class="fieldset-legend">Registration year</span><input v-model.number="form.year" type="number" class="input w-full" :min="currentYear" :max="currentYear + 20" /><span v-if="errors.year" class="text-xs text-error">{{ errors.year }}</span></label>
          <label class="fieldset"><span class="fieldset-legend">Opening date</span><input v-model="form.opens_at" type="date" class="input w-full" /><span v-if="errors.opens_at" class="text-xs text-error">{{ errors.opens_at }}</span></label>
          <label class="fieldset"><span class="fieldset-legend">Closing date</span><input v-model="form.closes_at" type="date" class="input w-full" /><span v-if="errors.closes_at" class="text-xs text-error">{{ errors.closes_at }}</span></label>
          <label class="fieldset sm:col-span-2"><span class="fieldset-legend">Administrative status</span><select v-model="form.status" class="select w-full"><option value="ACTIVE">Enabled</option><option value="INACTIVE">Disabled</option></select></label>
          <div v-if="serverError" role="alert" class="alert alert-error alert-soft sm:col-span-2">{{ serverError }}</div>
          <div class="modal-action sm:col-span-2"><button type="button" class="btn" @click="dialog.close()">Cancel</button><button type="submit" class="btn btn-success" :disabled="saving"><span v-if="saving" class="loading loading-spinner loading-xs" />Save session</button></div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop"><button>close</button></form>
    </dialog>
  </section>
</template>

<script setup>
defineProps({ canAdd: Boolean, canEdit: Boolean, canDelete: Boolean });
const store = useRegistrationSessionStore();
const toast = useToast();
const dialog = ref(null);
const editingId = ref(null);
const saving = ref(false);
const serverError = ref('');
const errors = reactive({ year: '', opens_at: '', closes_at: '' });
const currentYear = new Date().getFullYear();
const blank = () => ({ year: currentYear, opens_at: new Date().toISOString().slice(0, 10), closes_at: `${currentYear}-12-31`, status: 'ACTIVE' });
const form = ref(blank());
const dateValue = value => value?.slice?.(0, 10) ?? '';
const openForm = (session = null) => {
  editingId.value = session?.id ?? null;
  form.value = session ? { year: session.year, opens_at: dateValue(session.opens_at), closes_at: dateValue(session.closes_at), status: session.status } : blank();
  Object.keys(errors).forEach(key => { errors[key] = ''; });
  serverError.value = '';
  dialog.value?.showModal();
};
const save = async () => {
  saving.value = true;
  serverError.value = '';
  Object.keys(errors).forEach(key => { errors[key] = ''; });
  try {
    const payload = await RegistrationSessionSchema.validate(form.value, { abortEarly: false });
    if (editingId.value) await store.api.update(editingId.value, payload); else await store.api.create(payload);
    dialog.value?.close();
    await store.fetchAll();
    toast.success({ title: 'Session saved', message: 'The registration window is ready.', position: 'topRight', layout: 2 });
  } catch (error) {
    if (error?.inner?.length) error.inner.forEach(item => { if (item.path) errors[item.path] = item.message; });
    else serverError.value = error?.data?.message ?? error?.message ?? 'The session could not be saved.';
  } finally { saving.value = false; }
};
const remove = async (session) => {
  if (!confirm(`Delete the ${session.year} registration session?`)) return;
  try { await store.api.remove(session.id); await store.fetchAll(); }
  catch (error) { toast.error({ title: 'Session not deleted', message: error?.data?.message ?? error?.message, position: 'topRight', layout: 2 }); }
};
const formatDate = value => new Date(value).toLocaleDateString('en-ZW', { day: '2-digit', month: 'short', year: 'numeric' });
const statusLabel = status => ({ OPEN: 'Open now', SCHEDULED: 'Scheduled', CLOSED: 'Closed', INACTIVE: 'Disabled' })[status] ?? status;
const statusClass = status => ({ OPEN: 'badge-success badge-soft', SCHEDULED: 'badge-info badge-soft', CLOSED: 'badge-ghost', INACTIVE: 'badge-warning badge-soft' })[status] ?? 'badge-ghost';
</script>
