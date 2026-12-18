import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ChatwootSoporteModal from '../components/ChatwootSoporteModal';
import { Ionicons } from '@expo/vector-icons';

export interface HomeScreenProps {
  clientName?: string;
  clientId?: string;
  email?: string;
  phone?: string;
  planName?: string;
  onConsultarFacturas: () => void;
  onAbrirCuenta?: () => void;
  onPagarFactura?: () => void;
  onSoporteAyuda?: () => void;
  onAbrirConfiguracion?: () => void;
  onAbrirMenu?: () => void;
}

interface MensajeChat {
  id: string;
  autor: 'usuario' | 'soporte';
  texto: string;
}

function CardIcon({
  type,
}: {
  type: 'account' | 'invoices' | 'pay' | 'support' | 'settings';
}) {
  if (type === 'account') {
    return (
      <View style={[styles.iconCircle, styles.blueCircle]}>
        <View style={styles.accountHead} />
        <View style={styles.accountBody} />
      </View>
    );
  }

  if (type === 'invoices') {
    return (
      <View style={[styles.iconCircle, styles.navyCircle]}>
        <View style={styles.docSheet}>
          <View style={styles.docLine} />
          <View style={styles.docLine} />
          <View style={[styles.docLine, styles.docLineShort]} />
        </View>
      </View>
    );
  }

  if (type === 'pay') {
    return (
      <View style={[styles.iconCircle, styles.redCircle]}>
        <View style={styles.payBadge}>
          <Text style={styles.paySymbol}>$</Text>
        </View>
      </View>
    );
  }

  if (type === 'support') {
    return (
      <View style={[styles.iconCircle, styles.blueCircle]}>
        <Ionicons name="headset" size={24} color="#ffffff" />
      </View>
    );
  }

  return (
    <View style={[styles.iconCircle, styles.navyCircle]}>
      <View style={styles.gearOuter}>
        <View style={styles.gearInner} />
      </View>
    </View>
  );
}

export default function HomeScreen({
  clientName = 'Cliente',
  clientId,
  email,
  phone,
  planName,
  onConsultarFacturas,
  onAbrirCuenta,
  onPagarFactura,
  onSoporteAyuda,
  onAbrirConfiguracion,
  onAbrirMenu,
}: HomeScreenProps) {
  const entranceAnim = useRef(new Animated.Value(0)).current;
  const [soporteModalVisible, setSoporteModalVisible] = useState(false);
  const [mensajeChat, setMensajeChat] = useState('');
  const [mensajesSoporte, setMensajesSoporte] = useState<MensajeChat[]>([
    {
      id: 'welcome-1',
      autor: 'soporte',
      texto:
        'Hola, bienvenido a Soporte y Ayuda de ONERED. ¿En qué podemos asistirte hoy con tu servicio o facturación?',
    },
  ]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(entranceAnim, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.spring(entranceAnim, {
        toValue: 1,
        friction: 8,
        tension: 55,
        useNativeDriver: true,
      }),
    ]).start();
  }, [entranceAnim]);

  const animatedStyle = {
    opacity: entranceAnim,
    transform: [
      {
        translateY: entranceAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [16, 0],
        }),
      },
    ],
  };

  const handleCuenta = onAbrirCuenta || onConsultarFacturas;
  const handlePagar = onPagarFactura || onConsultarFacturas;

  const handleSoportePress = () => {
    if (onSoporteAyuda) {
      onSoporteAyuda();
      return;
    }
    setSoporteModalVisible(true);
  };

  const handleEnviarMensaje = () => {
    const texto = mensajeChat.trim();
    if (!texto) return;

    const nuevoMensaje: MensajeChat = {
      id: `u-${Date.now()}`,
      autor: 'usuario',
      texto,
    };

    const respuestaSoporte: MensajeChat = {
      id: `s-${Date.now() + 1}`,
      autor: 'soporte',
      texto: `Recibimos tu mensaje${
        clientId ? ` (Cliente #${clientId})` : ''
      } sobre "${texto}". Un agente de ONERED te responderá en breve.`,
    };

    setMensajesSoporte((prev) => [...prev, nuevoMensaje, respuestaSoporte]);
    setMensajeChat('');
  };

  return (
    <>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topHero}>
          <View style={styles.heroSoftCircleRight} />
          <View style={styles.heroSoftCircleLeft} />

          {onAbrirMenu && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Abrir menú lateral"
              onPress={onAbrirMenu}
              style={styles.menuBtn}
              activeOpacity={0.8}
            >
              <Text style={styles.menuBtnText}>☰</Text>
            </TouchableOpacity>
          )}

          <View style={styles.brandBlock}>
            <Image
              source={require('../../assets/logo-onered1.png')}
              style={styles.brandLogo}
              resizeMode="contain"
              accessibilityLabel="Logo OneRed"
            />

            <View style={styles.greetingBlock}>
              <Text style={styles.greeting}>¡Hola, {clientName}!</Text>
              <Text style={styles.welcomeSubtitle}>Bienvenido a tu espacio ONERED</Text>
            </View>
          </View>

          <View style={styles.redCurveAccent} />
          <View style={styles.whiteCurveCut} />
        </View>

        <Animated.View style={[styles.cardsSection, animatedStyle]}>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.card}
            onPress={handleCuenta}
            activeOpacity={0.85}
          >
            <CardIcon type="account" />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>Mi cuenta</Text>
              <Text style={styles.cardDesc}>Consulta tus datos y estado del servicio</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.card}
            onPress={onConsultarFacturas}
            activeOpacity={0.85}
          >
            <CardIcon type="invoices" />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>Consultar facturas</Text>
              <Text style={styles.cardDesc}>Revisa tu historial de facturas</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.card}
            onPress={handlePagar}
            activeOpacity={0.85}
          >
            <CardIcon type="pay" />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>Pagar factura</Text>
              <Text style={styles.cardDesc}>Realiza tu pago de forma segura</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.card}
            onPress={handleSoportePress}
            activeOpacity={0.85}
          >
            <CardIcon type="support" />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>Soporte y Ayuda</Text>
              <Text style={styles.cardDesc}>Chatea con soporte o recibe asistencia</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            style={styles.card}
            onPress={onAbrirConfiguracion}
            activeOpacity={0.85}
          >
            <CardIcon type="settings" />
            <View style={styles.cardBody}>
              <Text style={styles.cardTitle}>Configuración</Text>
              <Text style={styles.cardDesc}>Administra tus preferencias</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>

      <ChatwootSoporteModal
        visible={soporteModalVisible}
        onClose={() => setSoporteModalVisible(false)}
        clientId={clientId}
        clientName={clientName}
        email={email}
        phone={phone}
        planName={planName}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  content: {
    paddingBottom: 24,
  },
  topHero: {
    backgroundColor: '#dbeafe',
    paddingTop: 38,
    paddingHorizontal: 22,
    paddingBottom: 42,
    overflow: 'hidden',
    position: 'relative',
    borderBottomWidth: 1,
    borderBottomColor: '#bfdbfe',
  },
  menuBtn: {
    alignSelf: 'flex-start',
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    zIndex: 2,
    shadowColor: '#071936',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 5,
  },
  menuBtnText: {
    color: '#102c59',
    fontSize: 24,
    fontWeight: '900',
    lineHeight: 26,
  },
  heroSoftCircleRight: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    top: -45,
    right: -55,
  },
  heroSoftCircleLeft: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(21, 94, 239, 0.10)',
    bottom: 8,
    left: -50,
  },
  brandBlock: {
    marginTop: 4,
  },
  brandLogo: {
    width: 250,
    height: 92,
    alignSelf: 'center',
    marginBottom: 14,
  },
  greetingBlock: {
    marginTop: 4,
    marginBottom: 8,
  },
  greeting: {
    color: '#102c59',
    fontSize: 23,
    fontWeight: '900',
  },
  welcomeSubtitle: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  redCurveAccent: {
    position: 'absolute',
    left: -30,
    right: -30,
    bottom: 4,
    height: 24,
    backgroundColor: '#739cd1',
    borderTopLeftRadius: 180,
    borderTopRightRadius: 120,
    transform: [{ rotate: '-3deg' }],
  },
  whiteCurveCut: {
    position: 'absolute',
    left: -40,
    right: -40,
    bottom: -18,
    height: 30,
    backgroundColor: '#f5f7fb',
    borderTopLeftRadius: 140,
    borderTopRightRadius: 220,
    transform: [{ rotate: '2deg' }],
  },
  cardsSection: {
    paddingHorizontal: 18,
    paddingTop: 14,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 14,
    borderWidth: 1,
    borderColor: '#e5ebf3',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
    elevation: 3,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blueCircle: {
    backgroundColor: '#155eef',
  },
  navyCircle: {
    backgroundColor: '#102c59',
  },
  redCircle: {
    backgroundColor: '#d9232e',
  },
  accountHead: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#ffffff',
    marginBottom: 2,
  },
  accountBody: {
    width: 21,
    height: 9,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    backgroundColor: '#ffffff',
  },
  docSheet: {
    width: 18,
    height: 22,
    borderRadius: 3,
    borderWidth: 1.8,
    borderColor: '#ffffff',
    paddingHorizontal: 3,
    justifyContent: 'center',
    gap: 3,
  },
  docLine: {
    height: 1.8,
    backgroundColor: '#ffffff',
    borderRadius: 1,
  },
  docLineShort: {
    width: 8,
  },
  payBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.8,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  paySymbol: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    lineHeight: 15,
  },
  gearOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 3.5,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gearInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ffffff',
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    color: '#102c59',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 2,
  },
  cardDesc: {
    color: '#64748b',
    fontSize: 12,
    lineHeight: 17,
  },
  chevron: {
    color: '#102c59',
    fontSize: 24,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 25, 54, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 20,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#102c59',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 12,
  },
  chatBox: {
    maxHeight: 260,
    marginBottom: 12,
  },
  bubble: {
    padding: 12,
    borderRadius: 14,
    marginBottom: 8,
    maxWidth: '88%',
  },
  bubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: '#155eef',
  },
  bubbleSupport: {
    alignSelf: 'flex-start',
    backgroundColor: '#eef4fc',
  },
  bubbleText: {
    fontSize: 13,
    lineHeight: 19,
  },
  bubbleTextUser: {
    color: '#ffffff',
    fontWeight: '600',
  },
  bubbleTextSupport: {
    color: '#102c59',
    fontWeight: '500',
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chatInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#111827',
    backgroundColor: '#f8fafc',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#155eef',
    alignItems: 'center',
    justifyContent: 'center',
  },
});