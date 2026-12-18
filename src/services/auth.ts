import * as SecureStore from 'expo-secure-store';
import { API_BASE_URL } from '../config/api';
import type { LoginCredentials } from '../screens/LoginScreen';

const SESSION_TOKEN_KEY = 'onered.auth.session-token';

export interface AuthSession {
  accessToken: string;
  clientId: string;
}

interface ApiResponse {
  exito?: unknown;
  mensaje?: unknown;
  token?: unknown;
  clientId?: unknown;
}

function assertSecureTransport() {
  const apiUrl = new URL(API_BASE_URL);
  const localHosts = ['localhost', '127.0.0.1', '[::1]'];
  const isDevLan = __DEV__ && apiUrl.protocol === 'http:';
  if (apiUrl.protocol !== 'https:' && !localHosts.includes(apiUrl.hostname) && !isDevLan) {
    throw new Error('El inicio de sesión requiere una URL HTTPS para proteger tu contraseña.');
  }
}

async function readApiResponse(response: Response): Promise<ApiResponse> {
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error('El servidor devolvió una respuesta inválida.');
  }

  if (!data || typeof data !== 'object') {
    throw new Error('El servidor devolvió una respuesta inválida.');
  }

  return data as ApiResponse;
}

function apiErrorMessage(data: ApiResponse, fallback: string) {
  return typeof data.mensaje === 'string' ? data.mensaje : fallback;
}

export async function login(credentials: LoginCredentials): Promise<AuthSession> {
  assertSecureTransport();
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const data = await readApiResponse(response);

  if (!response.ok || data.exito !== true) {
    throw new Error(apiErrorMessage(data, 'No se pudo iniciar sesión.'));
  }
  if (typeof data.token !== 'string' || typeof data.clientId !== 'string') {
    throw new Error('El servidor devolvió datos de sesión incompletos.');
  }

  const session = { accessToken: data.token, clientId: data.clientId };
  await SecureStore.setItemAsync(SESSION_TOKEN_KEY, session.accessToken);
  return session;
}

export async function restoreSession(): Promise<AuthSession | null> {
  const accessToken = await SecureStore.getItemAsync(SESSION_TOKEN_KEY);
  if (!accessToken) return null;

  assertSecureTransport();
  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const data = await readApiResponse(response);

  if (response.status === 401) {
    await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
    return null;
  }
  if (!response.ok || data.exito !== true || typeof data.clientId !== 'string') {
    throw new Error(apiErrorMessage(data, 'No se pudo verificar la sesión.'));
  }

  return { accessToken, clientId: data.clientId };
}

export async function logout(accessToken: string): Promise<void> {
  try {
    assertSecureTransport();
    const response = await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok && response.status !== 401) {
      throw new Error('El servidor no pudo invalidar la sesión.');
    }
  } finally {
    await SecureStore.deleteItemAsync(SESSION_TOKEN_KEY);
  }
}

export function getAuthHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}
