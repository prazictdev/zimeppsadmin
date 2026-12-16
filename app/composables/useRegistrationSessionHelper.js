export const useRegistrationSessionHelper = () => {
  const client = useSanctumClient();
  const endpoint = '/api/v1/registration-sessions';

  return {
    list: () => client(endpoint, { method: 'GET' }),
    create: payload => client(endpoint, { method: 'POST', body: payload }),
    update: (id, payload) => client(`${endpoint}/${id}`, { method: 'PUT', body: payload }),
    remove: id => client(`${endpoint}/${id}`, { method: 'DELETE' }),
  };
};
