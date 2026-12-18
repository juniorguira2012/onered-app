const configuredApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_BASE_URL = (configuredApiUrl || 'http://172.25.202.133:3001').replace(/\/+$/, '');
