import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageSourcePropType,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { API_BASE_URL } from '../config/api';

interface ConfiguracionScreenProps {
  clientId?: string;
  token?: string;
  apiBaseUrl?: string;
  nombreUsuario?: string;
  subtituloUsuario?: string;
  notificacionesActivasInicial?: boolean;
  logoSource?: ImageSourcePropType;
  onBack?: () => void;
  onHome?: () => void;
  onCambiarContrasena?: () => void;
  onActualizarDatos?: () => void;
  onToggleNotificaciones?: (enabled: boolean) => void;
  onAcercaDe?: () => void;
  onSessionExpired?: () => void;
}

interface PerfilConfigState {
  nombre: string;
  subtitulo: string;
}

function normalizarPerfilConfig(
  rawData: any,
  fallbackNombre: string,
  fallbackSubtitulo: string
): PerfilConfigState {
  const c = rawData?.cliente || rawData?.datos?.[0] || rawData || {};
  const nombre =
    String(c.clientName ?? c.nombre ?? c.nombre_completo ?? '').trim() ||
    fallbackNombre;
  const correo = String(c.email ?? c.correo ?? '').trim();
  const telefono = String(c.phone ?? c.movil ?? c.telefono ?? '').trim();
  const subtitulo = correo || telefono || fallbackSubtitulo;

  return { nombre, subtitulo };
}

export default function ConfiguracionScreen({
  clientId,
  token,
  apiBaseUrl,
  nombreUsuario = 'Cliente OneRed',
  subtituloUsuario = 'Cuenta activa',
  notificacionesActivasInicial = true,
  logoSource,
  onBack,
  onHome,
  onCambiarContrasena,
  onActualizarDatos,
  onToggleNotificaciones,
  onAcercaDe,
  onSessionExpired,
}: ConfiguracionScreenProps) {
  const [perfil, setPerfil] = useState<PerfilConfigState>({
    nombre: nombreUsuario,
    subtitulo: subtituloUsuario,
  });
  const [cargandoPerfil, setCargandoPerfil] = useState(false);

  const [notificacionesActivas, setNotificacionesActivas] = useState(
    notificacionesActivasInicial
  );
  const [solicitandoPermiso, setSolicitandoPermiso] = useState(false);

  // Modal cambiar contraseña
  const [modalPasswordVisible, setModalPasswordVisible] = useState(false);
  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNueva, setPasswordNueva] = useState('');
  const [passwordConfirmar, setPasswordConfirmar] = useState('');
  const [guardandoPassword, setGuardandoPassword] = useState(false);

  // Modal acerca de ONERED
  const [modalAcercaVisible, setModalAcercaVisible] = useState(false);

  const resolvedBaseUrl = String(
    apiBaseUrl ||
      API_BASE_URL ||
      process.env.EXPO_PUBLIC_API_URL ||
      'http://localhost:3001'
  ).replace(/\/+$/, '');

  useEffect(() => {
    setPerfil({
      nombre: nombreUsuario,
      subtitulo: subtituloUsuario,
    });
  }, [nombreUsuario, subtituloUsuario]);

  useEffect(() => {
    if (!token) return;

    let activo = true;
    setCargandoPerfil(true);

    const query = clientId
      ? `?clientId=${encodeURIComponent(String(clientId))}`
      : '';

    fetch(`${resolvedBaseUrl}/api/client/profile${query}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (res) => {
        const texto = await res.text();
        let data: any = null;
        try {
          data = texto ? JSON.parse(texto) : null;
        } catch {
          data = null;
        }
        if (!activo || !res.ok || !data) return;

        setPerfil((prev) =>
          normalizarPerfilConfig(data, prev.nombre, prev.subtitulo)
        );
      })
      .catch(() => {})
      .finally(() => {
        if (activo) setCargandoPerfil(false);
      });

    return () => {
      activo = false;
    };
  }, [token, clientId, resolvedBaseUrl]);

  const irAInicio = () => {
    if (onHome) {
      onHome();
      return;
    }
    onBack?.();
  };

  const handleSwitchNotificaciones = async (value: boolean) => {
    if (!value) {
      setNotificacionesActivas(false);
      onToggleNotificaciones?.(false);
      return;
    }

    setSolicitandoPermiso(true);
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Notificaciones ONERED',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#155eef',
        });
      }

      const permisosActuales = await Notifications.getPermissionsAsync();
      let estadoFinal = permisosActuales.status;

      if (estadoFinal !== 'granted') {
        const solicitud = await Notifications.requestPermissionsAsync();
        estadoFinal = solicitud.status;
      }

      const concedido = estadoFinal === 'granted';
      setNotificacionesActivas(concedido);
      onToggleNotificaciones?.(concedido);

      if (!concedido) {
        Alert.alert(
          'Permiso de notificaciones',
          'Android no concedió el permiso. Puedes habilitarlo en Ajustes > Aplicaciones > Notificaciones.'
        );
      }
    } catch {
      setNotificacionesActivas(false);
      Alert.alert(
        'Notificaciones',
        'No se pudo solicitar el permiso de notificaciones en este dispositivo.'
      );
    } finally {
      setSolicitandoPermiso(false);
    }
  };

  const handleAbrirCambiarPassword = () => {
    if (onCambiarContrasena) {
      onCambiarContrasena();
      return;
    }
    setPasswordActual('');
    setPasswordNueva('');
    setPasswordConfirmar('');
    setModalPasswordVisible(true);
  };

  const handleGuardarPassword = async () => {
    const actual = passwordActual.trim();
    const nueva = passwordNueva.trim();
    const confirmar = passwordConfirmar.trim();

    if (!actual || !nueva || !confirmar) {
      Alert.alert(
        'Campos requeridos',
        'Completa la contraseña actual, la nueva contraseña y su confirmación.'
      );
      return;
    }
    if (nueva.length < 6) {
      Alert.alert(
        'Contraseña corta',
        'La nueva contraseña debe tener al menos 6 caracteres.'
      );
      return;
    }
    if (nueva !== confirmar) {
      Alert.alert(
        'No coinciden',
        'La nueva contraseña y su confirmación no coinciden.'
      );
      return;
    }
    if (actual === nueva) {
      Alert.alert(
        'Sin cambios',
        'La nueva contraseña debe ser distinta a la actual.'
      );
      return;
    }
    if (!token) {
      Alert.alert(
        'Sesión requerida',
        'No se encontró una sesión activa para cambiar la contraseña.'
      );
      return;
    }

    setGuardandoPassword(true);
    try {
      const res = await fetch(`${resolvedBaseUrl}/api/auth/change-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: passwordActual,
          newPassword: nueva,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401 && /sesi[oó]n|token|venc/i.test(String(data?.mensaje || ''))) {
        setModalPasswordVisible(false);
        onSessionExpired?.();
        return;
      }

      if (!res.ok || data?.exito === false) {
        Alert.alert(
          'No se pudo actualizar',
          data?.mensaje || 'Verifica tu contraseña actual e inténtalo de nuevo.'
        );
        return;
      }

      setModalPasswordVisible(false);
      setPasswordActual('');
      setPasswordNueva('');
      setPasswordConfirmar('');
      Alert.alert('Contraseña actualizada', data?.mensaje || 'Tu contraseña se actualizó correctamente.');
    } catch {
      Alert.alert(
        'Error de red',
        'No se pudo conectar con el servidor para cambiar la contraseña.'
      );
    } finally {
      setGuardandoPassword(false);
    }
  };

  const handleAbrirAcercaDe = () => {
    if (onAcercaDe) {
      onAcercaDe();
      return;
    }
    setModalAcercaVisible(true);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver al inicio"
          onPress={irAInicio}
          style={styles.headerBtn}
          activeOpacity={0.75}
        >
          <Ionicons name="arrow-back" size={24} color="#102c59" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Configuración</Text>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Ir al inicio"
          onPress={irAInicio}
          style={styles.headerBtn}
          activeOpacity={0.75}
        >
          <Ionicons name="home" size={22} color="#102c59" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person" size={40} color="#0c56c9" />
          </View>
          <View style={styles.profileTextCol}>
            <Text style={styles.profileName} numberOfLines={1}>
              {perfil.nombre}
            </Text>
            <Text style={styles.profileEmail} numberOfLines={1}>
              {perfil.subtitulo}
            </Text>
          </View>
          {cargandoPerfil && <ActivityIndicator size="small" color="#155eef" />}
        </View>

        <View style={styles.menuList}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={handleAbrirCambiarPassword}
            activeOpacity={0.8}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="lock-closed" size={22} color="#102c59" style={styles.menuIcon} />
              <Text style={styles.menuLabel}>Cambiar contraseña</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#102c59" />
          </TouchableOpacity>

          {onActualizarDatos && (
            <TouchableOpacity
              style={styles.menuItem}
              onPress={onActualizarDatos}
              activeOpacity={0.8}
            >
              <View style={styles.menuLeft}>
                <Feather name="edit-2" size={21} color="#102c59" style={styles.menuIcon} />
                <Text style={styles.menuLabel}>Actualizar datos</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#102c59" />
            </TouchableOpacity>
          )}

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <Ionicons name="notifications" size={22} color="#102c59" style={styles.menuIcon} />
              <Text style={styles.menuLabel}>Notificaciones</Text>
            </View>
            {solicitandoPermiso ? (
              <ActivityIndicator size="small" color="#155eef" />
            ) : (
              <Switch
                value={notificacionesActivas}
                onValueChange={handleSwitchNotificaciones}
                trackColor={{ false: '#cbd5e1', true: '#155eef' }}
                thumbColor="#ffffff"
                ios_backgroundColor="#cbd5e1"
              />
            )}
          </View>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={handleAbrirAcercaDe}
            activeOpacity={0.8}
          >
            <View style={styles.menuLeft}>
              <Ionicons
                name="information-circle"
                size={23}
                color="#102c59"
                style={styles.menuIcon}
              />
              <Text style={styles.menuLabel}>Acerca de ONERED</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#102c59" />
          </TouchableOpacity>
        </View>

        <View style={styles.brandBanner}>
          {logoSource ? (
            <Image source={logoSource} style={styles.brandLogoImage} resizeMode="contain" />
          ) : (
            <View style={styles.brandFallbackRow}>
              <View style={styles.brandRing} />
              <View>
                <Text style={styles.brandTitle}>ONERED RD</Text>
                <Text style={styles.brandTagline}>Siempre conectados</Text>
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={modalPasswordVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalPasswordVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Cambiar contraseña</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Contraseña actual"
              placeholderTextColor="#64748b"
              secureTextEntry
              value={passwordActual}
              onChangeText={setPasswordActual}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Nueva contraseña"
              placeholderTextColor="#64748b"
              secureTextEntry
              value={passwordNueva}
              onChangeText={setPasswordNueva}
            />
            <TextInput
              style={styles.modalInput}
              placeholder="Confirmar nueva contraseña"
              placeholderTextColor="#64748b"
              secureTextEntry
              value={passwordConfirmar}
              onChangeText={setPasswordConfirmar}
            />

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleGuardarPassword}
              disabled={guardandoPassword}
            >
              {guardandoPassword ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.primaryBtnText}>Guardar contraseña</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={() => setModalPasswordVisible(false)}
            >
              <Text style={styles.cancelBtnText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={modalAcercaVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalAcercaVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Acerca de ONERED</Text>
              <TouchableOpacity onPress={() => setModalAcercaVisible(false)}>
                <Ionicons name="close" size={24} color="#102c59" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.aboutScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.aboutHeading}>¿Quiénes somos?</Text>
              <Text style={styles.aboutParagraph}>
                ONERED es una empresa de telecomunicaciones dedicada a la prestación de servicios
                de acceso a Internet para satisfacer las necesidades de nuestros clientes, llevando
                conectividad mediante fibra óptica y radioenlaces de la más alta calidad del mercado.
              </Text>
              <Text style={styles.aboutParagraph}>
                Somos una empresa que labora en un ambiente familiar, logrando así que nuestros
                usuarios y colaboradores se sientan parte de la familia ONERED.
              </Text>

              <Text style={styles.aboutHeading}>Misión</Text>
              <Text style={styles.aboutParagraph}>
                Brindar soluciones tecnológicas e innovadoras, enfocadas a satisfacer las
                necesidades de nuestros clientes a través de un equipo humano especializado, y el uso
                de equipos de alta calidad que garanticen la estabilidad y confianza a los más altos
                estándares.
              </Text>

              <Text style={styles.aboutHeading}>Visión</Text>
              <Text style={styles.aboutParagraph}>
                Ser el proveedor de servicios de internet de mayor calidad y estabilidad,
                garantizando así confianza en los usuarios de nuestra red, de tal modo que nuestros
                servicios llenen todas las expectativas de los clientes.
              </Text>

              <Text style={styles.aboutHeading}>Valores</Text>
              <Text style={styles.aboutParagraph}>
                Integridad (actuamos conforme a las leyes), Innovación (vanguardia tecnológica),
                Flexibilidad (adaptación a las necesidades) y Compromiso con nuestros clientes y
                colaboradores.
              </Text>
            </ScrollView>

            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => setModalAcercaVisible(false)}
            >
              <Text style={styles.primaryBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f8fc',
  },
  header: {
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#102c59',
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 28,
    gap: 14,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eef4fc',
    borderRadius: 20,
    padding: 16,
    gap: 14,
  },
  avatarCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileTextCol: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#102c59',
  },
  profileEmail: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
    marginTop: 2,
  },
  menuList: {
    gap: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e6eef8',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuIcon: {
    width: 30,
    marginRight: 10,
  },
  menuLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#102c59',
  },
  brandBanner: {
    marginTop: 6,
    backgroundColor: '#e6effa',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogoImage: {
    width: 220,
    height: 58,
  },
  brandFallbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 6,
    borderColor: '#155eef',
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#102c59',
    letterSpacing: 0.5,
  },
  brandTagline: {
    fontSize: 12,
    fontWeight: '600',
    color: '#102c59',
    marginTop: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 25, 54, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#102c59',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#f8fafc',
    marginBottom: 10,
  },
  primaryBtn: {
    backgroundColor: '#155eef',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 6,
  },
  cancelBtnText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
  aboutScroll: {
    maxHeight: 360,
    marginBottom: 8,
  },
  aboutHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#155eef',
    marginTop: 10,
    marginBottom: 4,
  },
  aboutParagraph: {
    fontSize: 13,
    lineHeight: 20,
    color: '#1e293b',
    marginBottom: 6,
  },
});