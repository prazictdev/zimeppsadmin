import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import { reactive, ref } from 'vue'

test('editing a payment method starts from the selected row each time', async () => {
  const source = readFileSync(new URL('../app/components/paymentchannels/MethodEdit.vue', import.meta.url), 'utf8')
  const { descriptor, errors } = parse(source)
  assert.deepEqual(errors, [])
  compileScript(descriptor, { id: 'method-edit' })

  const item = { id: 7, code: 'paynow', name: 'Paynow', url: '/paynowpayments', logo: '/logo.png', is_active: false }
  const updates = []
  const revoked = []
  let openCount = 0
  const { openModal, form, existingLogo, onLogoChange, logoInput, logoFile, handleSubmit } = runInNewContext(
    descriptor.scriptSetup.content + '\n({ openModal, form, existingLogo, onLogoChange, logoInput, logoFile, handleSubmit })',
    {
      defineProps: () => ({ item, channelId: 2 }),
      document: { getElementById: () => ({ showModal: () => openCount++, close() {} }) },
      ref,
      reactive,
      onBeforeUnmount() {},
      URL: { createObjectURL: () => 'blob:logo', revokeObjectURL: url => revoked.push(url) },
      usePaymentMethodStore: () => ({ update: (...args) => (updates.push(args), true) }),
      useS3Upload: () => ({}),
      useToast: () => ({}),
      PaymentMethodSchema: { validate: async form => form },
    },
  )

  openModal()
  assert.deepEqual({ ...form.value }, { code: 'paynow', name: 'Paynow', url: '/paynowpayments', is_active: false })
  assert.equal(existingLogo.value, '/logo.png')

  form.value.name = 'Unsaved'
  logoInput.value = { value: 'logo.png' }
  onLogoChange({ target: { files: [{ name: 'logo.png' }] } })
  openModal()
  assert.equal(form.value.name, 'Paynow')
  assert.equal(logoInput.value.value, '')
  assert.equal(logoFile.value, null)
  assert.deepEqual(revoked, ['blob:logo'])
  assert.equal(openCount, 2)

  await handleSubmit()
  assert.equal(updates[0][0], item.id)
  assert.deepEqual({ ...updates[0][2] }, { code: 'paynow', name: 'Paynow', url: '/paynowpayments', is_active: false })
})
