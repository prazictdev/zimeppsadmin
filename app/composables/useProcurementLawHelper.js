export const useProcurementLawHelper = () => {
  const client = useSanctumClient();
  const base = '/api/v1/procurement-law-sources';

  return {
    getSources: () => client(base, { method: 'GET', cache: 'no-store' }),
    uploadSource: (payload) => client(base, { method: 'POST', body: payload }),
    reindexSource: (id) => client(`${base}/${id}/reindex`, { method: 'POST' }),
    archiveSource: (id) => client(`${base}/${id}`, { method: 'DELETE' }),
  };
};
