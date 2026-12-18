import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  PanResponder,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Notifications from 'expo-notifications';
import ConsultaScreen from './src/screens/ConsultaScreen';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import type { LoginCredentials, LoginResult } from './src/screens/LoginScreen';
import AccountScreen from './src/screens/AccountScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import MenuLateralDrawer, { RutaMenuId } from './src/components/MenuLateralDrawer';
import { login, logout, restoreSession } from './src/services/auth';
import type { AuthSession } from './src/services/auth';
import { fetchClientProfile } from './src/services/clientProfile';
import type { ClientProfile } from './src/services/clientProfile';
import { API_BASE_URL } from './src/config/api';

type TabName = 'home' | 'account' | 'invoices' | 'settings';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

function NavIcon({
  name,
  active,
}: {
  name: 'home' | 'account' | 'settings' | 'logout';
  active?: boolean;
}) {
  if (name === 'home') {
    const color = active ? '#d9232e' : '#102c59';
    return (
      <View style={styles.customIconWrap}>
        <View style={[styles.homeRoof, { borderBottomColor: color }]} />
        <View style={[styles.homeBase, { borderColor: color }]} />
      </View>
    );
  }

  if (name === 'settings') {
    const color = active ? '#d9232e' : '#102c59';
    return (
      <View style={styles.customIconWrap}>
        <View style={[styles.navGearRing, { borderColor: color }]}>
          <View style={[styles.navGearDot, { backgroundColor: color }]} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.customIconWrap}>
      <View style={styles.powerArc} />
      <View style={styles.powerStem} />
    </View>
  );
}

export default function App() {
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [clientProfile, setClientProfile] = useState<ClientProfile | null>(null);
  const [restoringSession, setRestoringSession] = useState(true);
  const [restoreError, setRestoreError] = useState('');
  const [activeScreen, setActiveScreen] = useState<TabName>('home');
  const [menuAbierto, setMenuAbierto] = useState(false);

  const handleLogout = useCallback(async () => {
    if (!authSession) return;

    const token = authSession.accessToken;
    setMenuAbierto(false);
    setAuthSession(null);
    setClientProfile(null);
    setActiveScreen('home');

    try {
      await logout(token);
    } catch {
      Alert.alert(
        'Sesión cerrada en este dispositivo',
        'No se pudo confirmar el cierre con el servidor. La sesión local fue eliminada.'
      );
    }
  }, [authSession]);

  const handleSelectMenuRuta = useCallback(
    (ruta: RutaMenuId) => {
      if (ruta === 'cerrar_sesion') {
        handleLogout();
        return;
      }

      if (ruta === 'ayuda') {
        Alert.alert('Ayuda y soporte', 'Comunícate con soporte técnico de ONERED RD.');
        return;
      }

      if (ruta === 'inicio') {
        setActiveScreen('home');
      } else if (ruta === 'mi_cuenta') {
        setActiveScreen('account');
      } else if (ruta === 'consultar_facturas' || ruta === 'pagar_factura') {
        setActiveScreen('invoices');
      } else if (ruta === 'configuracion') {
        setActiveScreen('settings');
      }
    },
    [handleLogout]
  );

  const edgeSwipeResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) =>
        !menuAbierto &&
        evt.nativeEvent.pageX < 28 &&
        gestureState.dx > 16 &&
        Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx > 50 || gestureState.vx > 0.4) {
          setMenuAbierto(true);
        }
      },
    })
  ).current;

  useEffect(() => {
    let active = true;
    restoreSession()
      .then((session) => {
        if (active) setAuthSession(session);
      })
      .catch((error: unknown) => {
        if (active) {
          setRestoreError(
            error instanceof Error ? error.message : 'No se pudo verificar la sesión guardada.'
          );
        }
      })
      .finally(() => {
        if (active) setRestoringSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authSession) {
      setClientProfile(null);
      return;
    }

    let active = true;
    fetchClientProfile(authSession.accessToken, authSession.clientId)
      .then((profile) => {
        if (active) setClientProfile(profile);
      })
      .catch((err: unknown) => {
        if (active && err instanceof Error && err.message === 'SESSION_EXPIRED') {
          handleLogout();
        }
      });

    return () => {
      active = false;
    };
  }, [authSession, handleLogout]);

  const handleLogin = async (credentials: LoginCredentials): Promise<LoginResult> => {
    try {
      const session = await login(credentials);
      setAuthSession(session);
      setRestoreError('');
      setActiveScreen('home');
      return { success: true };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'No se pudo iniciar sesión.',
      };
    }
  };

  if (restoringSession) {
    return (
      <SafeAreaView style={styles.restoreContainer}>
        <ActivityIndicator size="large" color="#102c59" />
        <Text style={styles.restoreText}>Verificando tu sesión...</Text>
      </SafeAreaView>
    );
  }

  if (!authSession) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        initialMessage={restoreError || undefined}
      />
    );
  }

  const isHomeTabActive =
    activeScreen === 'home' || activeScreen === 'account' || activeScreen === 'invoices';
  const isSettingsTabActive = activeScreen === 'settings';

  const rutaMenuActiva: RutaMenuId =
    activeScreen === 'account'
      ? 'mi_cuenta'
      : activeScreen === 'invoices'
      ? 'consultar_facturas'
      : activeScreen === 'settings'
      ? 'configuracion'
      : 'inicio';

  return (
    <SafeAreaView style={styles.container} {...edgeSwipeResponder.panHandlers}>
      <View style={[styles.screen, activeScreen !== 'home' && styles.hiddenScreen]}>
        <HomeScreen
          clientName={clientProfile?.firstName || clientProfile?.fullName || 'Cliente'}
          clientId={authSession.clientId}
          email={clientProfile?.email}
          phone={clientProfile?.phone}
          planName={clientProfile?.planName}
          onAbrirMenu={() => setMenuAbierto(true)}
          onAbrirCuenta={() => setActiveScreen('account')}
          onConsultarFacturas={() => setActiveScreen('invoices')}
          onPagarFactura={() => setActiveScreen('invoices')}
          onAbrirConfiguracion={() => setActiveScreen('settings')}
        />
      </View>

      <View style={[styles.screen, activeScreen !== 'account' && styles.hiddenScreen]}>
        <AccountScreen
          clientId={authSession.clientId}
          token={authSession.accessToken}
          clientName={clientProfile?.fullName}
          email={(clientProfile as any)?.email || (clientProfile as any)?.correo}
          idNumber={
            (clientProfile as any)?.idNumber ||
            (clientProfile as any)?.cedula ||
            (clientProfile as any)?.identificacion
          }
          phone={
            (clientProfile as any)?.phone ||
            (clientProfile as any)?.movil ||
            (clientProfile as any)?.telefono
          }
          address={clientProfile?.address}
          planName={clientProfile?.planName}
          speed={(clientProfile as any)?.speed || clientProfile?.planName}
          serviceStatus={clientProfile?.serviceStatus}
          onBackHome={() => setActiveScreen('home')}
        />
      </View>

      <View style={[styles.screen, activeScreen !== 'invoices' && styles.hiddenScreen]}>
        <ConsultaScreen
          accessToken={authSession.accessToken}
          clientId={authSession.clientId}
          onSessionExpired={handleLogout}
          onBackHome={() => setActiveScreen('home')}
        />
      </View>

      <View style={[styles.screen, activeScreen !== 'settings' && styles.hiddenScreen]}>
        <SettingsScreen
          clientId={authSession.clientId}
          token={authSession.accessToken}
          apiBaseUrl={API_BASE_URL}
          nombreUsuario={clientProfile?.fullName}
          subtituloUsuario={clientProfile?.email}
          onHome={() => setActiveScreen('home')}
          onBack={() => setActiveScreen('home')}
        />
      </View>
     

      <View style={styles.navigation}>
        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityState={{ selected: isHomeTabActive }}
          style={[styles.navigationItem, isHomeTabActive && styles.activeNavigationItem]}
          onPress={() => setActiveScreen('home')}
          activeOpacity={0.8}
        >
          <View style={styles.navCenterStack}>
            <NavIcon name="home" active={isHomeTabActive} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={[styles.navigationLabel, isHomeTabActive && styles.activeLabel]}
            >
              Inicio
            </Text>
            {isHomeTabActive && <View style={styles.activeIndicator} />}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="tab"
          accessibilityState={{ selected: isSettingsTabActive }}
          style={[styles.navigationItem, isSettingsTabActive && styles.activeNavigationItem]}
          onPress={() => setActiveScreen('settings')}
          activeOpacity={0.8}
        >
          <View style={styles.navCenterStack}>
            <NavIcon name="settings" active={isSettingsTabActive} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={[styles.navigationLabel, isSettingsTabActive && styles.activeLabel]}
            >
              Configuración
            </Text>
            {isSettingsTabActive && <View style={styles.activeIndicator} />}
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.navigationItem}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <View style={styles.navCenterStack}>
            <NavIcon name="logout" />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
              style={styles.logoutLabel}
            >
              Salir
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      <MenuLateralDrawer
        visible={menuAbierto}
        rutaActiva={rutaMenuActiva}
        nombreCliente={clientProfile?.fullName || clientProfile?.firstName || 'Cliente'}
        clienteId={authSession.clientId}
        onClose={() => setMenuAbierto(false)}
        onSelectRuta={handleSelectMenuRuta}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  restoreContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f7fb',
  },
  restoreText: {
    color: '#64748b',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  screen: {
    flex: 1,
  },
  hiddenScreen: {
    display: 'none',
  },
  navigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 22,
    marginHorizontal: 12,
    marginTop: 6,
    marginBottom: 10,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  navigationItem: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 4,
    borderRadius: 16,
  },
  activeNavigationItem: {
    backgroundColor: '#fff1f2',
  },
  navCenterStack: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customIconWrap: {
    width: 24,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  homeRoof: {
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderBottomWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    marginBottom: -1,
  },
  homeBase: {
    width: 12,
    height: 9,
    borderWidth: 2,
    borderTopWidth: 0,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  navGearRing: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navGearDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  powerArc: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#102c59',
    borderTopColor: 'transparent',
  },
  powerStem: {
    position: 'absolute',
    top: 2,
    width: 2,
    height: 8,
    borderRadius: 1,
    backgroundColor: '#102c59',
  },
  navigationLabel: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  activeLabel: {
    color: '#d9232e',
    fontWeight: '800',
  },
  activeIndicator: {
    width: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: '#d9232e',
    marginTop: 3,
  },
  logoutLabel: {
    color: '#102c59',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
});