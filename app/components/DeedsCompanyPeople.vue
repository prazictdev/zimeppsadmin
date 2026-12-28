<template>
  <section class="mt-5 space-y-5" aria-label="Directors and shareholders">
    <p v-if="!company.details_synced_at" class="rounded-lg bg-base-200 p-3 text-sm">
      Directors and shareholders have not been synced yet.
    </p>
    <template v-else>
      <p class="text-xs text-base-content/70">
        Details synced
        <time :datetime="company.details_synced_at">{{ dateFormat.format(new Date(company.details_synced_at)) }} CAT</time>
      </p>
      <section v-for="group in groups" :key="group.key" class="overflow-hidden rounded-lg border border-base-300">
        <h4 class="border-b border-base-300 px-4 py-3 font-semibold">
          {{ group.title }} ({{ company[group.key]?.length ?? 0 }})
        </h4>
        <div v-if="company[group.key]?.length" class="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary" tabindex="0" :aria-label="`${group.title} table`" role="region">
          <table class="table table-sm" :class="group.shares ? 'min-w-[66rem]' : 'min-w-[40rem]'">
            <caption class="sr-only">{{ group.title }}</caption>
            <thead class="bg-base-200 text-base-content/75">
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Identification number</th>
                <th scope="col">Address</th>
                <th scope="col">Email</th>
                <template v-if="group.shares">
                  <th scope="col">Share type</th>
                  <th scope="col" class="text-right">Ordinary shares</th>
                  <th scope="col" class="text-right">Preference shares</th>
                  <th scope="col" class="text-right">Ownership</th>
                </template>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(person, index) in company[group.key]" :key="index" class="align-top">
                <th scope="row" class="min-w-36 font-medium whitespace-normal">{{ person.name || 'Name unavailable' }}</th>
                <td class="whitespace-nowrap tabular-nums">{{ display(person.identification_number) }}</td>
                <td class="min-w-40 whitespace-pre-line wrap-anywhere">{{ display(person.address) }}</td>
                <td class="min-w-36 wrap-anywhere">{{ display(person.email) }}</td>
                <template v-if="group.shares">
                  <td>{{ display(person.share_type) }}</td>
                  <td class="text-right tabular-nums">{{ display(person.ordinary_shares) }}</td>
                  <td class="text-right tabular-nums">{{ display(person.preference_shares) }}</td>
                  <td class="text-right tabular-nums">{{ display(person.share_percentage, '%') }}</td>
                </template>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="px-4 py-3 text-sm text-base-content/70">CIPZ returned no {{ group.key }}.</p>
      </section>
    </template>
  </section>
</template>

<script setup>
defineProps({ company: { type: Object, required: true } })

const groups = [
  { key: 'directors', title: 'Directors' },
  { key: 'shareholders', title: 'Shareholders', shares: true },
]
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Harare', dateStyle: 'medium', timeStyle: 'medium',
})

const display = (value, suffix = '') => {
  if (value == null || (typeof value === 'string' && ['', 'null'].includes(value.trim().toLowerCase()))) return '—'
  return suffix ? `${value}${suffix}` : value
}
</script>
