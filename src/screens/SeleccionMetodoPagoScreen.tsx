import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';

export type MetodoPagoId = 'tarjeta' | 'transferencia' | 'balance';

interface FacturaResumen {
  idFactura: string;
  monto: number;
  fechaVencimiento: string;
}

interface SeleccionMetodoPagoProps {
  factura: FacturaResumen;
  onBack: () => void;
  onHome: () => void;
  onContinuar: (metodo: MetodoPagoId, factura: FacturaResumen) => void;
}

const METODOS: {
  id: MetodoPagoId;
  titulo: string;
  renderIcon: (selected: boolean) => React.ReactNode;
}[] = [
  {
    id: 'tarjeta',
    titulo: 'Tarjeta de crédito o débito',
    renderIcon: () => (
      <Ionicons name="card" size={24} color="#155eef" />
    ),
  },
  {
    id: 'transferencia',
    titulo: 'Transferencia bancaria',
    renderIcon: () => (
      <MaterialCommunityIcons name="bank" size={24} color="#102c59" />
    ),
  },
  {
    id: 'balance',
    titulo: 'Balance ONERED',
    renderIcon: () => (
      <Ionicons name="wallet" size={24} color="#102c59" />
    ),
  },
];

export default function SeleccionMetodoPagoScreen({
  factura,
  onBack,
  onHome,
  onContinuar,
}: SeleccionMetodoPagoProps) {
  const [seleccionado, setSeleccionado] = useState<MetodoPagoId>('tarjeta');

  const montoFormateado = `RD$ ${Number(factura.monto || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#f4f7fb" />

      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.iconBtn} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={24} color="#102c59" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Pagar Factura</Text>

          <TouchableOpacity onPress={onHome} style={styles.iconBtn} activeOpacity={0.7}>
            <Ionicons name="home" size={22} color="#102c59" />
          </TouchableOpacity>
        </View>

        {/* Tarjeta Factura Pendiente */}
        <View style={styles.facturaCard}>
          <View style={styles.calendarBox}>
            <Ionicons name="calendar" size={34} color="#d9232e" />
          </View>

          <View style={styles.facturaInfo}>
            <Text style={styles.facturaLabel}>Factura Pendiente</Text>
            <Text style={styles.facturaMonto}>{montoFormateado}</Text>
            <Text style={styles.facturaVencimiento}>
              Vencimiento: {factura.fechaVencimiento}
            </Text>
          </View>
        </View>

        {/* Métodos de pago */}
        <Text style={styles.sectionTitle}>Métodos de pago</Text>

        <View style={styles.methodsList}>
          {METODOS.map((item) => {
            const isSelected = seleccionado === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.methodCard, isSelected && styles.methodCardSelected]}
                onPress={() => setSeleccionado(item.id)}
                activeOpacity={0.8}
              >
                <View style={styles.methodLeft}>
                  <View style={styles.methodIconWrap}>{item.renderIcon(isSelected)}</View>
                  <Text style={styles.methodText}>{item.titulo}</Text>
                </View>

                <View style={[styles.radioOuter, isSelected && styles.radioOuterSelected]}>
                  {isSelected && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Botón Continuar */}
        <TouchableOpacity
          style={styles.continueBtn}
          onPress={() => onContinuar(seleccionado, factura)}
          activeOpacity={0.88}
        >
          <Text style={styles.continueBtnText}>Continuar</Text>
          <Ionicons name="arrow-forward" size={20} color="#ffffff" />
        </TouchableOpacity>

        {/* Badge Pago seguro */}
        <View style={styles.securityBadge}>
          <Ionicons name="shield-checkmark" size={16} color="#155eef" />
          <Text style={styles.securityText}>Pago seguro y protegido</Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f4f7fb',
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  iconBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#102c59',
  },
  facturaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3dce0',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
    marginBottom: 26,
  },
  calendarBox: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#fff5f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  facturaInfo: {
    flex: 1,
  },
  facturaLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#102c59',
    marginBottom: 2,
  },
  facturaMonto: {
    fontSize: 26,
    fontWeight: '800',
    color: '#102c59',
    marginBottom: 4,
  },
  facturaVencimiento: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#102c59',
    marginBottom: 14,
  },
  methodsList: {
    gap: 12,
    marginBottom: 28,
  },
  methodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  methodCardSelected: {
    borderColor: '#155eef',
    backgroundColor: '#f8faff',
  },
  methodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  methodIconWrap: {
    width: 34,
    alignItems: 'center',
    marginRight: 12,
  },
  methodText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#102c59',
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: '#155eef',
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#155eef',
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#d9232e',
    borderRadius: 999,
    paddingVertical: 15,
    shadowColor: '#d9232e',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
    marginBottom: 16,
  },
  continueBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  securityBadge: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eef2f9',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  securityText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
});