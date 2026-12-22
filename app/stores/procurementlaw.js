import { defineStore } from 'pinia';

export const useProcurementLawStore = defineStore('procurementlaw', () => {
  const sources = ref([]);
  const kbReady = ref(null);
  const loading = ref(false);
  const loadError = ref('');
  const uploadError = ref('');
  let latestRequest = 0;
  let refreshing = false;

  const { getSources, uploadSource, reindexSource, archiveSource } = useProcurementLawHelper();
  const toast = useToast();

  const fetchAll = async (silent = false) => {
    if (silent && refreshing) return;
    const request = ++latestRequest;
    refreshing = true;
    if (!silent) loading.value = true;
    try {
      const result = await getSources();
      if (request !== latestRequest) return;
      const library = result?.data;
      if (result?.status !== true || !Array.isArray(library?.sources) || typeof library.kb_ready !== 'boolean') {
        throw new Error('Invalid library response');
      }
      sources.value = library.sources;
      kbReady.value = library.kb_ready;
      loadError.value = '';
    } catch (error) {
      if (request !== latestRequest) return;
      loadError.value = error?.data?.message || 'Could not load the procurement law library from the AI service.';
      sources.value = [];
      kbReady.value = null;
    } finally {
      if (request === latestRequest) {
        loading.value = false;
        refreshing = false;
      }
    }
  };

  const perform = async (action, title, failure, isUpload = false) => {
    if (isUpload) uploadError.value = '';
    try {
      const result = await action();
      if (result?.status !== true) throw new Error('Unconfirmed library action');
      toast.success({ title, message: result.message, position: 'topRight', layout: 2 });
      await fetchAll();
      return true;
    } catch (error) {
      const status = error?.response?.status ?? error?.statusCode ?? error?.status;
      const message = error?.data?.message || (isUpload && status === 403
        ? 'S3 upload completed, but the API blocked document registration (403 Forbidden).'
        : failure);
      if (isUpload) uploadError.value = message;
      else toast.error({ title: 'Error', message, position: 'topRight', layout: 2 });
      return false;
    }
  };

  const upload = (payload) => perform(() => uploadSource(payload), 'Uploaded', 'Could not confirm document registration. Refresh the library before retrying.', true);
  const reindex = (id) => perform(() => reindexSource(id), 'Queued', 'Re-index failed.');
  const archive = (id) => perform(() => archiveSource(id), 'Archived', 'Archive failed.');

  return { sources, kbReady, loading, loadError, uploadError, fetchAll, upload, reindex, archive };
});
