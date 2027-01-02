<template>
  <section class="space-y-4 text-left" aria-label="Profile comparison">
    <div v-if="groups == null" role="status" class="alert alert-warning">
      <Icon name="lucide:history" class="size-5" />
      <span>The original profile was not recorded for this request. Use the other tabs to review the current details.</span>
    </div>
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-base font-bold">Profile comparison</h3>
          <p class="text-sm text-base-content/70" aria-live="polite">
            {{ changedCount }} {{ changedCount === 1 ? 'record differs' : 'records differ' }} from the profile before this request.
          </p>
        </div>
        <label class="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input v-model="changesOnly" type="checkbox" class="toggle toggle-sm toggle-primary" />
          Show changes only
        </label>
      </div>
      <div v-if="!visibleGroups.length" class="alert alert-info">
        The current details match the original profile.
      </div>
      <article v-for="(group, index) in visibleGroups" :key="index" class="overflow-hidden rounded-xl border border-base-300">
        <header class="flex flex-wrap items-center justify-between gap-2 bg-base-200/60 px-4 py-3">
          <h4 class="text-sm font-bold">
            {{ group.section }}
            <span v-if="group.title" class="ml-2 font-normal text-base-content/75">{{ group.title }}</span>
          </h4>
          <span :class="['badge badge-sm', badges[group.status]]">{{ group.status }}</span>
        </header>
        <table class="w-full table-fixed border-collapse text-left text-sm">
          <thead class="text-xs text-base-content/70">
            <tr>
              <th class="w-1/4 px-2 py-2 sm:px-4" scope="col">Field</th>
              <th class="px-2 py-2 sm:px-4" scope="col">Previous details</th>
              <th class="px-2 py-2 sm:px-4" scope="col">Updated details</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="field in group.fields" :key="field.label" class="border-t border-base-200 align-top">
              <th scope="row" class="break-words px-2 py-3 font-medium sm:px-4">
                {{ field.label }}
                <span v-if="field.replaced" class="mt-1 block text-xs font-semibold text-info">File replaced</span>
              </th>
              <td :class="['whitespace-pre-wrap break-words px-2 py-3 sm:px-4', field.changed && field.before != null && 'bg-error/10']">{{ display(field.before) }}</td>
              <td :class="['whitespace-pre-wrap break-words px-2 py-3 sm:px-4', field.changed && field.after != null && 'bg-success/10 font-semibold']">{{ display(field.after) }}</td>
            </tr>
          </tbody>
        </table>
      </article>
    </template>
  </section>
</template>

<script setup>
const props = defineProps({
  groups: { type: Array, default: null },
})

const badges = {
  Added: 'badge-success',
  Removed: 'badge-error',
  Changed: 'badge-warning',
  Unchanged: 'badge-ghost',
}

const changesOnly = ref(true)
const changedCount = computed(() => props.groups?.filter(group => group.status !== 'Unchanged').length ?? 0)
const visibleGroups = computed(() => {
  if (!changesOnly.value) return props.groups
  return props.groups
    .filter(group => group.status !== 'Unchanged')
    .map(group => ({ ...group, fields: group.fields.filter(field => field.changed) }))
})

const display = value => value == null || value === '' ? '—' : value
</script>
