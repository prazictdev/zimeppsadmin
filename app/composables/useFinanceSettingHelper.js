export const useFinanceSettingHelper = () => {
  const client = useSanctumClient()

  const getFinanceReferenceData = async () => {
    return await client('/api/v1/finance-settings/reference-data', { method: 'GET' })
  }

  return { getFinanceReferenceData }
}
