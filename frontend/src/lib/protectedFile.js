import toast from 'react-hot-toast';
import api from './axios';

const showFileError = (error) => {
  const status = error.response?.status;
  if (status === 401) toast.error('Please log in to view this document');
  else if (status === 403) toast.error('You are not allowed to view this document');
  else if (status === 404) toast.error('Certificate document not found');
  else toast.error(error.response?.data?.message || 'Unable to load the document');
};

export const fetchProtectedFile = async (url) => {
  try {
    const apiPath = String(url || '').startsWith('/api/') ? String(url).slice(4) : url;
    const response = await api.get(apiPath, { responseType: 'blob' });
    const blob = response.data;
    const type = blob.type || response.headers?.['content-type'] || 'application/octet-stream';
    return { blob, blobUrl: URL.createObjectURL(blob), type };
  } catch (error) {
    showFileError(error);
    throw error;
  }
};

export const openProtectedFile = async (url) => {
  const tab = typeof window !== 'undefined' ? window.open('', '_blank', 'noopener,noreferrer') : null;
  try {
    const { blobUrl } = await fetchProtectedFile(url);
    if (tab) tab.location = blobUrl;
    else window.open(blobUrl, '_blank', 'noopener,noreferrer');
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    return blobUrl;
  } catch (error) {
    tab?.close();
    throw error;
  }
};
