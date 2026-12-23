import { defineStore } from 'pinia'

export const usePaymentMethodStore = defineStore('paymentmethod', () => {
  const items = ref([])
  const loading = ref(false)
  const togglingId = ref(null)
  const parameters = ref([])
  const parametersLoading = ref(false)

  const {
    getPaymentMethodsByChannel,
    getPaymentMethod,
    createPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod,
    togglePaymentMethodActive,
    getPaymentMethodParameters,
    createPaymentMethodParameter,
    updatePaymentMethodParameter,
    deletePaymentMethodParameter,
  } = usePaymentMethodHelper()
  const channelStore = usePaymentChannelStore()
  const toast = useToast()

  const fetchByChannel = async (channelId) => {
    loading.value = true
    const { data, error } = await getPaymentMethodsByChannel(channelId)
    if (!error.value) {
      items.value = data.value?.data ?? []
    } else {
      const msg = error.value?.data?.message || error.value?.message || 'Failed to fetch payment methods.'
      toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 })
    }
    loading.value = false
  }

  const findOne = async (id) => {
    const { data, error } = await getPaymentMethod(id)
    if (!error.value) return data.value?.data ?? null
    const msg = error.value?.data?.message || error.value?.message || 'Failed to fetch payment method.'
    toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 })
    return null
  }

  const create = async (channelId, payload) => {
    const { data: response, status, error } = await createPaymentMethod(channelId, payload)
    const res = response?.value
    if (status?.value && res?.status === true) {
      toast.success({ title: 'Method created', message: res.message, position: 'topRight', layout: 2 })
      await fetchByChannel(channelId)
      await channelStore.fetchAll()
      return true
    }
    const msg = error?.value?.data?.message || error?.value?.message || res?.message || 'Failed to create payment method.'
    toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 })
    return false
  }

  const update = async (id, channelId, payload) => {
    const { data: response, status, error } = await updatePaymentMethod(id, payload)
    const res = response?.value
    if (status?.value && res?.status === true) {
      toast.success({ title: 'Method updated', message: res.message, position: 'topRight', layout: 2 })
      await fetchByChannel(channelId)
      await channelStore.fetchAll()
      return true
    }
    const msg = error?.value?.data?.message || error?.value?.message || res?.message || 'Failed to update payment method.'
    toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 })
    return false
  }

  const remove = async (id, channelId) => {
    const { data: response, status, error } = await deletePaymentMethod(id)
    const res = response?.value
    if (status?.value && res?.status === true) {
      toast.success({ title: 'Method deleted', message: res.message, position: 'topRight', layout: 2 })
      await fetchByChannel(channelId)
      await channelStore.fetchAll()
      return true
    }
    const msg = error?.value?.data?.message || error?.value?.message || 'Failed to delete payment method.'
    toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 })
    return false
  }

  const toggleActive = async (id, channelId) => {
    togglingId.value = id
    const { data: response, status, error } = await togglePaymentMethodActive(id)
    const res = response?.value
    togglingId.value = null
    if (status?.value && res?.status === true) {
      toast.success({ title: 'Status updated', message: res.message, position: 'topRight', layout: 2 })
      await fetchByChannel(channelId)
      await channelStore.fetchAll()
      return true
    }
    const msg = error?.value?.data?.message || error?.value?.message || 'Failed to update status.'
    toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 })
    return false
  }

  const fetchParameters = async (methodId) => {
    parametersLoading.value = true
    const { data, error } = await getPaymentMethodParameters(methodId)
    parametersLoading.value = false
    if (!error.value) {
      parameters.value = data.value?.data ?? []
      return true
    }
    toast.error({ title: 'Error', message: error.value?.data?.message ?? 'Failed to load gateway parameters.', position: 'topRight', layout: 2 })
    return false
  }

  const saveParameter = async (methodId, parameterId, payload) => {
    const result = parameterId
      ? await updatePaymentMethodParameter(methodId, parameterId, payload)
      : await createPaymentMethodParameter(methodId, payload)
    const response = result.data?.value
    if (result.status?.value && response?.status === true) {
      toast.success({ title: 'Parameters saved', message: response.message, position: 'topRight', layout: 2 })
      await fetchParameters(methodId)
      return true
    }
    toast.error({ title: 'Error', message: result.error?.value?.data?.message ?? response?.message ?? 'Failed to save gateway parameters.', position: 'topRight', layout: 2 })
    return false
  }

  const removeParameter = async (methodId, parameterId) => {
    const { data, status, error } = await deletePaymentMethodParameter(methodId, parameterId)
    const response = data?.value
    if (status?.value && response?.status === true) {
      toast.success({ title: 'Parameters removed', message: response.message, position: 'topRight', layout: 2 })
      await fetchParameters(methodId)
      return true
    }
    toast.error({ title: 'Error', message: error?.value?.data?.message ?? 'Failed to remove gateway parameters.', position: 'topRight', layout: 2 })
    return false
  }

  return {
    items,
    loading,
    togglingId,
    parameters,
    parametersLoading,
    fetchByChannel,
    findOne,
    create,
    update,
    remove,
    toggleActive,
    fetchParameters,
    saveParameter,
    removeParameter,
  }
})
