import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'

const componentPath = new URL('../app/components/procurementmethods/view.vue', import.meta.url)

test('legal timetable values are suggested but remain administrator-editable', () => {
  const { descriptor } = parse(fs.readFileSync(componentPath, 'utf8'))
  const script = compileScript(descriptor, { id: 'rfq-timeline' })
  const compiled = compileTemplate({
    source: descriptor.template.content,
    filename: componentPath.pathname,
    id: 'rfq-timeline',
    compilerOptions: { bindingMetadata: script.bindings },
  })

  assert.deepEqual(compiled.errors, [])
  assert.match(descriptor.template.content, /Legal baseline suggested/)
  assert.match(descriptor.template.content, /every value remains editable/)
  assert.match(descriptor.template.content, /suggested.*suggested_evaluation_days/s)
  assert.match(descriptor.template.content, /suggested.*suggested_standstill_days/s)
  assert.doesNotMatch(descriptor.template.content, /Not applicable/)
  assert.match(descriptor.scriptSetup.content, /suggested_evaluation_days: methodCode === 'RFQ' \? 0 : 15/)
  assert.match(descriptor.scriptSetup.content, /suggested_standstill_days: methodCode === 'RFQ' \? 0 : 14/)
  assert.match(descriptor.scriptSetup.content, /Math\.ceil\(total \/ 10\) \* 10/)
  assert.match(descriptor.scriptSetup.content, /Evaluation planning days must be between 0 and 365/)
})
