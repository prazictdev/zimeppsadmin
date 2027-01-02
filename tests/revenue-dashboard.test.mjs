import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parse, compileScript } from '@vue/compiler-sfc'
import { runInNewContext } from 'node:vm'
import { ref, createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

async function dashboard(name) {
  const filename = '../app/components/dashboards/' + name + '.vue'
  const { descriptor, errors } = parse(await readFile(new URL(filename, import.meta.url), 'utf8'), { filename })
  assert.deepEqual(errors, [])
  const script = compileScript(descriptor, { id: name, inlineTemplate: true, templateOptions: { ssr: true } })
  return { code: script.content, setup: descriptor.scriptSetup.content }
}

test('revenue refresh keeps the selected year and calculates shares separately per currency', async () => {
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
    defineProps: () => ({ selectedYear: 2026, refreshKey: 0 }),
    defineEmits: () => (_, value) => states.push(value),
    useCheckPermission: () => ({ can: () => true }),
    useSanctumClient: () => async (url, options) => {
      calls.push([url, options.query.year])
      return { data: result }
    },
    watch: (source, callback) => { load = () => callback(source(), null, () => {}) },
  })
  await load()
  assert.deepEqual(calls, [['/api/v1/registrations/revenue', 2026]])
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
