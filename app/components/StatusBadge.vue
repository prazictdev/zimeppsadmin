<template>
  <span :class="['badge badge-sm', badgeClass]">{{ status || 'Unknown' }}</span>
</template>

<script setup>
const props = defineProps({ status: { type: String, default: '' } })
const badgeClass = computed(() => {
  const value = String(props.status || '').toUpperCase()
  if (['ACTIVE', 'OPEN', 'ENABLED'].includes(value)) return 'badge-success badge-outline'
  if (['INACTIVE', 'CLOSED', 'DISABLED', 'ARCHIVED'].includes(value)) return 'badge-ghost'
  return 'badge-outline'
})
</script>
