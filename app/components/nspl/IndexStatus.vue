<template>
  <div class="flex flex-wrap items-center gap-2 text-xs">
    <template v-if="unavailable">
      <span class="badge badge-sm badge-warning">Unavailable</span>
      <button type="button" class="btn btn-ghost btn-xs" @click="$emit('refresh')">Retry</button>
    </template>
    <span v-else-if="!row" class="loading loading-spinner loading-xs" aria-label="Checking AI index" />
    <template v-else>
      <div>
        <span :class="['badge badge-sm', badge[row.index_status]]">{{ labels[row.index_status] }}</span>
        <div v-if="row.indexed_product_count != null" class="mt-1 whitespace-nowrap">
          {{ row.indexed_product_count }} / {{ row.expected_product_count }} products
        </div>
        <div v-if="row.indexed_at" class="text-base-content/70">{{ new Date(row.indexed_at).toLocaleString() }}</div>
      </div>
      <button v-if="canEdit && row.index_status !== 'PROCESSING'" type="button"
        class="btn btn-ghost btn-xs" :disabled="submitting" @click="$emit('reindex')">
        {{ row.index_status === 'NOT_INDEXED' ? 'Index' : 'Re-index' }}
      </button>
    </template>
  </div>
</template>

<script setup>
defineProps({
  row: Object,
  unavailable: Boolean,
  submitting: Boolean,
  canEdit: Boolean,
});
defineEmits(['refresh', 'reindex']);
const labels = { NOT_INDEXED: 'Not indexed', PROCESSING: 'Indexing', INDEXED: 'Indexed', FAILED: 'Failed' };
const badge = { NOT_INDEXED: 'badge-ghost', PROCESSING: 'badge-info', INDEXED: 'badge-success', FAILED: 'badge-error' };
</script>
