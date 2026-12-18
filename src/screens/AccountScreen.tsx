import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { API_BASE_URL } from '../config/api';

export interface AccountScreenProps {
  clientId: string;
  token?: string;
  apiBaseUrl?: string;
  clientName?: string;
  email?: string;
  idNumber?: string;
  phone?: string;
  address?: string;
  planName?: string;
  speed?: string;
  serviceStatus?: string;
  onBackHome: () => void;
}

interface AccountProfileState {
  clientId: string;
  clientName: string;
  email: string;
  idNumber: string;
  phone: string;
  address: string;
  planName: string;
  speed: string;
  serviceStatus: string;
}

function mapProfileResponse(rawData: any, fallback: AccountProfileState): AccountProfileState {
  const c = rawData?.cliente || rawData?.datos?.[0] || rawData || {};
  const servicio = Array.isArray(c.servicios) ? c.servicios[0] : {};
  const perfilTexto = String(c.planName || c.perfil || servicio?.perfil || '').trim();

  return {
    clientId: String(c.clientId ?? c.id ?? c.idcliente ?? fallback.clientId).trim(),
    clientName: String(c.clientName ?? c.nombre ?? '').trim() || fallback.clientName,
    email: String(c.email ?? c.correo ?? '').trim() || fallback.email,
    idNumber:
      String(c.idNumber ?? c.cedula ?? c.identificacion ?? '').trim() || fallback.idNumber,
    phone:
      String(c.phone ?? c.movil ?? c.telefono ?? '').trim() || fallback.phone,
    address:
      String(c.address ?? c.direccion_principal ?? servicio?.direccion ?? '').trim() ||
      fallback.address,
    planName: perfilTexto || fallback.planName,
    speed: String(c.speed ?? '').trim() || perfilTexto || fallback.speed,
    serviceStatus:
      String(c.serviceStatus ?? c.estado ?? '').trim() || fallback.serviceStatus,
  };
}

export default function AccountScreen({
  clientId,
  token,
  apiBaseUrl,
  clientName = 'Cliente OneRed',
  email = 'No registrado',
  idNumber = 'No registrada',
  phone = 'No registrado',
  address = 'Registrada en cuenta',
  planName = 'Plan Fibra / Internet Hogar',
  speed = 'Por confirmar',
  serviceStatus = 'Activo',
  onBackHome,
}: AccountScreenProps) {
  const [profile, setProfile] = useState<AccountProfileState>({
    clientId,
    clientName,
    email,
    idNumber,
    phone,
    address,
    planName,
    speed,
    serviceStatus,
  });
  const [loadingProfile, setLoadingProfile] = useState(false);

  useEffect(() => {
    setProfile({
      clientId,
      clientName,
      email,
      idNumber,
      phone,
      address,
      planName,
      speed,
      serviceStatus,
    });
  }, [
    clientId,
    clientName,
    email,
    idNumber,
    phone,
    address,
    planName,
    speed,
    serviceStatus,
  ]);

  useEffect(() => {
    if (!token) return;

    let isMounted = true;
    const baseUrl = String(
      apiBaseUrl ||
        API_BASE_URL ||
        process.env.EXPO_PUBLIC_API_URL ||
        'http://localhost:3001'
    ).replace(/\/+$/, '');

    setLoadingProfile(true);

    fetch(`${baseUrl}/api/client/profile`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (response) => {
        const text = await response.text();
        let data: any = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch {
          data = null;
        }
        if (!isMounted || !response.ok || !data?.exito || !data?.cliente) return;

        setProfile((prev) => mapProfileResponse(data, prev));
      })
      .catch(() => {})
      .finally(() => {
        if (isMounted) {
          setLoadingProfile(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [token, apiBaseUrl]);

  const currentClientId = profile.clientId || clientId;
  const currentClientName = profile.clientName || clientName;
  const currentEmail = profile.email || email;
  const currentIdNumber = profile.idNumber || idNumber;
  const currentPhone = profile.phone || phone;
  const currentAddress = profile.address || address;
  const currentPlanName = profile.planName || planName;
  const currentSpeed = profile.speed || speed;
  const currentServiceStatus = profile.serviceStatus || serviceStatus;

  const normalizedStatus = String(currentServiceStatus).trim().toLowerCase();
  const isActive =
    normalizedStatus.includes('activ') ||
    normalizedStatus.includes('online') ||
    normalizedStatus.includes('operativ');

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver al inicio"
          onPress={onBackHome}
          style={styles.headerButton}
          activeOpacity={0.8}
        >
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Mi cuenta</Text>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver al inicio"
          onPress={onBackHome}
          style={styles.headerButton}
          activeOpacity={0.8}
        >
          <View style={styles.miniHomeRoof} />
          <View style={styles.miniHomeBody} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <View style={styles.avatarHead} />
            <View style={styles.avatarShoulders} />
          </View>
          <View style={styles.profileTextWrap}>
            <Text style={styles.clientNameText} numberOfLines={2}>
              {currentClientName}
            </Text>
            <Text style={styles.clientIdText}>Cliente #{currentClientId}</Text>
          </View>
          {loadingProfile && <ActivityIndicator size="small" color="#155eef" />}
        </View>

        <Text style={styles.sectionTitle}>Datos del cliente</Text>
        <View style={styles.card}>
          <View style={styles.detailRow}>
            <Text style={styles.rowIcon}>✉</Text>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowLabel}>Correo electrónico</Text>
              <Text style={styles.rowValue}>{currentEmail}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.rowIcon}>🪪</Text>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowLabel}>Cédula</Text>
              <Text style={styles.rowValue}>{currentIdNumber}</Text>
            </View>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.rowIcon}>📞</Text>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowLabel}>Teléfono</Text>
              <Text style={styles.rowValue}>{currentPhone}</Text>
            </View>
          </View>

          <View style={[styles.detailRow, styles.lastRow]}>
            <Text style={styles.rowIcon}>📍</Text>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowLabel}>Dirección</Text>
              <Text style={styles.rowValue}>{currentAddress}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Plan contratado</Text>
        <View style={styles.card}>
          <View style={styles.planHeaderRow}>
            <View style={styles.wifiBadge}>
              <View style={styles.wifiArcOuter} />
              <View style={styles.wifiArcInner} />
              <View style={styles.wifiDot} />
            </View>

            <View style={styles.planInfoCol}>
              <Text style={styles.planNameText}>{currentPlanName}</Text>
              <Text style={styles.planSpeedText}>Velocidad: {currentSpeed}</Text>
            </View>

            <View
              style={[
                styles.statusPill,
                isActive ? styles.statusPillActive : styles.statusPillInactive,
              ]}
            >
              <Text
                style={[
                  styles.statusPillText,
                  isActive ? styles.statusTextActive : styles.statusTextInactive,
                ]}
              >
                {currentServiceStatus}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.serviceBanner,
              !isActive && styles.serviceBannerInactive,
            ]}
          >
            <View
              style={[
                styles.checkCircle,
                !isActive && styles.checkCircleInactive,
              ]}
            >
              <Text style={styles.checkMark}>{isActive ? '✓' : '!'}</Text>
            </View>
            <View style={styles.serviceBannerTextWrap}>
              <Text style={styles.serviceBannerTitle}>Estado del servicio</Text>
              <Text style={styles.serviceBannerDesc}>
                {isActive
                  ? 'Servicio activo y operativo'
                  : `Estado actual: ${currentServiceStatus}`}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.backHomeButton}
          onPress={onBackHome}
          activeOpacity={0.85}
        >
          <Text style={styles.backHomeButtonText}>⌂  Volver al inicio</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  topBar: {
    backgroundColor: '#235cb7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 14 : 22,
    paddingBottom: 18,
    borderBottomWidth: 3,
    borderBottomColor: '#155eef',
  },
  headerButton: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  backArrow: {
    color: '#ffffff',
    fontSize: 26,
    fontWeight: '900',
    lineHeight: 28,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
  },
  miniHomeRoof: {
    width: 0,
    height: 0,
    borderLeftWidth: 11,
    borderRightWidth: 11,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#ffffff',
  },
  miniHomeBody: {
    width: 14,
    height: 11,
    borderWidth: 2.2,
    borderTopWidth: 0,
    borderColor: '#ffffff',
    borderBottomLeftRadius: 2.5,
    borderBottomRightRadius: 2.5,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 28,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarHead: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#155eef',
    marginBottom: 3,
  },
  avatarShoulders: {
    width: 30,
    height: 13,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    backgroundColor: '#155eef',
  },
  profileTextWrap: {
    flex: 1,
  },
  clientNameText: {
    color: '#102c59',
    fontSize: 19,
    fontWeight: '800',
  },
  clientIdText: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  sectionTitle: {
    color: '#102c59',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#edf2f7',
    gap: 12,
  },
  lastRow: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  rowIcon: {
    fontSize: 17,
    marginTop: 1,
  },
  rowTextCol: {
    flex: 1,
  },
  rowLabel: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '600',
  },
  rowValue: {
    color: '#102c59',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  wifiBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wifiArcOuter: {
    width: 24,
    height: 12,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    borderWidth: 2.2,
    borderBottomWidth: 0,
    borderColor: '#155eef',
  },
  wifiArcInner: {
    width: 14,
    height: 7,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderWidth: 2.2,
    borderBottomWidth: 0,
    borderColor: '#155eef',
    marginTop: -7,
  },
  wifiDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#155eef',
    marginTop: 2,
  },
  planInfoCol: {
    flex: 1,
  },
  planNameText: {
    color: '#102c59',
    fontSize: 15,
    fontWeight: '800',
  },
  planSpeedText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 3,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusPillActive: {
    backgroundColor: '#dcfce7',
  },
  statusPillInactive: {
    backgroundColor: '#fee2e2',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  statusTextActive: {
    color: '#15803d',
  },
  statusTextInactive: {
    color: '#b91c1c',
  },
  serviceBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  serviceBannerInactive: {
    backgroundColor: '#fef2f2',
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleInactive: {
    backgroundColor: '#d9232e',
  },
  checkMark: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  serviceBannerTextWrap: {
    flex: 1,
  },
  serviceBannerTitle: {
    color: '#3c5e94',
    fontSize: 13,
    fontWeight: '800',
  },
  serviceBannerDesc: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  backHomeButton: {
    height: 52,
    borderRadius: 16,
    backgroundColor: '#155eef',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  backHomeButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
});