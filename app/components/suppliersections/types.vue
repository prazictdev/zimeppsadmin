<template>
  <div>
    <button v-if="canAccess" class="btn btn-outline btn-sm" @click="openModal">
      <Icon name="lucide:list-tree" />
      <span>Manage types</span>
    </button>

    <dialog :id="modalId" class="modal">
      <div class="modal-box w-11/12 max-w-3xl">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h3 class="text-lg font-bold">{{ item.name }} supplier types</h3>
            <p class="mt-1 text-sm text-base-content/60">
              Define the supplier classifications available under this section.
            </p>
          </div>
          <button type="button" class="btn btn-ghost btn-circle btn-sm" @click="closeModal">
            <Icon name="lucide:x" />
          </button>
        </div>

        <form v-if="canAdd || editingType" class="mt-5 rounded-box bg-base-200 p-4" @submit.prevent="saveType">
          <label class="fieldset">
            <span class="fieldset-legend">{{ editingType ? 'Edit supplier type' : 'Add supplier type' }}</span>
            <div class="flex flex-col gap-2 sm:flex-row">
              <input
                v-model="form.name"
                type="text"
                :class="['input input-bordered flex-1', errors.name ? 'input-error' : '']"
                placeholder="e.g. Local Manufacturer"
              />
              <button type="submit" class="btn btn-primary" :disabled="submitting">
                <span v-if="submitting" class="loading loading-spinner loading-xs"></span>
                {{ editingType ? 'Save changes' : 'Add type' }}
              </button>
              <button v-if="editingType" type="button" class="btn btn-ghost" @click="cancelEdit">
                Cancel
              </button>
            </div>
            <span v-if="errors.name" class="text-xs text-error">{{ errors.name }}</span>
          </label>
        </form>

        <div class="mt-5 overflow-x-auto rounded-box border border-base-200">
          <table class="table">
            <thead>
              <tr class="bg-base-200">
                <th>Supplier type</th>
                <th class="w-36 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="type in types" :key="type.id">
                <td class="font-medium">{{ type.name }}</td>
                <td>
                  <div class="flex justify-end gap-1">
                    <button
                      v-if="canUpdate"
                      type="button"
                      class="btn btn-ghost btn-square btn-sm text-info"
                      title="Edit supplier type"
                      @click="startEdit(type)"
                    >
                      <Icon name="lucide:pencil" />
                    </button>
                    <button
                      v-if="canDelete"
                      type="button"
                      class="btn btn-ghost btn-square btn-sm text-error"
                      title="Delete supplier type"
                      @click="pendingDelete = type"
                    >
                      <Icon name="lucide:trash-2" />
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="!loading && !types.length">
                <td colspan="2" class="py-8 text-center text-sm text-base-content/60">
                  No supplier types have been added to {{ item.name }} yet.
                </td>
              </tr>
              <tr v-if="loading">
                <td colspan="2" class="py-8 text-center">
                  <span class="loading loading-spinner loading-sm"></span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="pendingDelete" role="alert" class="alert alert-error alert-soft mt-4">
          <Icon name="lucide:triangle-alert" />
          <span>Delete <strong>{{ pendingDelete.name }}</strong> from {{ item.name }}?</span>
          <div class="flex gap-2">
            <button type="button" class="btn btn-ghost btn-sm" @click="pendingDelete = null">Cancel</button>
            <button type="button" class="btn btn-error btn-sm" :disabled="deleting" @click="deleteType">
              Delete
            </button>
          </div>
        </div>

        <div class="modal-action">
          <button type="button" class="btn" @click="closeModal">Close</button>
        </div>
      </div>
      <form method="dialog" class="modal-backdrop">
        <button>close</button>
      </form>
    </dialog>
  </div>
</template>

<script setup>
const props = defineProps({ item: { type: Object, required: true } });
const store = useSupplierSectionStore();
const { canAccess, canAdd, canUpdate, canDelete, guardAction } = useCheckPermission('suppliersection');

const modalId = `supplier_types_modal_${props.item.id}`;
const loading = ref(false);
const submitting = ref(false);
const deleting = ref(false);
const editingType = ref(null);
const pendingDelete = ref(null);
const form = reactive({ name: '' });
const errors = reactive({ name: '' });

const types = computed(() => store.typesBySection[props.item.id] ?? props.item.supplier_types ?? []);

const openModal = async () => {
  document.getElementById(modalId)?.showModal();
  loading.value = true;
  await store.fetchTypes(props.item.id);
  loading.value = false;
};

const closeModal = () => {
  cancelEdit();
  pendingDelete.value = null;
  document.getElementById(modalId)?.close();
};

const resetForm = () => {
  form.name = '';
  errors.name = '';
};

const startEdit = (type) => {
  editingType.value = type;
  form.name = type.name;
  errors.name = '';
};

const cancelEdit = () => {
  editingType.value = null;
  resetForm();
};

const saveType = async () => {
  const permission = editingType.value ? 'can.update.suppliersection' : 'can.add.suppliersection';
  if (!guardAction(permission)) return;

  errors.name = '';
  try {
    submitting.value = true;
    const payload = await SupplierTypeSchema.validate(form, { abortEarly: false });
    const saved = editingType.value
      ? await store.updateType(props.item.id, editingType.value.id, payload)
      : await store.createType(props.item.id, payload);
    if (saved) cancelEdit();
  } catch (err) {
    if (err?.inner?.length) {
      err.inner.forEach((error) => {
        if (error.path === 'name') errors.name = error.message;
      });
    } else if (err?.path === 'name') {
      errors.name = err.message;
    }
  } finally {
    submitting.value = false;
  }
};

const deleteType = async () => {
  if (!pendingDelete.value || !guardAction('can.delete.suppliersection')) return;
  deleting.value = true;
  const removed = await store.removeType(props.item.id, pendingDelete.value.id);
  deleting.value = false;
  if (removed) pendingDelete.value = null;
};
</script>
