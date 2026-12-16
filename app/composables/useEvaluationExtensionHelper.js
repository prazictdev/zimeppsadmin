export const useEvaluationExtensionHelper = () => {
  const client = useSanctumClient()

  const list = async (params = {}) => {
    try {
      return { ok: true, data: await client('/api/v1/evaluation-extension-requests', { query: params }), error: null }
    } catch (error) {
      return { ok: false, data: null, error }
    }
  }

  const decide = async (uuid, payload) => {
    try {
      return { ok: true, data: await client(`/api/v1/evaluation-extension-requests/${uuid}/decision`, { method: 'POST', body: payload }), error: null }
    } catch (error) {
      return { ok: false, data: null, error }
    }
  }

  return { list, decide }
}
