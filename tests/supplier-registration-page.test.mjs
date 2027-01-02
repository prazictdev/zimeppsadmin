import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { compileScript, parse } from '@vue/compiler-sfc'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

async function component(path, mocks) {
  const source = await readFile(new URL('../app/' + path, import.meta.url), 'utf8')
  const { descriptor } = parse(source, { filename: path })
  const script = compileScript(descriptor, { id: path, inlineTemplate: true, templateOptions: { ssr: true } })
  const code = (mocks + '\n' + script.content).replace(/from (["'])(vue(?:\/server-renderer)?)\1/g,
    (_, quote, name) => 'from "' + import.meta.resolve(name) + '"')
  return (await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))).default
}

async function renderPage(access, loading) {
  const page = await component('pages/registrations/suppliers.vue', `
    import { computed } from 'vue'
    const definePageMeta = () => {}, useHead = () => {}
    const useCheckPermission = () => ({ canAccess: ${access}, canProcess: false, can: () => false })
  `)
  const list = await component('components/registrations/suppliers/index.vue', `
    import { computed, defineComponent, h, onMounted, onUnmounted, ref, resolveComponent, watch } from 'vue'
    const useRoute = () => ({ query: {} })
    const useRegistrationStore = () => ({ loading: ${loading}, items: [], pagination: null })
  `)
  const app = createSSRApp(page)
  app.component('RegistrationsSuppliers', list)
  for (const name of ['Icon', 'NuxtLink', 'RegistrationsSuppliersAssign', 'RegistrationsSuppliersShow']) {
    app.component(name, () => null)
  }
  return renderToString(app)
}

test('the supplier registration page renders loading, ready and denied states', async () => {
  assert.match(await renderPage(true, true), /Loading registrations/)
  const ready = await renderPage(true, false)
  assert.match(ready, /Profile updates/)
  assert.doesNotMatch(ready, /Loading registrations/)
  assert.match(await renderPage(false, false), /do not have permission/)
})
