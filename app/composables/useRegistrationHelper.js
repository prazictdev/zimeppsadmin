export const useRegistrationHelper = () => {
  const client = useSanctumClient()

  const extractError = (err, fallback) =>
    err?.data?.message ?? err?.response?._data?.message ?? err?.message ?? fallback

  const getSupplierRegistrations = async (params = {}) => {
    try {
      const query = new URLSearchParams()
      if (params.year) query.append('year', params.year)
      if (params.page) query.append('page', params.page)
      if (params.per_page) query.append('per_page', params.per_page)
      if (params.filter) query.append('filter', params.filter)
      if (params.search) query.append('search', params.search)
      if (params.company) query.append('company', params.company)
      const qs = query.toString() ? `?${query.toString()}` : ''
      const data = await client(`/api/v1/registrations/suppliers${qs}`, { method: 'GET' })
      return { ok: true, data, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to fetch registrations.') }
    }
  }

  const getSupplierRegistration = async (companyId) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}`, { method: 'GET' })
      return { ok: true, data, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to fetch company profile.') }
    }
  }

  const getActioningUsers = async (search = '') => {
    try {
      const query = new URLSearchParams()
      if (search) query.append('search', search)
      const qs = query.toString() ? `?${query.toString()}` : ''
      const data = await client(`/api/v1/registrations/actioning-users${qs}`, { method: 'GET' })
      return { ok: true, data: data?.data ?? [], error: null }
    } catch (err) {
      return { ok: false, data: [], error: extractError(err, 'Failed to fetch actioning officers.') }
    }
  }

  const getRegistrationAnalytics = async (registrationSessionYear, companyWindow = 'today') => {
    try {
      const query = new URLSearchParams({ company_window: companyWindow })
      if (registrationSessionYear) query.append('year', String(registrationSessionYear))
      const data = await client(`/api/v1/registrations/analytics?${query.toString()}`, { method: 'GET' })
      return { ok: true, data, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to fetch registration analytics.') }
    }
  }

  const assignSupplierRegistration = async (companyId, payload) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}/assignment`, { method: 'POST', body: payload })
      return { ok: true, data: data?.data ?? null, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to assign supplier registration.') }
    }
  }

  const fetchDocumentUrl = async (documentId) => {
    try {
      const data = await client(`/api/v1/registrations/documents/${documentId}`, { method: 'GET' })
      return { ok: true, data: data?.data ?? null, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to retrieve document.') }
    }
  }

  const fetchDirectorDocumentUrl = async (directorId) => {
    try {
      const data = await client(`/api/v1/registrations/directors/${directorId}/document`, { method: 'GET' })
      return { ok: true, data: data?.data ?? null, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to retrieve director document.') }
    }
  }

  const fetchShareholderDocumentUrl = async (shareholderId) => {
    try {
      const data = await client(`/api/v1/registrations/shareholders/${shareholderId}/document`, { method: 'GET' })
      return { ok: true, data: data?.data ?? null, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to retrieve shareholder document.') }
    }
  }

  const getComments = async (companyId) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}/comments`, { method: 'GET' })
      return { ok: true, data: data?.data ?? [], error: null }
    } catch (err) {
      return { ok: false, data: [], error: extractError(err, 'Failed to load comments.') }
    }
  }

  const postComment = async (companyId, payload) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}/comments`, { method: 'POST', body: payload })
      return { ok: true, data: data?.data ?? null, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to save comment.') }
    }
  }

  const rejectProfileUpdate = async (companyId, revision, reason) => {
    try {
      await client(`/api/v1/registrations/suppliers/${companyId}/reject-profile-update`, {
        method: 'POST',
        body: { profile_revision: revision, reason },
      })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: extractError(err, 'Could not reject the profile update.') }
    }
  }

  const approveRegistration = async (companyId, profileRevision) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}/approve`, { method: 'POST', body: { profile_revision: profileRevision } })
      return { ok: true, data: data?.data ?? null, error: null }
    } catch (err) {
      return { ok: false, data: null, error: extractError(err, 'Failed to approve registration.') }
    }
  }

  const getRegistrationLogs = async (companyId) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}/logs`, { method: 'GET' })
      return { ok: true, data: data?.data ?? [], error: null }
    } catch (err) {
      return { ok: false, data: [], error: extractError(err, 'Failed to load AI review logs.') }
    }
  }

  const getRegistrationReviews = async (companyId) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}/reviews`, { method: 'GET' })
      return { ok: true, data: data?.data ?? [], error: null }
    } catch (err) {
      return { ok: false, data: [], error: extractError(err, 'Failed to load AI review summary.') }
    }
  }

  const getRegistrationReviewRuns = async (companyId) => {
    try {
      const data = await client(`/api/v1/registrations/suppliers/${companyId}/review-runs`, { method: 'GET' })
      return { ok: true, data: data?.data ?? [], error: null }
    } catch (err) {
      return { ok: false, data: [], error: extractError(err, 'Failed to load AI review execution history.') }
    }
  }

  const recordOversight = async (companyId, body) => {
    try {
      await client('/api/v1/registrations/suppliers/' + companyId + '/oversight', { method: 'POST', body, retry: 0 })
      return { ok: true }
    } catch (err) {
      return { ok: false, error: extractError(err, 'Could not save the review. Refresh and try again.') }
    }
  }

  return { recordOversight, getSupplierRegistrations, getSupplierRegistration, getActioningUsers, getRegistrationAnalytics, assignSupplierRegistration, fetchDocumentUrl, fetchDirectorDocumentUrl, fetchShareholderDocumentUrl, getComments, postComment, rejectProfileUpdate, approveRegistration, getRegistrationLogs, getRegistrationReviews, getRegistrationReviewRuns }
}
