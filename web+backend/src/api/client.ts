import axios, { AxiosError } from 'axios';
import type { ApiErrorResponse } from '../types';

export const TOKEN_STORAGE_KEY = 'vicia2_staff_token';
export const USER_STORAGE_KEY = 'vicia2_staff_user';

const rawApiUrl = import.meta.env.VITE_API_URL || '/api/v1';
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

export const USE_MOCK_API = String(import.meta.env.VITE_USE_MOCK || 'false').toLowerCase() === 'true';

/** Callback global que registra AuthContext para reaccionar a respuestas 401 */
let onUnauthorizedCallback: (() => void) | null = null;

export function registerUnauthorizedHandler(cb: (() => void) | null) {
  onUnauthorizedCallback = cb;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status;
    const isLoginRequest = error.config?.url?.includes('/auth/login');

    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      if (onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
    }

    return Promise.reject(error);
  },
);

/**
 * Extrae un mensaje amigable en español siguiendo el contrato { codigo, mensaje } de la API.
 */
export function getApiErrorMessage(error: unknown, fallback = 'Ha ocurrido un error inesperado.'): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const apiMsg = error.response?.data?.mensaje;
    if (apiMsg && typeof apiMsg === 'string') {
      return apiMsg;
    }
    if (error.code === 'ECONNABORTED') {
      return 'La petición ha tardado demasiado en responder. Comprueba la conexión con el servidor.';
    }
    if (!error.response) {
      return `No se pudo conectar con la API (${API_BASE_URL}). Verifica que el servidor esté encendido.`;
    }
    if (error.response.status === 401) {
      return 'Tu sesión ha expirado o las credenciales no son válidas.';
    }
    if (error.response.status === 403) {
      return 'No tienes permisos para realizar esta acción.';
    }
    if (error.response.status === 404) {
      return 'No se encontró el recurso solicitado.';
    }
    if (error.response.status >= 500) {
      return 'Error interno del servidor de Vicia2. Inténtalo de nuevo en unos instantes.';
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
