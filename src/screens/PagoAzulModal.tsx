import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar,
} from 'react-native';
import { WebView, WebViewNavigation } from 'react-native-webview';
import { API_BASE_URL } from '../config/api';

interface PagoAzulModalProps {
  visible: boolean;
  cliente: any;
  pago: {
    idFactura: string;
    idsLista: string[];
    monto: number;
    concepto: string;
  } | null;
  accessToken?: string;
  isPublic?: boolean;
  onCerrar: () => void;
  onPagoCompletado: () => void;
  onSessionExpired?: () => void;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export default function PagoAzulModal({
  visible,
  cliente,
  pago,
  accessToken,
  isPublic = false,
  onCerrar,
  onPagoCompletado,
  onSessionExpired,
}: PagoAzulModalProps) {
  const webViewRef = useRef<WebView>(null);
  const confirmandoRef = useRef(false);

  const [cargandoCheckout, setCargandoCheckout] = useState(false);
  const [confirmandoPago, setConfirmandoPago] = useState(false);
  const [checkoutHtml, setCheckoutHtml] = useState<string | null>(null);

  const pagoId = pago?.idFactura ?? '';
  const pagoMonto = pago?.monto ?? 0;
  const pagoConcepto = pago?.concepto ?? '';
  const pagoIdsLista = pago?.idsLista ?? [];
  const clienteId = String(cliente?.id ?? cliente?.clientId ?? '').trim();

  useEffect(() => {
    if (!visible || !pagoId || !clienteId || pagoMonto <= 0) {
      setCheckoutHtml(null);
      confirmandoRef.current = false;
      return;
    }

    if (!isPublic && !accessToken) {
      setCheckoutHtml(null);
      return;
    }

    let cancelado = false;
    confirmandoRef.current = false;

    const checkoutUrl = isPublic
      ? `${API_BASE_URL}/api/public/pagos/crear-checkout`
      : `${API_BASE_URL}/api/pagos/crear-checkout`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (!isPublic && accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    (async () => {
      setCargandoCheckout(true);
      setCheckoutHtml(null);

      try {
        const res = await fetch(checkoutUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            idFactura: pagoId,
            idsFacturas: pagoIdsLista,
            monto: pagoMonto,
            clienteId,
            planNombre: pagoConcepto,
          }),
        });

        const data = await res.json();
        if (cancelado) return;

        if (!isPublic && res.status === 401) {
          onSessionExpired?.();
          onCerrar();
          return;
        }

        if (!data.exito || !data.targetUrl || !data.formData) {
          Alert.alert('Error de pago', data.mensaje || 'No se pudo iniciar la pasarela.');
          onCerrar();
          return;
        }

        const inputsHtml = Object.keys(data.formData)
          .map(
            (key) =>
              `<input type="hidden" name="${escapeHtml(key)}" value="${escapeHtml(
                data.formData[key]
              )}" />`
          )
          .join('\n');

        const html = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            </head>
            <body onload="document.getElementById('azulForm').submit();">
              <p style="font-family: sans-serif; text-align: center; margin-top: 48px; color: #102c59; font-weight: 600;">
                Redirigiendo a pasarela segura Azul...
              </p>
              <form id="azulForm" method="POST" action="${escapeHtml(data.targetUrl)}">
                ${inputsHtml}
              </form>
            </body>
          </html>
        `;

        setCheckoutHtml(html);
      } catch {
        if (!cancelado) {
          Alert.alert('Conexión', 'No se pudo conectar con el servidor de pagos.');
          onCerrar();
        }
      } finally {
        if (!cancelado) {
          setCargandoCheckout(false);
        }
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [visible, pagoId, pagoMonto, pagoConcepto, clienteId, accessToken, isPublic]);

  const extraerParametrosUrl = (url: string) => {
    const queryPart = url.split('?')[1] || '';
    const params = new URLSearchParams(queryPart);
    return {
      azulOrderId:
        params.get('OrderNumber') || params.get('orderId') || params.get('order') || undefined,
      authorizationCode:
        params.get('AuthorizationCode') ||
        params.get('authCode') ||
        params.get('Authorization') ||
        undefined,
      isoCode: params.get('IsoCode') || params.get('ResponseCode') || undefined,
    };
  };

  const handleNavigationChange = async (navState: WebViewNavigation) => {
    const url = navState.url || '';
    if (!url || confirmandoRef.current) return;

    const esAprobado =
      url.includes('/pago-completado') || url.includes('pago-aprobado') || url.includes('approved');
    const esRechazado =
      url.includes('/pago-rechazado') || url.includes('declined') || url.includes('rechazado');
    const esCancelado =
      url.includes('/pago-cancelado') || url.includes('cancelado') || url.includes('/cancel');

    const confirmUrl = isPublic
      ? `${API_BASE_URL}/api/public/pagos/confirmar-mikrowisp`
      : `${API_BASE_URL}/api/pagos/confirmar-mikrowisp`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (!isPublic && accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    if (esAprobado) {
      confirmandoRef.current = true;
      setConfirmandoPago(true);

      const extra = extraerParametrosUrl(url);

      try {
        const res = await fetch(confirmUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            idFactura: pagoId,
            idCliente: clienteId,
            monto: pagoMonto,
            azulOrderId: extra.azulOrderId,
            authorizationCode: extra.authorizationCode,
          }),
        });

        const data = await res.json();

        if (!isPublic && res.status === 401) {
          onSessionExpired?.();
          onCerrar();
          return;
        }

        if (data.exito) {
          Alert.alert('Pago completado', data.mensaje || 'Pago aplicado en MikroWisp.');
          onPagoCompletado();
        } else {
          Alert.alert(
            'Revisión de pago',
            data.mensaje || 'El pago se procesó, pero falta confirmar en el sistema.'
          );
          onCerrar();
        }
      } catch {
        Alert.alert('Error al confirmar', 'No se pudo confirmar el pago con el servidor.');
        onCerrar();
      } finally {
        setConfirmandoPago(false);
      }
    } else if (esRechazado) {
      confirmandoRef.current = true;
      Alert.alert('Pago rechazado', 'La transacción fue rechazada por la entidad bancaria.');
      onCerrar();
    } else if (esCancelado) {
      confirmandoRef.current = true;
      Alert.alert('Pago cancelado', 'Cancelaste la operación en la pasarela.');
      onCerrar();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Pago con Tarjeta</Text>
            {!!pagoConcepto && (
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {pagoConcepto}
              </Text>
            )}
          </View>

          <TouchableOpacity onPress={onCerrar} style={styles.closeBtn} activeOpacity={0.8}>
            <Text style={styles.closeText}>Cerrar</Text>
          </TouchableOpacity>
        </View>

        {cargandoCheckout || confirmandoPago || !checkoutHtml ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#155eef" />
            <Text style={styles.statusText}>
              {confirmandoPago
                ? 'Aplicando pago en el sistema...'
                : 'Preparando pasarela segura...'}
            </Text>
          </View>
        ) : (
          <WebView
            ref={webViewRef}
            originWhitelist={['*']}
            source={{ html: checkoutHtml }}
            onNavigationStateChange={handleNavigationChange}
            javaScriptEnabled
            domStorageEnabled
            style={styles.webview}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 12 : 48,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#102c59',
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 2,
    maxWidth: 240,
  },
  closeBtn: {
    paddingVertical: 7,
    paddingHorizontal: 13,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
  },
  closeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#102c59',
  },
  webview: {
    flex: 1,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    padding: 24,
  },
  statusText: {
    fontSize: 14,
    color: '#475569',
    fontWeight: '600',
    textAlign: 'center',
  },
});