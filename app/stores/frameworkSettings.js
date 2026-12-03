import { defineStore } from 'pinia'

export const useFrameworkSettingsStore = defineStore('framework-settings', () => {
  const items = ref([])
  const active = ref(null)
  const pagination = ref({ currentPage: 1, lastPage: 1, total: 0 })
  const loading = ref(false)
  const helper = useFrameworkSettingHelper()
  const toast = useToast()

  const errorMessage = (error, fallback) => {
    const validation = error?.value?.data?.errors
    if (validation) return Object.values(validation).flat().join(' ')
    return error?.value?.data?.message || error?.value?.message || fallback
  }

  const fetchAll = async (page = 1) => {
    loading.value = true
    const [versions, current] = await Promise.all([helper.getAll(page), helper.getActive()])
    if (!versions.error.value) {
      const paginator = versions.data.value?.data
      items.value = paginator?.data ?? []
      const meta = paginator?.meta ?? paginator
      pagination.value = {
        currentPage: meta?.current_page ?? 1,
        lastPage: meta?.last_page ?? 1,
        total: meta?.total ?? items.value.length,
      }
    } else {
      toast.error({ title: 'Unable to load framework settings', message: errorMessage(versions.error, 'Please try again.'), position: 'topRight', layout: 2 })
    }
    active.value = current.error.value ? null : (current.data.value?.data ?? null)
    loading.value = false
  }

  const mutate = async (operation, successTitle) => {
    loading.value = true
    const { data, error } = await operation()
    if (error.value) {
      toast.error({ title: 'Action unsuccessful', message: errorMessage(error, 'Please check the values and try again.'), position: 'topRight', layout: 2 })
      loading.value = false
      return false
    }
    toast.success({ title: successTitle, message: data.value?.message, position: 'topRight', layout: 2 })
    await fetchAll(pagination.value.currentPage)
    return true
  }

  return {
    items,
    active,
    pagination,
    loading,
    fetchAll,
    create: payload => mutate(() => helper.create(payload), 'Draft settings created'),
    update: (uuid, payload) => mutate(() => helper.update(uuid, payload), 'Draft settings updated'),
    submit: uuid => mutate(() => helper.submit(uuid), 'Settings submitted for approval'),
    approve: uuid => mutate(() => helper.approve(uuid), 'Framework settings approved'),
    reject: (uuid, reason) => mutate(() => helper.reject(uuid, reason), 'Settings returned to the maker'),
  }
})
