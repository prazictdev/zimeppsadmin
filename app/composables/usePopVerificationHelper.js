export const usePopVerificationHelper = () => {
  const client = useSanctumClient()

  const list = async (params = {}) => {
    try {
      const qs = new URLSearchParams()
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') qs.set(k, v)
      }
      const url = `/api/v1/pop-verifications${qs.toString() ? `?${qs}` : ''}`
      const data = await client(url, { method: 'GET' })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const claim = async (invoiceId) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/claim`, { method: 'POST' })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const release = async (invoiceId) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/claim`, { method: 'DELETE' })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const cancel = async (invoiceId, payload) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/cancel`, {
        method: 'POST',
        body: payload,
      })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const popUrl = async (invoiceId) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/pop-url`, { method: 'GET' })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const history = async (invoiceId) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/history`, { method: 'GET' })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const verificationContext = async (invoiceId) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/context`, { method: 'GET' })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const reserveCrmWallet = (id, body) => client('/api/v1/pop-verifications/' + id + '/crm-wallet-reservations', {
    method: 'POST', retry: 0, body,
  })

  const crmWalletPreview = (invoiceId, syncCustomer = false) => client(`/api/v1/pop-verifications/${invoiceId}/crm-wallet-preview`, { method: syncCustomer ? 'POST' : 'GET', retry: 0 })

  const manualBankSearch = async (invoiceId, q) => {
    try {
      const qs = new URLSearchParams({ q }).toString()
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/manual-bank-search?${qs}`, { method: 'GET' })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const claimDeposit = async (invoiceId, payload) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/claim-deposit`, {
        method: 'POST',
        body: payload,
      })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  const receiptFromWallet = async (invoiceId, payload) => {
    try {
      const data = await client(`/api/v1/pop-verifications/${invoiceId}/receipt-from-wallet`, {
        method: 'POST',
        body: payload,
      })
      return { data: ref(data), error: ref(null) }
    } catch (err) {
      return { data: ref(null), error: ref(err) }
    }
  }

  return { list, claim, release, cancel, popUrl, history, verificationContext, crmWalletPreview, reserveCrmWallet, manualBankSearch, claimDeposit, receiptFromWallet }
}
