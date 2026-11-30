const apiUrl = import.meta.env.VITE_API_URL || '';
const assetOrigin = /^https?:\/\//.test(apiUrl) ? apiUrl.replace(/\/api\/?$/, '') : '';

export const assetUrl = (path) => (
  typeof path === 'string' && path.startsWith('/uploads/') ? `${assetOrigin}${path}` : path
);

export default assetUrl;
