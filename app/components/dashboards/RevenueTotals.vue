<template>
  <div class="overflow-x-auto">
    <table class="table table-sm">
      <thead class="bg-base-200/60">
        <tr>
          <th class="pl-5">Inventory item</th>
          <th v-for="code in currencies" :key="code" class="text-right">{{ code }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <th scope="row" class="pl-5 font-medium">
            {{ row.name }}
            <p v-if="row.glcode" class="text-xs text-base-content/60">{{ row.glcode }}</p>
          </th>
          <td v-for="code in currencies" :key="code" class="text-right tabular-nums">
            <strong>{{ money(row.totals[code]) }}</strong>
            <p class="whitespace-nowrap text-xs text-base-content/65">{{ count(row.totals[code]) }}</p>
          </td>
        </tr>
        <tr v-if="!rows.length"><td :colspan="currencies.length + 1" class="py-6 text-center text-base-content/65">{{ empty }}</td></tr>
      </tbody>
      <tfoot v-if="rows.length" class="bg-base-200/40 text-sm text-base-content">
        <tr><th class="pl-5">Total</th><td v-for="code in currencies" :key="code" class="text-right tabular-nums">
          {{ money(totals[code]) }}<p class="whitespace-nowrap text-xs font-normal">{{ count(totals[code]) }}</p>
        </td></tr>
      </tfoot>
    </table>
  </div>
</template>

<script setup>
defineProps({ rows: Array, totals: [Object, Array], currencies: Array, empty: String })
const money = cell => ((cell?.amount_cents ?? 0) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const count = cell => (cell?.count ?? 0).toLocaleString('en-GB') + (cell?.count === 1 ? ' invoice' : ' invoices')
</script>
