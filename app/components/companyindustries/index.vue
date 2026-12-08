<template>
  <div>
    <div class="card border border-base-200 mt-3">
      <div class="card-body">
        <div class="border-b border-base-200 pb-2">
          <div class="flex justify-between items-center">
            <div class="text-lg font-bold">Company Industries</div>
            <div class="flex items-center gap-2">
              <CompanyindustriesAdd />
            </div>
          </div>
        </div>
        <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <input
            v-model="search"
            type="text"
            class="input input-sm w-full"
            placeholder="Search industry"
            @input="handleSearch"
          />
          <select v-model="applicability" class="select select-sm w-full" @change="handleApplicabilityChange">
            <option value="">All organisation types</option>
            <option value="SUPPLIER">Suppliers only</option>
            <option value="PROCUREMENT_ENTITY">Procurement entities only</option>
            <option value="BOTH">Both</option>
          </select>
        </div>
        <div class="overflow-x-auto">
        <table class="table w-full">
          <thead>
            <tr class="bg-base-200 rounded-md">
              <th>#</th>
              <th>Name</th>
              <th>Available to</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(item, index) in industries?.data || []"
              :key="item.id ?? index"
            >
              <td>{{ ((industries.current_page - 1) * industries.per_page) + index + 1 }}</td>
              <td>{{ item.name }}</td>
              <td>
                <span :class="['badge badge-soft', applicabilityBadgeClass(item.applies_to)]">
                  {{ applicabilityLabel(item.applies_to) }}
                </span>
              </td>
              <td class="flex justify-end gap-2">
                <CompanyindustriesEdit :industry="item" />
                <CompanyindustriesDelete :industry="item" />
              </td>
            </tr>
            <tr v-if="!industries || !(industries.data?.length)">
              <td colspan="4" class="text-center text-sm text-base-content/60">
                No industries found.
              </td>
            </tr>
          </tbody>
        </table>
        </div>

        <div
          v-if="industries"
          class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mt-4"
        >
          <div class="text-sm text-base-content/60">
            <span v-if="industries.total">
              Showing {{ industries.from ?? 0 }}-{{ industries.to ?? 0 }} of
              {{ industries.total }}
            </span>
          </div>
          <div class="flex items-center justify-end gap-2">
            <button
              class="btn btn-sm"
              :class="{ 'btn-disabled': !canGoPrev || loading }"
              :disabled="!canGoPrev || loading"
              @click="changePage(industries.current_page - 1)"
            >
              Previous
            </button>
            <span class="text-sm text-base-content/80">
              Page {{ industries.current_page ?? 1 }} of
              {{ industries.last_page ?? 1 }}
            </span>
            <button
              class="btn btn-sm"
              :class="{ 'btn-disabled': !canGoNext || loading }"
              :disabled="!canGoNext || loading"
              @click="changePage(industries.current_page + 1)"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup>
const props = defineProps({
  industries: { type: Object, required: true },
  loading: { type: Boolean, default: false },
  onPageChange: { type: Function, required: false },
});
const emit = defineEmits(['search-change', 'applicability-change']);
const search = ref('');
const applicability = ref('');

const applicabilityLabels = {
  SUPPLIER: 'Suppliers',
  PROCUREMENT_ENTITY: 'Procurement entities',
  BOTH: 'Both',
};

const applicabilityLabel = (value) => applicabilityLabels[value] ?? 'Both';
const applicabilityBadgeClass = (value) => ({
  SUPPLIER: 'badge-success',
  PROCUREMENT_ENTITY: 'badge-info',
  BOTH: 'badge-neutral',
}[value] ?? 'badge-neutral');

const canGoPrev = computed(() => (props.industries?.current_page ?? 1) > 1);
const canGoNext = computed(
  () => (props.industries?.current_page ?? 1) < (props.industries?.last_page ?? 1),
);

const changePage = (page) => {
  if (props.onPageChange) props.onPageChange(page);
};

const handleSearch = () => {
  setTimeout(() => {
    emit('search-change', search.value);
  }, 500);
};

const handleApplicabilityChange = () => {
  emit('applicability-change', applicability.value);
};
</script>
