<template>
  <label class="flex cursor-pointer items-center justify-between gap-4 rounded-box border border-base-300 px-3 py-2.5">
    <span class="text-sm font-medium">{{ label }}</span>
    <input v-model="model" type="checkbox" class="toggle toggle-primary toggle-sm" />
  </label>
</template>

<script setup>
defineProps({
  label: { type: String, required: true },
})

const model = defineModel({ type: Boolean, default: false })
</script>
