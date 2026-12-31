import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'

for (const form of ['add', 'edit']) {
  test('Bid submission key fee ' + form + ' uses the currency lookup', () => {
    const file = '../app/components/biddersubmissionkeyfees/' + form + '.vue'
    const { descriptor, errors } = parse(readFileSync(new URL(file, import.meta.url), 'utf8'))
    assert.deepEqual(errors, [])
    const script = compileScript(descriptor, { id: 'key-fee-' + form, inlineTemplate: true })
    assert.match(script.content, /currencyStore\.fetchAll\(\{ lookup: true \}\)/)
  })
}

test('Paynow parameters load currency options with the authenticated lookup endpoint', async () => {
  const source = readFileSync(new URL('../app/components/paymentchannels/MethodParameters.vue', import.meta.url), 'utf8')
  const { descriptor, errors } = parse(source)
  assert.deepEqual(errors, [])
  assert.match(compileScript(descriptor, { id: 'method-parameters' }).content, /currencies\.fetchAll\(\{ lookup: true \}\)/)

  const helper = readFileSync(new URL('../app/composables/useCurrencyHelper.js', import.meta.url), 'utf8')
  const store = readFileSync(new URL('../app/stores/currencies.js', import.meta.url), 'utf8')
  const options = [{ id: 1, code: 'USD' }, { id: 2, code: 'ZIG' }]
  const requests = []
  const messages = []
  const useCurrencyStore = runInNewContext(
    helper.replace('export const', 'const')
      + store.replace(/^import .*\r?\n/, '').replace('export const', 'const')
      + '\nuseCurrencyStore',
    {
      defineStore: (_name, setup) => setup,
      ref: value => ({ value }),
      useToast: () => ({ error: message => messages.push(message) }),
      useSanctumClient: () => async url => {
        requests.push(url)
        if (url === '/api/v1/currencies') throw new Error('You are not permitted to view currencies.')
        return { data: options }
      },
    },
  )
  const currencies = useCurrencyStore()
  await currencies.fetchAll({ lookup: true })
  assert.deepEqual(currencies.items.value, options)
  assert.deepEqual(messages, [])

  await currencies.fetchAll()
  assert.deepEqual(requests, ['/api/v1/currencies/list', '/api/v1/currencies'])
  assert.equal(messages[0].message, 'You are not permitted to view currencies.')
})
