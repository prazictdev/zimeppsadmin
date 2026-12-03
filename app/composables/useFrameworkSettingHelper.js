export const useFrameworkSettingHelper = () => {
  const client = useSanctumClient()

  const request = async (url, options = {}) => {
    try {
      const data = await client(url, options)
      return { data: ref(data), error: ref(null) }
    } catch (error) {
      return { data: ref(null), error: ref(error) }
    }
  }

  return {
    getAll: page => request(`/api/v1/framework-settings?page=${page}`),
    getActive: () => request('/api/v1/framework-settings/active'),
    create: payload => request('/api/v1/framework-settings', { method: 'POST', body: payload }),
    update: (uuid, payload) => request(`/api/v1/framework-settings/${uuid}`, { method: 'PUT', body: payload }),
    submit: uuid => request(`/api/v1/framework-settings/${uuid}/submit`, { method: 'POST' }),
    approve: uuid => request(`/api/v1/framework-settings/${uuid}/approve`, { method: 'POST' }),
    reject: (uuid, rejectionReason) => request(`/api/v1/framework-settings/${uuid}/reject`, {
      method: 'POST',
      body: { rejection_reason: rejectionReason },
    }),
  }
}
