const API_BASE_URL = import.meta.env.VITE_B6_API_BASE_URL
  || import.meta.env.VITE_API_BASE_URL
  || 'http://localhost:5000/api/v1';

export async function b6ApiFetch(path, options = {}) {
  const token = localStorage.getItem('token')
    || localStorage.getItem('admin_token')
    || sessionStorage.getItem('b8-token')
    || sessionStorage.getItem('b8-teacher-token');
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(`Server mengirim respons yang tidak valid (HTTP ${response.status}).`);
  }

  if (!response.ok || result.success === false) {
    throw new Error(result.message || `Permintaan gagal (HTTP ${response.status}).`);
  }

  return result.data;
}
