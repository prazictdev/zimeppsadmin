export const useNsplIndex = (editions) => {
  const { getIndexStatuses, reindexEdition } = useNsplHelper();
  const toast = useToast();
  const statuses = ref({});
  const unavailable = ref(false);
  const submitting = reactive({});
  const ids = computed(() => editions().filter(item => item?.status === 'PUBLISHED').map(item => item.id));
  let timer;
  let version = 0;
  let active = false;

  async function refresh() {
    clearTimeout(timer);
    const request = ++version;
    const visible = ids.value;
    if (!active || !visible.length) return;

    try {
      const response = await getIndexStatuses(visible);
      if (request !== version) return;
      if (response?.status !== true || !Array.isArray(response.data)) throw new Error('Invalid NSPL status');
      const rows = Object.fromEntries(response.data.map(row => [row.external_edition_id, row]));
      if (visible.some(id => !rows[id]?.index_status)) throw new Error('Missing NSPL status');
      statuses.value = rows;
      unavailable.value = false;
    } catch {
      if (request !== version) return;
      statuses.value = {};
      unavailable.value = true;
    }

    const processing = Object.values(statuses.value).some(row => row.index_status === 'PROCESSING');
    timer = setTimeout(refresh, processing ? 5000 : 15000);
  }

  async function reindex(id) {
    if (!ids.value.includes(id) || submitting[id]) return;
    submitting[id] = true;
    try {
      const result = await reindexEdition(id);
      if (result?.status !== true) throw new Error('Unconfirmed NSPL request');
      toast.success({ title: 'Queued', message: result.message, position: 'topRight', layout: 2 });
      await refresh();
    } catch (error) {
      toast.error({ title: 'Error', message: error?.data?.message || 'Could not queue NSPL indexing.', position: 'topRight', layout: 2 });
    } finally {
      delete submitting[id];
    }
  }

  watch(ids, () => {
    statuses.value = {};
    unavailable.value = false;
    refresh();
  });
  onMounted(() => {
    active = true;
    refresh();
  });
  onBeforeUnmount(() => {
    active = false;
    version++;
    clearTimeout(timer);
  });

  return { statuses, unavailable, submitting, refresh, reindex };
};
