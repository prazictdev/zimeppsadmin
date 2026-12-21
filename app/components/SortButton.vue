<template>
  <button type="button" :class="['inline-flex w-full items-center gap-1 text-left font-semibold', align === 'right' ? 'justify-end' : 'justify-start']">
    <span>{{ label }}</span>
    <Icon :name="active ? (direction === 'asc' ? 'lucide:chevron-up' : 'lucide:chevron-down') : 'lucide:chevrons-up-down'" class="h-3 w-3 opacity-50" />
  </button>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
  active: { type: Boolean, default: false },
  direction: { type: String, default: 'asc' },
  align: { type: String, default: 'left' },
})
</script>
