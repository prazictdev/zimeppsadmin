import { defineStore } from 'pinia';

export const useSupplierSectionStore = defineStore('suppliersection', () => {
  const items = ref([]);
  const loading = ref(false);
  const typesBySection = ref({});

  const {
    getSupplierSections,
    getSupplierSection,
    createSupplierSection,
    updateSupplierSection,
    deleteSupplierSection,
    getSupplierTypes,
    createSupplierType,
    updateSupplierType,
    deleteSupplierType,
  } = useSupplierSectionHelper();
  const toast = useToast();

  const fetchAll = async () => {
    loading.value = true;
    const { data, error } = await getSupplierSections();
    if (!error.value) {
      items.value = data.value?.data ?? [];
    } else {
      const msg = error.value?.data?.message || error.value?.message || 'Failed to fetch supplier sections.';
      toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 });
    }
    loading.value = false;
  };

  const findOne = async (id) => {
    const { data, error } = await getSupplierSection(id);
    if (!error.value) return data.value?.data ?? null;
    const msg = error.value?.data?.message || error.value?.message || 'Failed to fetch supplier section.';
    toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 });
    return null;
  };

  const create = async (payload) => {
    try {
      const { data: response, status, error } = await createSupplierSection(payload);
      const res = response?.value;
      if (status?.value && res?.status === true) {
        toast.success({ title: 'Section created', message: res.message, position: 'topRight', layout: 2 });
        await fetchAll();
      } else {
        const msg = error?.value?.data?.message || error?.value?.message || res?.message || 'Failed to create section';
        toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const update = async (id, payload) => {
    try {
      const { data: response, status, error } = await updateSupplierSection(id, payload);
      const res = response?.value;
      if (status?.value && res?.status === true) {
        toast.success({ title: 'Section updated', message: res.message, position: 'topRight', layout: 2 });
        await fetchAll();
      } else {
        const msg = error?.value?.data?.message || error?.value?.message || res?.message || 'Failed to update section';
        toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const remove = async (id) => {
    try {
      const { data: response, status, error } = await deleteSupplierSection(id);
      const res = response?.value;
      if (status?.value && res?.status === true) {
        toast.success({ title: 'Section deleted', message: res.message, position: 'topRight', layout: 2 });
        await fetchAll();
      } else {
        const msg = error?.value?.data?.message || error?.value?.message || 'Failed to delete section';
        toast.error({ title: 'Error', message: msg, position: 'topRight', layout: 2 });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const typeErrorMessage = (error, fallback) =>
    error?.value?.data?.errors?.name?.[0]
    || error?.value?.data?.message
    || error?.value?.message
    || fallback;

  const fetchTypes = async (sectionId) => {
    const { data, error } = await getSupplierTypes(sectionId);
    if (!error.value) {
      typesBySection.value[sectionId] = data.value?.data ?? [];
      return true;
    }

    toast.error({
      title: 'Error',
      message: typeErrorMessage(error, 'Failed to fetch supplier types.'),
      position: 'topRight',
      layout: 2,
    });
    return false;
  };

  const createType = async (sectionId, payload) => {
    const { data, status, error } = await createSupplierType(sectionId, payload);
    const response = data?.value;
    if (status?.value && response?.status === true) {
      toast.success({ title: 'Supplier type created', message: response.message, position: 'topRight', layout: 2 });
      await Promise.all([fetchTypes(sectionId), fetchAll()]);
      return true;
    }

    toast.error({ title: 'Error', message: typeErrorMessage(error, 'Failed to create supplier type.'), position: 'topRight', layout: 2 });
    return false;
  };

  const updateType = async (sectionId, typeId, payload) => {
    const { data, status, error } = await updateSupplierType(sectionId, typeId, payload);
    const response = data?.value;
    if (status?.value && response?.status === true) {
      toast.success({ title: 'Supplier type updated', message: response.message, position: 'topRight', layout: 2 });
      await Promise.all([fetchTypes(sectionId), fetchAll()]);
      return true;
    }

    toast.error({ title: 'Error', message: typeErrorMessage(error, 'Failed to update supplier type.'), position: 'topRight', layout: 2 });
    return false;
  };

  const removeType = async (sectionId, typeId) => {
    const { data, status, error } = await deleteSupplierType(sectionId, typeId);
    const response = data?.value;
    if (status?.value && response?.status === true) {
      toast.success({ title: 'Supplier type deleted', message: response.message, position: 'topRight', layout: 2 });
      await Promise.all([fetchTypes(sectionId), fetchAll()]);
      return true;
    }

    toast.error({ title: 'Error', message: typeErrorMessage(error, 'Failed to delete supplier type.'), position: 'topRight', layout: 2 });
    return false;
  };

  return {
    items,
    loading,
    typesBySection,
    fetchAll,
    findOne,
    create,
    update,
    remove,
    fetchTypes,
    createType,
    updateType,
    removeType,
  };
});
