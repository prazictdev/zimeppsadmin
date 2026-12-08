<template>
  <div>
    <button class="btn btn-info btn-sm" @click="openModal()">
      <Icon name="lucide:edit" />
      <span class="hidden md:block">Edit</span>
    </button>
    <dialog :id="`edit_companyindustry_modal_${industry.id}`" class="modal">
      <div class="modal-box">
        <div class="flex justify-between">
          <h3 class="text-lg font-bold">Edit Company Industry</h3>
          <button
            class="btn btn-ghost btn-circle"
            :onclick="`document.getElementById('edit_companyindustry_modal_${industry.id}').close()`"
          >
            <Icon name="lucide:x" />
          </button>
        </div>
        <form method="dialog" @submit.prevent="handleSubmit">
          <div class="mt-3">
            <label class="fieldset">
              <span class="fieldset-legend">Name</span>
              <input
                type="text"
                v-model="form.name"
                placeholder="e.g. Mining"
                :class="['input input-bordered w-full', errors.name ? 'input-error' : '']"
              />
              <label v-if="errors.name" class="label">
                <span class="label-text-alt text-red-600">{{ errors.name }}</span>
              </label>
            </label>
            <label class="fieldset mt-3">
              <span class="fieldset-legend">Applies to</span>
              <select
                v-model="form.applies_to"
                :class="['select w-full', errors.applies_to ? 'select-error' : '']"
              >
                <option value="SUPPLIER">Suppliers only</option>
                <option value="PROCUREMENT_ENTITY">Procurement entities only</option>
                <option value="BOTH">Suppliers and procurement entities</option>
              </select>
              <span class="text-xs text-base-content/60">Controls where this industry is available for selection.</span>
              <span v-if="errors.applies_to" class="text-xs text-error">{{ errors.applies_to }}</span>
            </label>
          </div>
          <div class="modal-action">
            <button
              class="btn"
              type="button"
              :onclick="`document.getElementById('edit_companyindustry_modal_${industry.id}').close()`"
            >
              Close
            </button>
            <button class="btn btn-primary" type="submit" :disabled="submitting">
              <span v-if="submitting">Saving...</span>
              <span v-else>Save</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  </div>
</template>
<script setup>
const store = useCompanyIndustryStore();
const props = defineProps({
  industry: { type: Object, required: true },
});
const form = ref({ name: '', applies_to: 'BOTH' });
const errors = reactive({ name: '', applies_to: '' });
const submitting = ref(false);

const openModal = async () => {
  const data = await store.findOne(props.industry.id);
  if (data) {
    form.value = {
      name: data.name ?? '',
      applies_to: data.applies_to ?? 'BOTH',
    };
  }
  document.getElementById(`edit_companyindustry_modal_${props.industry.id}`).showModal();
};

const handleSubmit = async () => {
  Object.keys(errors).forEach((key) => (errors[key] = ''));
  try {
    submitting.value = true;
    const validData = await CompanyIndustrySchema.validate(form.value, { abortEarly: false });
    await store.update(props.industry.id, validData);
    document.getElementById(`edit_companyindustry_modal_${props.industry.id}`).close();
  } catch (err) {
    if (err?.inner?.length) {
      err.inner.forEach((e) => {
        if (e.path && Object.prototype.hasOwnProperty.call(errors, e.path)) {
          errors[e.path] = e.message;
        }
      });
    } else if (err?.path && Object.prototype.hasOwnProperty.call(errors, err.path)) {
      errors[err.path] = err.message;
    }
  } finally {
    submitting.value = false;
  }
};
</script>
