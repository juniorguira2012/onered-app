import { API_BASE_URL } from '../config/api';
import { getAuthHeaders } from './auth';

export interface ClientProfile {
  clientId: string;
  fullName: string;
  firstName: string;
  email: string;
  idNumber: string;
  phone: string;
  planName: string;
  speed: string;
  serviceStatus: string;
  address: string;
}

function pickFirstString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }
  return '';
}

export async function fetchClientProfile(
  accessToken: string,
  clientId: string
): Promise<ClientProfile> {
  const response = await fetch(
    `${API_BASE_URL}/api/client/profile?clientId=${encodeURIComponent(clientId)}`,
    {
      headers: {
        ...getAuthHeaders(accessToken),
      },
    }
  );

  if (response.status === 401) {
    throw new Error('SESSION_EXPIRED');
  }

  const payload = await response.json();
  const raw = (payload?.data || payload?.cliente || payload || {}) as Record<string, unknown>;

  const fullName =
    pickFirstString(raw.clientName, raw.nombre, raw.nombre_completo, raw.name, raw.cliente) ||
    `Cliente #${clientId}`;
  const firstName = fullName.split(/\s+/)[0] || fullName;
  const planName =
    pickFirstString(raw.planName, raw.plan, raw.plan_nombre, raw.servicio, raw.tarifa) ||
    'Plan contratado';

  return {
    clientId: pickFirstString(raw.clientId, raw.id_cliente, raw.id) || clientId,
    fullName,
    firstName,
    email: pickFirstString(raw.email, raw.correo) || 'No registrado',
    idNumber:
      pickFirstString(raw.idNumber, raw.cedula, raw.identificacion) || 'No registrada',
    phone:
      pickFirstString(raw.phone, raw.movil, raw.telefono) || 'No registrado',
    planName,
    speed: pickFirstString(raw.speed, raw.velocidad) || planName,
    serviceStatus:
      pickFirstString(raw.serviceStatus, raw.estado, raw.estado_servicio, raw.status) ||
      'Activo',
    address:
      pickFirstString(raw.address, raw.direccion, raw.domicilio) ||
      'Registrada en cuenta',
  };
}