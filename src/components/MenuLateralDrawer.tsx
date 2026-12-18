import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  PanResponder,
  Dimensions,
  Image,
  ImageSourcePropType,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

export type RutaMenuId =
  | 'inicio'
  | 'mi_cuenta'
  | 'consultar_facturas'
  | 'pagar_factura'
  | 'configuracion'
  | 'ayuda'
  | 'cerrar_sesion';

interface MenuLateralDrawerProps {
  visible: boolean;
  rutaActiva?: RutaMenuId;
  nombreCliente?: string;
  clienteId?: string;
  logoSource?: ImageSourcePropType;
  onClose: () => void;
  onSelectRuta: (ruta: RutaMenuId) => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const DRAWER_WIDTH = Math.min(Math.round(SCREEN_WIDTH * 0.78), 320);

const ITEMS_MENU: {
  id: RutaMenuId;
  label: string;
  renderIcon: (active: boolean) => React.ReactNode;
  isDanger?: boolean;
}[] = [
  {
    id: 'inicio',
    label: 'Inicio',
    renderIcon: (active) => (
      <Ionicons name="home" size={22} color={active ? '#155eef' : '#102c59'} />
    ),
  },
  {
    id: 'mi_cuenta',
    label: 'Mi cuenta',
    renderIcon: () => <Ionicons name="person" size={22} color="#102c59" />,
  },
  {
    id: 'consultar_facturas',
    label: 'Consultar facturas',
    renderIcon: () => (
      <Ionicons name="document-text-outline" size={22} color="#102c59" />
    ),
  },
  {
    id: 'pagar_factura',
    label: 'Pagar factura',
    renderIcon: () => <Ionicons name="card-outline" size={22} color="#102c59" />,
  },
  {
    id: 'configuracion',
    label: 'Configuración',
    renderIcon: () => <Ionicons name="settings" size={22} color="#102c59" />,
  },
  {
    id: 'ayuda',
    label: 'Ayuda',
    renderIcon: () => <Ionicons name="help-circle" size={23} color="#102c59" />,
  },
  {
    id: 'cerrar_sesion',
    label: 'Cerrar sesión',
    renderIcon: () => (
      <MaterialCommunityIcons name="logout" size={22} color="#d9232e" />
    ),
    isDanger: true,
  },
];

export default function MenuLateralDrawer({
  visible,
  rutaActiva = 'inicio',
  nombreCliente = 'Juan Pérez García',
  clienteId = '1020',
  logoSource,
  onClose,
  onSelectRuta,
}: MenuLateralDrawerProps) {
  const translateX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: 0,
          duration: 240,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 240,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateX, {
          toValue: -DRAWER_WIDTH,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, translateX, backdropOpacity]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 10 && Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
      onPanResponderMove: (_, gestureState) => {
        const nextX = Math.min(0, Math.max(-DRAWER_WIDTH, gestureState.dx));
        translateX.setValue(nextX);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dx < -70 || gestureState.vx < -0.5) {
          onClose();
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  if (!visible) return null;

  return (
    <View style={styles.overlayRoot} pointerEvents="box-none">
      {/* Fondo oscurecido: tocar fuera del panel cierra el menú */}
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          activeOpacity={1}
        />
      </Animated.View>

      {/* Botón X superior derecho */}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Cerrar menú"
        onPress={onClose}
        style={styles.closeTopBtn}
        activeOpacity={0.8}
      >
        <Ionicons name="close" size={30} color="#ffffff" />
      </TouchableOpacity>

      {/* Panel deslizable izquierdo */}
      <Animated.View
        style={[styles.drawerPanel, { width: DRAWER_WIDTH, transform: [{ translateX }] }]}
        {...panResponder.panHandlers}
      >
        {/* Cabecera azul con logo y perfil */}
        <View style={styles.topHeader}>
          {logoSource ? (
            <Image source={logoSource} style={styles.logoImg} resizeMode="contain" />
          ) : (
            <View style={styles.brandBox}>
              <View style={styles.logoRing} />
              <Text style={styles.brandName}>ONERED</Text>
              <Text style={styles.brandSub}>Siempre conectados</Text>
            </View>
          )}

          <View style={styles.userRow}>
            <View style={styles.avatarCircle}>
              <Ionicons name="person" size={30} color="#1046a0" />
            </View>
            <View style={styles.userMeta}>
              <Text style={styles.userName} numberOfLines={1}>
                {nombreCliente}
              </Text>
              <Text style={styles.userCode}>Cliente #{clienteId}</Text>
            </View>
          </View>
        </View>

        {/* Opciones del menú */}
        <View style={styles.itemsContainer}>
          {ITEMS_MENU.map((item) => {
            const isActive = item.id === rutaActiva && !item.isDanger;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.menuRow, isActive && styles.menuRowActive]}
                onPress={() => {
                  onClose();
                  onSelectRuta(item.id);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.iconWrap}>{item.renderIcon(isActive)}</View>
                <Text
                  style={[
                    styles.menuText,
                    isActive && styles.menuTextActive,
                    item.isDanger && styles.menuTextDanger,
                  ]}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Remate inferior con curvas y marca */}
        <View style={styles.bottomFooter}>
          <View style={styles.blueWave} />
          <View style={styles.redWave} />
          <View style={styles.footerContent}>
            <Text style={styles.footerBrand}>ONERED RD</Text>
            <Text style={styles.footerTagline}>Siempre conectados</Text>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 999,
  elevation: 30,
},
backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(7, 25, 54, 0.55)',
    zIndex: 1,
  },
  closeTopBtn: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 44,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  drawerPanel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#ffffff',
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
    justifyContent: 'space-between',
    shadowColor: '#071936',
    shadowOffset: { width: 6, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    zIndex: 3,
    elevation: 31,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  menuText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#102c59',
  },
  topHeader: {
    backgroundColor: '#25457a',
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 14 : 46,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  logoImg: {
    width: 170,
    height: 54,
    alignSelf: 'center',
    marginBottom: 14,
  },
  brandBox: {
    alignItems: 'center',
    marginBottom: 14,
  },
  logoRing: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 6,
    borderColor: '#155eef',
    marginBottom: 4,
  },
  brandName: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1,
  },
  brandSub: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '600',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userMeta: {
    flex: 1,
  },
  userName: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  userCode: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  itemsContainer: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 14,
    gap: 4,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  menuRowActive: {
    backgroundColor: '#dcebfa',
  },
  iconWrap: {
    width: 34,
    alignItems: 'center',
    marginRight: 10,
  },
  menuText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#102c59',
  },
  menuTextActive: {
    color: '#102c59',
    fontWeight: '800',
  },
  menuTextDanger: {
    color: '#d9232e',
  },
  bottomFooter: {
    height: 82,
    backgroundColor: '#163971',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingBottom: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  blueWave: {
    position: 'absolute',
    left: -40,
    top: -18,
    width: 240,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#668bd5',
    transform: [{ rotate: '-8deg' }],
  },
  redWave: {
    position: 'absolute',
    right: -30,
    top: -22,
    width: 220,
    height: 46,
    borderRadius: 24,
    backgroundColor: '#4598e1',
    transform: [{ rotate: '10deg' }],
  },
  footerContent: {
    alignItems: 'flex-end',
    zIndex: 2,
  },
  footerBrand: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  footerTagline: {
    color: '#e2e8f0',
    fontSize: 10,
    fontWeight: '600',
  },
});