import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parse, compileScript } from '@vue/compiler-sfc'
import { runInNewContext } from 'node:vm'
import { ref, computed, createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

async function dashboard(name) {
  const filename = '../app/components/dashboards/' + name + '.vue'
  const { descriptor, errors } = parse(await readFile(new URL(filename, import.meta.url), 'utf8'), { filename })
  assert.deepEqual(errors, [])
  const script = compileScript(descriptor, { id: name, inlineTemplate: true, templateOptions: { ssr: true } })
  return { code: script.content, setup: descriptor.scriptSetup.content }
}

test('revenue refresh keeps the selected date range and calculates shares separately per currency', async () => {
  const { setup } = await dashboard('revenue')
  const calls = []
  const states = []
  let load
  const result = {
    collected: { USD: { amount_cents: 10000 }, ZiG: { amount_cents: 5000 } },
    channels: { online: { USD: { amount_cents: 2000 }, ZiG: { amount_cents: 3000 } } },
  }
  const vm = runInNewContext(setup.replace(/^import .*$/gm, '') + '\n;({share, duration, money})', {
    AbortController, ref,
    defineProps: () => ({ startDate: '2026-12-20', endDate: '2027-01-02', refreshKey: 0 }),
    defineEmits: () => (_, value) => states.push(value),
    useCheckPermission: () => ({ can: () => true }),
    useSanctumClient: () => async (url, options) => {
      calls.push([url, options.query.start_date, options.query.end_date])
      return { data: result }
    },
    watch: (source, callback) => { load = () => callback(source(), null, () => {}) },
  })
  await load()
  assert.deepEqual(calls, [['/api/v1/registrations/revenue', '2026-12-20', '2027-01-02']])
  assert.deepEqual(states, [true, false])
  assert.equal(vm.share('online', 'USD'), 20)
  assert.equal(vm.share('online', 'ZiG'), 60)
  assert.equal(vm.duration(90060), '1d 1h 1m')
  assert.equal(vm.duration(null), 'Unavailable')
  assert.equal(vm.money(123456), '1,234.56')
})

test('inventory tables render both currency columns, invoice counts and zero amounts', async () => {
  const { code } = await dashboard('RevenueTotals')
  const source = code.replace(/from (["'])(vue(?:\/server-renderer)?)\1/g, (_, quote, module) => 'from "' + import.meta.resolve(module) + '"')
  const component = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
  const totals = { USD: { count: 2, amount_cents: 2575 } }
  const html = await renderToString(createSSRApp(component.default, {
    currencies: ['USD', 'ZiG'], totals, rows: [{ id: 1, name: 'Registration', totals }],
  }))
  for (const value of ['Registration', 'USD', 'ZiG', '2 invoices', '0 invoices', '25.75', '0.00']) {
    assert.ok(html.includes(value), value)
  }
})

test('date controls apply a complete inclusive range and block invalid dates', async () => {
  const { setup } = await dashboard('sectionPage')
  const vm = runInNewContext(setup + '\n;({startDate,endDate,applied,applyRange,changed,reversed,refreshKey,selectedYear})', {
    computed, ref, defineProps: () => ({ section: 'payments' }),
  })
  const year = vm.selectedYear.value
  vm.startDate.value = '2027-01-02'
  vm.endDate.value = '2027-01-01'
  assert.equal(vm.reversed.value, true)
  vm.applyRange()
  assert.equal(vm.refreshKey.value, 0)
  vm.endDate.value = ''
  vm.applyRange()
  assert.equal(vm.refreshKey.value, 0)
  vm.endDate.value = '2027-01-02'
  vm.applyRange()
  assert.equal(vm.applied.value.start, '2027-01-02')
  assert.equal(vm.applied.value.end, '2027-01-02')
  assert.equal(vm.changed.value, false)
  vm.applyRange()
  assert.equal(vm.refreshKey.value, 2)
  assert.equal(vm.selectedYear.value, year)
})

test('invoice details follow the applied dates, currency, item and payment channel across pages', async () => {
  const { setup } = await dashboard('revenue')
  const modal = await dashboard('RevenueInvoices')
  const calls = []
  const panel = runInNewContext(modal.setup + '\n;({open,load,dialog,result,expected})', {
    ref, computed, AbortController, defineProps() {}, defineExpose() {}, onBeforeUnmount() {},
    useSanctumClient: () => async (_, { query }) => {
      calls.push({ ...query })
      return { data: { page: query.page, invoices: [], count: 30, last_page: 2 } }
    },
  })
  panel.dialog.value = { showModal() {} }
  const view = runInNewContext(setup.replace(/^import .*$/gm, '') + '\n;({inspect,report,invoices})', {
    ref, defineProps: () => ({}), defineEmits() {}, useCheckPermission: () => ({}), useSanctumClient() {}, watch() {},
  })
  view.invoices.value = { open: panel.open }
  const dates = { start_date: '2026-12-01', end_date: '2026-12-31' }
  const amounts = { USD: { amount_cents: 4500 } }
  view.report.value = { ...dates, collected: amounts, outstanding: amounts, channels: { manual: amounts } }
  view.inspect('paid', 'USD', null, { label: 'Manual', key: 'manual' })
  await panel.load(2)
  assert.deepEqual(calls[1], { ...dates, detail: 'paid', currency: 'USD', channel: 'manual', page: 2 })
  assert.equal(panel.expected.value, 4500)
  view.inspect('awaiting', 'USD', { id: 0, name: 'Unassigned', totals: amounts })
  assert.deepEqual(calls[2], { ...dates, detail: 'awaiting', currency: 'USD', item_id: 0, page: 1 })
  view.inspect('awaiting', 'USD', null, null, { invoice_id: 123, amount_cents: 2500 })
  assert.equal(calls[3].invoice_id, 123)
  assert.equal(panel.expected.value, 2500)
})
