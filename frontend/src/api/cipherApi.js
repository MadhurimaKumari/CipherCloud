import { apiClient, extractApiError } from './client';

export async function fetchHealth() {
  try {
    const response = await apiClient.get('/api/health');
    return response.data;
  } catch (error) {
    if (error.response?.data) {
      return error.response.data;
    }
    throw new Error(await extractApiError(error, 'Health check failed.'));
  }
}

export async function fetchDashboardStats() {
  try {
    const response = await apiClient.get('/api/dashboard/stats');
    return response.data.data;
  } catch (error) {
    throw new Error(await extractApiError(error, 'Failed to load dashboard statistics.'));
  }
}

export async function uploadAndEncryptFile(file, onUploadProgress) {
  try {
    const formData = new FormData();
    formData.append('file', file);

    const response = await apiClient.post('/api/files/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(percent);
        }
      },
    });

    return response.data.data;
  } catch (error) {
    throw new Error(await extractApiError(error, 'Failed to upload and encrypt file.'));
  }
}

export async function fetchFiles(filters = {}) {
  try {
    const params = {};
    if (filters.search) params.search = filters.search;
    if (filters.type && filters.type !== 'ALL') params.type = filters.type;
    if (filters.status && filters.status !== 'ALL') params.status = filters.status;

    const response = await apiClient.get('/api/files', { params });
    return response.data.data;
  } catch (error) {
    throw new Error(await extractApiError(error, 'Failed to load encrypted files.'));
  }
}

export async function fetchFileById(id) {
  try {
    const response = await apiClient.get(`/api/files/${id}`);
    return response.data.data;
  } catch (error) {
    throw new Error(await extractApiError(error, 'Failed to load file metadata.'));
  }
}

export async function decryptAndDownloadFile(id, fallbackFilename = 'decrypted-file') {
  try {
    const response = await apiClient.post(
      `/api/files/${id}/decrypt`,
      {},
      { responseType: 'blob' }
    );

    const headerFilename = response.headers['x-original-filename'];
    const filename = headerFilename ? decodeURIComponent(headerFilename) : fallbackFilename;
    const decryptionDurationMs = Number(response.headers['x-decryption-duration-ms'] || 0);
    const algorithm = response.headers['x-cipher-algorithm'] || 'AES-256-GCM';
    const authTagVerified = response.headers['x-auth-tag-verified'] === 'true';

    return {
      blob: response.data,
      filename,
      decryptionDurationMs,
      algorithm,
      authTagVerified,
    };
  } catch (error) {
    throw new Error(await extractApiError(error, 'File decryption failed.'));
  }
}

export async function deleteEncryptedFile(id) {
  try {
    const response = await apiClient.delete(`/api/files/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(await extractApiError(error, 'Failed to delete encrypted file.'));
  }
}

export async function fetchActivities(filters = {}) {
  try {
    const params = {};
    if (filters.operationType && filters.operationType !== 'ALL') {
      params.operation_type = filters.operationType;
    }
    if (filters.status && filters.status !== 'ALL') {
      params.status = filters.status;
    }
    if (filters.search) {
      params.search = filters.search;
    }
    if (filters.limit) {
      params.limit = filters.limit;
    }

    const response = await apiClient.get('/api/activities', { params });
    return response.data.data;
  } catch (error) {
    throw new Error(await extractApiError(error, 'Failed to fetch activity history.'));
  }
}
