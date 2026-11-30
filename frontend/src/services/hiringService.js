import api from '../lib/axios';

export const getHirings = async (params) => {
  const { data } = await api.get('/hirings', { params });
  return data;
};

export const getHiring = async (id) => {
  const { data } = await api.get(`/hirings/${id}`);
  return data;
};

export const createHiring = async (payload) => {
  const { data } = await api.post('/hirings', payload);
  return data;
};

export const respondToHiring = async (id, accept) => {
  const { data } = await api.put(`/hirings/${id}/respond`, { accept });
  return data;
};

export const completeHiring = async (id) => {
  const { data } = await api.put(`/hirings/${id}/complete`);
  return data;
};

export const cancelHiring = async (id, reason) => {
  const { data } = await api.put(`/hirings/${id}/cancel`, { reason });
  return data;
};

export const updateHiringSharing = async (id, enabled) => {
  const { data } = await api.put(`/hirings/${id}/sharing`, { enabled });
  return data;
};

export const postHiringLocation = async (id, payload) => {
  const { data } = await api.put(`/hirings/${id}/location`, payload);
  return data;
};

export const getHiringLocation = async (id) => {
  const { data } = await api.get(`/hirings/${id}/location`);
  return data;
};
