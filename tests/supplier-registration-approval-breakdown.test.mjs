import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { computed, ref } from 'vue'

const filename = 'app/components/dashboards/supplierRegistration.vue'
const source = await readFile(new URL(`../${filename}`, import.meta.url), 'utf8')
const { descriptor, errors } = parse(source, { filename })

test('approval breakdown compiles and consumes the totals for the selected session', async () => {
  assert.deepEqual(errors, [])
  const id = 'supplier-registration-approvals'
  const script = compileScript(descriptor, { id })
  const template = compileTemplate({
    id, filename, source: descriptor.template.content, compilerOptions: { bindingMetadata: script.bindings },
  })
  assert.deepEqual(template.errors, [])
  assert.match(template.code, /approvalBreakdown\.total/)

  const calls = []
  const noOp = () => {}
  let breakdown = {
    total: 3,
    manual: { count: 1, percentage: 33.3 },
    automatic: { count: 2, percentage: 66.7 },
    unrecorded: { count: 0, percentage: 0 },
  }
  const state = runInNewContext(`${descriptor.scriptSetup.content.replace(/^import .*$/gm, '')}
    ;({ load, approvalBreakdown, approvalItems, approvalChart, formatPercentage })`, {
    ref, computed,
    ChartJS: { register: noOp },
    ArcElement: {}, BarElement: {}, CategoryScale: {}, LinearScale: {}, Legend: {}, Tooltip: {},
    defineProps: () => ({ selectedSessionYear: 2027, companyWindow: 'today' }),
    defineEmits: () => noOp,
    useRegistrationHelper: () => ({
      getRegistrationAnalytics: async (...filters) => {
        calls.push(filters)
        return { ok: true, data: { data: { registration_approval_breakdown: breakdown } } }
      },
    }),
    watch: noOp, onMounted: noOp, onBeforeUnmount: noOp,
    Intl,
  })

  await state.load()
  assert.deepEqual(calls, [[2027, 'today']])
  assert.equal(state.approvalBreakdown.value.total, 3)
  assert.equal(state.approvalItems.value.find(item => item.key === 'manual').count, 1)
  assert.equal(state.formatPercentage(state.approvalItems.value.find(item => item.key === 'automatic').percentage),
    new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 }).format(0.667))
  assert.equal(state.approvalItems.value.some(item => item.key === 'unrecorded'), false)

  breakdown = { total: 24, automatic: { count: 11 }, manual: { count: 0 }, unrecorded: { count: 13 } }
  await state.load()
  assert.deepEqual(Array.from(state.approvalChart.value.datasets[0].data), [13, 11])
  assert.deepEqual(Array.from(state.approvalItems.value, item => item.percentage.toFixed(1)), ['54.2', '45.8'])
  assert.match(template.code, /approvalChartOptions/)
  breakdown = { total: 0, automatic: { count: 0 }, manual: { count: 0 } }
  await state.load()
  assert.ok(state.approvalItems.value.every(item => item.percentage === 0))
})
