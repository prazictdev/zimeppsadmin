<template>
  <section class="mt-5 border-t border-base-300 pt-4" aria-label="Directors and shareholders">
    <p v-if="!company.details_synced_at" class="rounded-lg bg-base-200 p-3 text-sm">
      Directors and shareholders have not been synced yet.
    </p>
    <template v-else>
      <p class="text-xs text-base-content/70">
        Details synced
        <time :datetime="company.details_synced_at">{{ dateFormat.format(new Date(company.details_synced_at)) }} CAT</time>
      </p>
      <h4 class="mt-4 font-semibold">Directors ({{ company.directors?.length ?? 0 }})</h4>
      <ul v-if="company.directors?.length" class="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        <li v-for="(person, index) in company.directors" :key="index" class="flex items-start gap-2 py-1">
          <Icon name="lucide:user-round" class="mt-0.5 size-4 shrink-0 text-base-content/60" />
          <span class="break-words">{{ person.name || 'Name unavailable' }}</span>
        </li>
      </ul>
      <p v-else class="mt-1 text-sm text-base-content/70">CIPZ returned no directors.</p>

      <h4 class="mt-4 font-semibold">Shareholders ({{ company.shareholders?.length ?? 0 }})</h4>
      <div v-if="company.shareholders?.length" class="mt-2 overflow-x-auto">
        <table class="table table-sm">
          <thead class="bg-base-200">
            <tr>
              <th>Name</th>
              <th>Share type</th>
              <th class="text-right">Ordinary shares</th>
              <th class="text-right">Preference shares</th>
              <th v-if="hasPercentages" class="text-right">Ownership</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(holder, index) in company.shareholders" :key="index">
              <td class="min-w-36 font-medium">{{ holder.name || 'Name unavailable' }}</td>
              <td>{{ holder.share_type ?? '—' }}</td>
              <td class="text-right tabular-nums">{{ holder.ordinary_shares ?? '—' }}</td>
              <td class="text-right tabular-nums">{{ holder.preference_shares ?? '—' }}</td>
              <td v-if="hasPercentages" class="text-right tabular-nums">{{ holder.share_percentage == null ? '—' : holder.share_percentage + '%' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else class="mt-1 text-sm text-base-content/70">CIPZ returned no shareholders.</p>
    </template>
  </section>
</template>

<script setup>
const props = defineProps({ company: { type: Object, required: true } })
const hasPercentages = computed(() => props.company.shareholders?.some(holder => holder.share_percentage != null))
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Harare', dateStyle: 'medium', timeStyle: 'medium',
})
</script>
