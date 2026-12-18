import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PagoAzulModal from '../screens/PagoAzulModal';

interface ConsultaRapidaModalProps {
  visible: boolean;
  apiBaseUrl: string;
  initialClientId?: string;
  onClose: () => void;
}

type TipoBusquedaRapida = 'id' | 'cedula';

function formatRD(amount: unknown): string {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'RD$ 0.00';
  return `RD$ ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function esFacturaAnulada(fac: any): boolean {
  if (!fac) return false;
  if (fac.anulada === true || fac.esAnulada === true) return true;

  const estado = String(
    fac.estado ?? fac.status ?? fac.estado_texto ?? fac.estado_num ?? ''
  )
    .trim()
    .toLowerCase();

  return ['anulad', 'void', 'cancel', 'nula', 'nulo'].some((marca) =>
    estado.includes(marca)
  );
}

export default function ConsultaRapidaModal({
  visible,
  apiBaseUrl,
  initialClientId = '',
  onClose,
}: ConsultaRapidaModalProps) {
  const [tipoBusqueda, setTipoBusqueda] = useState<TipoBusquedaRapida>('id');
  const [valorBusqueda, setValorBusqueda] = useState(initialClientId);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [clienteData, setClienteData] = useState<any>(null);
  const [facturasPendientes, setFacturasPendientes] = useState<any[]>([]);
  const [pagoActivo, setPagoActivo] = useState<{
    idFactura: string;
    idsLista: string[];
    monto: number;
    concepto: string;
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setTipoBusqueda('id');
      setValorBusqueda(initialClientId);
      setErrorMsg('');
      setClienteData(null);
      setFacturasPendientes([]);
    }
  }, [visible, initialClientId]);

  const pendientesReales = facturasPendientes.filter((f: any) => !esFacturaAnulada(f));

  const totalPendienteReal = pendientesReales.reduce(
    (acc: number, f: any) => acc + Number(f.monto ?? f.total ?? 0),
    0
  );

  const handleConsultar = async () => {
    setErrorMsg('');
    const cleanValor = valorBusqueda.trim();

    if (!cleanValor) {
      setErrorMsg(
        tipoBusqueda === 'id'
          ? 'Ingresa un ID de cliente válido.'
          : 'Ingresa una cédula, RNC o pasaporte válido.'
      );
      return;
    }

    if (tipoBusqueda === 'id' && !/^\d+$/.test(cleanValor.replace(/\D/g, ''))) {
      setErrorMsg('Ingresa un ID de cliente numérico válido.');
      return;
    }

    const baseUrl = String(apiBaseUrl || '').replace(/\/+$/, '');
    setLoading(true);
    setClienteData(null);
    setFacturasPendientes([]);

    try {
      const res = await fetch(`${baseUrl}/api/public/facturas/consultar`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          tipo: tipoBusqueda,
          valor: cleanValor,
          clientId: cleanValor,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.exito) {
        setErrorMsg(data?.mensaje || 'No se encontraron registros.');
        return;
      }

      setClienteData(data.cliente);
      setFacturasPendientes(data.facturasPendientes || []);
    } catch {
      setErrorMsg('No se pudo conectar con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  const iniciarPagoTotal = () => {
    if (!clienteData || !pendientesReales.length || totalPendienteReal <= 0) return;
    const idsLista = pendientesReales.map((f: any) => String(f.idFactura ?? f.id));
    setPagoActivo({
      idFactura: idsLista.join('-'),
      idsLista,
      monto: totalPendienteReal,
      concepto: `Pago Rápido Balance Total (${idsLista.length} facturas)`,
    });
  };

  const iniciarPagoIndividual = (fac: any) => {
    if (esFacturaAnulada(fac)) {
      Alert.alert(
        'Factura anulada',
        'Esta factura fue anulada y no genera deuda ni permite pagos.'
      );
      return;
    }

    const idFac = String(fac.idFactura ?? fac.id ?? '');
    if (!idFac) return;

    setPagoActivo({
      idFactura: idFac,
      idsLista: [idFac],
      monto: Number(fac.monto ?? fac.total ?? 0),
      concepto: `Pago Rápido Factura #${idFac}`,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Consulta y Pago Rápido</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeIconBtn}>
              <Ionicons name="close" size={24} color="#102c59" />
            </TouchableOpacity>
          </View>

          <Text style={styles.subtitle}>
            Consulta tu balance pendiente y paga al instante por ID de cliente o Cédula / Pasaporte.
          </Text>

          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggleBtn, tipoBusqueda === 'id' && styles.toggleBtnActive]}
              onPress={() => {
                setTipoBusqueda('id');
                setValorBusqueda('');
                setErrorMsg('');
              }}
              disabled={loading}
            >
              <Text
                style={[styles.toggleText, tipoBusqueda === 'id' && styles.toggleTextActive]}
              >
                ID de cliente
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.toggleBtn, tipoBusqueda === 'cedula' && styles.toggleBtnActive]}
              onPress={() => {
                setTipoBusqueda('cedula');
                setValorBusqueda('');
                setErrorMsg('');
              }}
              disabled={loading}
            >
              <Text
                style={[
                  styles.toggleText,
                  tipoBusqueda === 'cedula' && styles.toggleTextActive,
                ]}
              >
                Cédula, Pasaporte, RNC
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.searchRow}>
            <TextInput
              style={styles.input}
              placeholder={
                tipoBusqueda === 'id' ? '250' : '001-0000000-0 o A1234567'
              }
              placeholderTextColor="#64748b"
              keyboardType={tipoBusqueda === 'id' ? 'number-pad' : 'default'}
              autoCapitalize={tipoBusqueda === 'cedula' ? 'characters' : 'none'}
              autoCorrect={false}
              value={valorBusqueda}
              onChangeText={(val) => {
                setValorBusqueda(val);
                if (errorMsg) setErrorMsg('');
              }}
              returnKeyType="search"
              onSubmitEditing={handleConsultar}
              editable={!loading}
            />
            <TouchableOpacity
              style={[styles.searchBtn, loading && styles.disabledBtn]}
              onPress={handleConsultar}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.searchBtnText}>Buscar</Text>
              )}
            </TouchableOpacity>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          {clienteData && (
            <ScrollView style={styles.resultScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.summaryBox}>
                <View>
                  <Text style={styles.clientName}>{clienteData.nombre}</Text>
                  <Text style={styles.clientSub}>
                    Cliente #{clienteData.id} · {clienteData.estado}
                  </Text>
                </View>

                <View style={styles.balanceRow}>
                  <View>
                    <Text style={styles.balanceLabel}>Total Pendiente</Text>
                    <Text style={styles.balanceAmount}>{formatRD(totalPendienteReal)}</Text>
                  </View>

                  {totalPendienteReal > 0 ? (
                    <TouchableOpacity style={styles.payTotalBtn} onPress={iniciarPagoTotal}>
                      <Text style={styles.payTotalText}>Pagar todo</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.alDiaBadge}>
                      <Text style={styles.alDiaText}>Al día</Text>
                    </View>
                  )}
                </View>
              </View>

              {pendientesReales.map((fac: any, idx: number) => {
                const idFac = String(fac.idFactura ?? fac.id ?? idx);
                return (
                  <View key={idFac} style={styles.invoiceItem}>
                    <View>
                      <Text style={styles.invoiceTitle}>Factura #{idFac}</Text>
                      <Text style={styles.invoiceDate}>
                        Vence: {fac.fechaVencimiento || fac.vencimiento || 'N/A'}
                      </Text>
                    </View>
                    <View style={styles.invoiceRight}>
                      <Text style={styles.invoiceMonto}>
                        {formatRD(fac.monto ?? fac.total)}
                      </Text>
                      <TouchableOpacity
                        style={styles.paySingleBtn}
                        onPress={() => iniciarPagoIndividual(fac)}
                      >
                        <Text style={styles.paySingleText}>Pagar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}

          <TouchableOpacity style={styles.backBtn} onPress={onClose}>
            <Text style={styles.backBtnText}>Volver al inicio de sesión</Text>
          </TouchableOpacity>
        </View>
      </View>

      <PagoAzulModal
        visible={!!pagoActivo}
        cliente={clienteData}
        pago={pagoActivo}
        isPublic={true}
        onCerrar={() => setPagoActivo(null)}
        onPagoCompletado={async () => {
          setPagoActivo(null);
          Alert.alert('Pago exitoso', 'Tu pago ha sido aplicado correctamente.');
          await handleConsultar();
        }}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(7, 25, 54, 0.6)',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 20,
    maxHeight: '85%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#102c59',
  },
  closeIconBtn: {
    padding: 4,
  },
  subtitle: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 12,
  },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 9,
    alignItems: 'center',
  },
  toggleBtnActive: {
    backgroundColor: '#155eef',
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  toggleTextActive: {
    color: '#ffffff',
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#111827',
    backgroundColor: '#f8fafc',
  },
  searchBtn: {
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#155eef',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 15,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  errorText: {
    color: '#b42318',
    fontSize: 13,
    marginTop: 10,
  },
  resultScroll: {
    marginTop: 14,
    maxHeight: 320,
  },
  summaryBox: {
    backgroundColor: '#f0f5ff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#bfdbfe',
    marginBottom: 12,
  },
  clientName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#102c59',
  },
  clientSub: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#dbeafe',
  },
  balanceLabel: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
  },
  balanceAmount: {
    fontSize: 20,
    fontWeight: '900',
    color: '#102c59',
  },
  payTotalBtn: {
    backgroundColor: '#d9232e',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  payTotalText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 14,
  },
  alDiaBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  alDiaText: {
    color: '#15803d',
    fontWeight: '800',
    fontSize: 13,
  },
  invoiceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  invoiceTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#102c59',
  },
  invoiceDate: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  invoiceRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  invoiceMonto: {
    fontSize: 14,
    fontWeight: '800',
    color: '#102c59',
  },
  paySingleBtn: {
    backgroundColor: '#155eef',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  paySingleText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  backBtn: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 8,
  },
  backBtnText: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '600',
  },
});