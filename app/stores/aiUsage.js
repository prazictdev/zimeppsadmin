import { defineStore } from 'pinia'

export const useAiUsageStore = defineStore('aiUsage', () => {
  const client = useSanctumClient()
  const report = shallowRef(null)
  const loading = ref(false)
  const error = ref('')
  let sequence = 0

  function clear() {
    sequence++
    report.value = null
    error.value = ''
    loading.value = false
  }

  async function load(offset = 0, view = 'suppliers', page = 1) {
    const request = ++sequence
    loading.value = true
    error.value = ''
    try {
      const result = await client('/api/v1/ai-usage', { query: { offset, view, page }, retry: 0 })
      if (request === sequence) report.value = result.data
    } catch (e) {
      if (request !== sequence) return
      report.value = null
      error.value = e.status === 403 ? 'You do not have access to AI usage.' : 'Could not load chat usage. Check the AI service and try again.'
    } finally {
      if (request === sequence) loading.value = false
    }
  }

  return { report, loading, error, load, clear }
})
