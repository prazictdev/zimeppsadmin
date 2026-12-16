import { defineStore } from 'pinia';

export const useRegistrationSessionStore = defineStore('registrationsessions', () => {
  const items = ref([]);
  const loading = ref(false);
  const api = useRegistrationSessionHelper();

  async function fetchAll() {
    loading.value = true;
    try {
      const response = await api.list();
      items.value = response?.data ?? [];
    } finally {
      loading.value = false;
    }
  }

  return { items, loading, fetchAll, api };
});
