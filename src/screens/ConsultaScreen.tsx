import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import * as FileSystem from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import PagoAzulModal from './PagoAzulModal';
import { API_BASE_URL } from '../config/api';
import { getAuthHeaders } from '../services/auth';
import { File, Paths } from 'expo-file-system';
import * as FileSystemLegacy from 'expo-file-system/legacy';

type MetodoPagoId = 'tarjeta' | 'transferencia' | 'balance';

interface PagoPendienteSeleccion {
  idFactura: string;
  idsLista: string[];
  monto: number;
  concepto: string;
  fechaVencimiento: string;
}

async function obtenerExpoPushToken(): Promise<string | null> {
  if (!Device.isDevice) return null;
  if (Constants.appOwnership === 'expo') return null;

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  const projectId =
    Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;

  const tokenData = projectId
    ? await Notifications.getExpoPushTokenAsync({ projectId })
    : await Notifications.getExpoPushTokenAsync();

  return tokenData.data;
}

function formatRD(amount: unknown): string {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return 'RD$ 0.00';
  return `RD$ ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function esFacturaAnulada(fac: any): boolean {
  if (fac?.anulada === true || fac?.void === true) return true;
  const rawEstado = String(
    fac?.estado ?? fac?.estatus ?? fac?.status ?? fac?.estadoFactura ?? ''
  )
    .trim()
    .toLowerCase();

  return ['anulada', 'anulado', 'void', 'cancelada', 'cancelado', 'cancelled', 'canceled'].includes(
    rawEstado
  );
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function generarCodigoBarrasSvg(valor: string): string {
  const digits = String(valor || '0').replace(/\D+/g, '') || '00093449';
  const bars: string[] = [];
  let x = 0;

  for (let i = 0; i < digits.length * 6; i += 1) {
    const code = digits.charCodeAt(i % digits.length);
    const width = ((code + i) % 3) + 1;
    if ((i + code) % 2 === 0) {
      bars.push(`<rect x="${x}" y="0" width="${width}" height="74" fill="#0f172a" />`);
    }
    x += width + 1;
  }

  return `
    <div style="text-align:center;">
      <svg width="${x}" height="76" viewBox="0 0 ${x} 76" xmlns="http://www.w3.org/2000/svg">
        ${bars.join('')}
      </svg>
      <div style="font-family:monospace;font-size:13px;letter-spacing:3px;margin-top:4px;color:#0f172a;">
        ${escapeHtml(digits)}
      </div>
    </div>
  `;
}

function construirHtmlFacturaOncred({
  fac,
  cliente,
  clientId,
}: {
  fac: any;
  cliente: any;
  clientId: string;
}): string {
  const esVoid = fac?.__kind === 'anulada' || esFacturaAnulada(fac);
  const esPend = fac?.__kind === 'pendiente';
  const estadoBanner = esVoid ? 'ANULADA' : esPend ? 'NO PAGADO' : 'PAGADO';
  const bannerColor = esVoid ? '#64748b' : esPend ? '#f05a5b' : '#16a34a';

  const idFac = String(fac?.idFactura || fac?.id || '00000000');
  const fechaEmision = fac?.fechaEmision || fac?.emision || fac?.fecha || 'N/A';
  const fechaVenc = fac?.fechaVencimiento || fac?.vencimiento || 'N/A';

  const montoTotal = Number(fac?.monto ?? fac?.total ?? 0);
  const subtotal = Number(fac?.subtotal ?? montoTotal);
  const itbis = Number(fac?.itbis ?? fac?.impuesto ?? 0);
  const isc = Number(fac?.isc ?? 0);
  const cdt = Number(fac?.cdt ?? 0);
  const descuento = Number(fac?.descuento ?? 0);

  const items =
    Array.isArray(fac?.items) && fac.items.length > 0
      ? fac.items
      : [
          {
            descripcion:
              fac?.periodo || fac?.descripcion || fac?.concepto || 'Servicio de Internet',
            precio: montoTotal,
            impPct: '0.00',
            cantidad: 1,
            total: montoTotal,
          },
        ];

  const filasItems = items
    .map((item: any) => {
      const desc = escapeHtml(item?.descripcion || item?.concepto || 'Servicio');
      const precio = escapeHtml(formatRD(item?.precio ?? item?.monto ?? 0));
      const impPct = escapeHtml(item?.impPct ?? '0.00');
      const cant = escapeHtml(item?.cantidad ?? 1);
      const total = escapeHtml(formatRD(item?.total ?? item?.precio ?? 0));
      return `
        <tr>
          <td>${desc}</td>
          <td class="num">${precio}</td>
          <td class="num">${impPct}</td>
          <td class="num">${cant}</td>
          <td class="num">${total}</td>
        </tr>
      `;
    })
    .join('');

  const nombreCliente = escapeHtml(
    cliente?.nombre || cliente?.cliente || `Cliente #${clientId}`
  );
  const cedulaCliente = escapeHtml(
    cliente?.cedula || cliente?.identificacion || clientId
  );
  const direccionCliente = escapeHtml(
    cliente?.direccion || cliente?.address || 'N/A'
  );
  const telefonoCliente = escapeHtml(
    cliente?.telefono || cliente?.movil || 'N/A'
  );
  const ncf = escapeHtml(fac?.ncf || cliente?.ncf || '0');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 20px; color: #1e293b; background: #fff; }
          .banner { background: ${bannerColor}; color: #fff; text-align: center; font-weight: 800; font-size: 16px; padding: 8px; letter-spacing: 1px; }
          .top { display: flex; justify-content: space-between; align-items: center; padding: 14px 0; border-bottom: 2px solid #cbd5e1; }
          .brand-title { font-size: 28px; color: #1e3a8a; letter-spacing: 2px; font-weight: 500; }
          .brand-sub { font-size: 15px; font-style: italic; color: #0f172a; margin-top: 2px; }
          .meta { text-align: right; font-size: 12px; line-height: 1.5; }
          .meta strong { font-size: 15px; color: #0f172a; }
          .parties { display: flex; justify-content: space-between; gap: 24px; padding: 14px 0; font-size: 12px; line-height: 1.55; }
          .parties .col { flex: 1; }
          .parties .col-right { border-left: 1px solid #cbd5e1; padding-left: 18px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
          th { background: #e2e8f0; color: #0f172a; padding: 8px; text-align: left; }
          td { padding: 8px; border-bottom: 1px solid #e2e8f0; }
          th.num, td.num { text-align: right; }
          .total-words { background: #f1f5f9; padding: 10px 12px; font-weight: 800; font-size: 12px; color: #0f172a; margin-top: 6px; }
          .bottom { display: flex; justify-content: space-between; align-items: flex-start; margin-top: 22px; }
          .totals { width: 270px; font-size: 12px; }
          .totals-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid #f1f5f9; }
          .totals-row.grand { font-weight: 800; font-size: 14px; border-top: 1px solid #0f172a; padding-top: 8px; }
          .footer { margin-top: 26px; font-size: 12px; line-height: 1.6; }
          .footer .italic { font-style: italic; font-weight: 700; }
        </style>
      </head>
      <body>
        <div class="banner">${estadoBanner}</div>
        <div class="top">
          <div>
            <div class="brand-title">ONERED</div>
            <div class="brand-sub">Siempre conectados</div>
          </div>
          <div class="meta">
            <div><strong>FACTURA # ${escapeHtml(idFac)}</strong></div>
            <div>Fecha emisión <strong>${escapeHtml(fechaEmision)}</strong></div>
            <div>Fecha vencimiento <strong>${escapeHtml(fechaVenc)}</strong></div>
          </div>
        </div>

        <div class="parties">
          <div class="col">
            <div><strong>De</strong></div>
            <div>ONERED</div>
            <div>RNC 131-93314-9</div>
            <div>C/ Lebrón #60; Puente Blanco, Los Alcarrizos</div>
            <div>Teléfono 809-422-5424 / 809-447-4575</div>
          </div>
          <div class="col col-right">
            <div><strong>Para</strong></div>
            <div>${nombreCliente}</div>
            <div>${cedulaCliente}</div>
            <div>${direccionCliente}</div>
            <div>Teléfono / ${telefonoCliente}</div>
            <div>NCF / Fact. Fiscal ${ncf}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Descripción</th>
              <th class="num">Precio</th>
              <th class="num">Imp%</th>
              <th class="num">Cant.</th>
              <th class="num">Total</th>
            </tr>
          </thead>
          <tbody>${filasItems}</tbody>
        </table>
        <div class="total-words">TOTAL A PAGAR: ${escapeHtml(formatRD(montoTotal))}</div>

        <div class="bottom">
          <div>${generarCodigoBarrasSvg(idFac)}</div>
          <div class="totals">
            <div class="totals-row"><span>SUBTOTAL :</span><strong>${escapeHtml(formatRD(subtotal))}</strong></div>
            <div class="totals-row"><span>ITBIS (18%) :</span><strong>${escapeHtml(formatRD(itbis))}</strong></div>
            <div class="totals-row"><span>ISC (10%) :</span><strong>${escapeHtml(formatRD(isc))}</strong></div>
            <div class="totals-row"><span>CDT (2%) :</span><strong>${escapeHtml(formatRD(cdt))}</strong></div>
            <div class="totals-row"><span>DESCUENTO :</span><strong>${escapeHtml(formatRD(descuento))}</strong></div>
            <div class="totals-row grand"><span>TOTAL :</span><strong>${escapeHtml(formatRD(montoTotal))}</strong></div>
          </div>
        </div>

        <div class="footer">
          <div class="italic">favor recordar que es compromiso del cliente dirigirse a realizar su pago por la vía que encuentre más viable</div>
          <div style="margin-top:10px;">Para más información nos puede contactar a través de nuestro número telefónico o vía WhatsApp.</div>
          <div style="margin-top:14px;">ONERED</div>
          <div class="italic">SIEMPRE CONECTADOS</div>
        </div>
      </body>
    </html>
  `;
}

interface ConsultaScreenProps {
  accessToken: string;
  clientId: string;
  onSessionExpired: () => void;
  onBackHome?: () => void;
}

export default function ConsultaScreen({
  accessToken,
  clientId,
  onSessionExpired,
  onBackHome,
}: ConsultaScreenProps) {
  const [cargando, setCargando] = useState(false);
  const [datosCliente, setDatosCliente] = useState<any>(null);
  const [facturasPendientes, setFacturasPendientes] = useState<any[]>([]);
  const [facturasPagadas, setFacturasPagadas] = useState<any[]>([]);
  const [facturasAnuladas, setFacturasAnuladas] = useState<any[]>([]);
  const [seleccionMetodo, setSeleccionMetodo] = useState<PagoPendienteSeleccion | null>(null);
  const [metodoElegido, setMetodoElegido] = useState<MetodoPagoId>('tarjeta');
  const [pagoActivo, setPagoActivo] = useState<{
    idFactura: string;
    idsLista: string[];
    monto: number;
    concepto: string;
  } | null>(null);

  const pendientesReales = facturasPendientes.filter((f: any) => !esFacturaAnulada(f));

  const totalPendienteReal = pendientesReales.reduce(
    (acc: number, f: any) => acc + Number(f.monto ?? f.total ?? 0),
    0
  );

  const registrarPushEnBackend = async (cliente: any) => {
    try {
      const token = await obtenerExpoPushToken();
      if (!token || !cliente?.id) return;

      await fetch(`${API_BASE_URL}/api/movil/registrar-dispositivo`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(accessToken),
        },
        body: JSON.stringify({
          cedula: cliente.cedula,
          expoPushToken: token,
          plataforma: Platform.OS,
        }),
      });
    } catch (err) {
      console.log('No se pudo registrar push token:', err);
    }
  };

  const abrirSelectorPagoTotal = () => {
    if (!pendientesReales.length || !datosCliente) return;

    const idsFacturas = pendientesReales.map((f: any) => String(f.idFactura ?? f.id));
    const fechaRef =
      pendientesReales[0]?.fechaVencimiento ||
      pendientesReales[0]?.vencimiento ||
      'Por vencer';

    setMetodoElegido('tarjeta');
    setSeleccionMetodo({
      idFactura: idsFacturas.join('-'),
      idsLista: idsFacturas,
      monto: totalPendienteReal,
      concepto: `Pago Total Balance Pendiente (${idsFacturas.length} facturas)`,
      fechaVencimiento: fechaRef,
    });
  };

  const abrirSelectorFacturaIndividual = (fac: any) => {
    if (esFacturaAnulada(fac)) {
      Alert.alert(
        'Factura anulada',
        'Esta factura fue anulada y no genera deuda ni permite pagos.'
      );
      return;
    }

    const idFac = String(fac.idFactura || fac.id || '');
    const montoFac = Number(fac.monto ?? fac.total ?? 0);
    const fechaVenc = fac.fechaVencimiento || fac.vencimiento || fac.fecha || 'N/A';
    const tituloFac = fac.periodo || fac.descripcion || `Factura #${idFac}`;

    setMetodoElegido('tarjeta');
    setSeleccionMetodo({
      idFactura: idFac,
      idsLista: idFac ? [idFac] : [],
      monto: montoFac,
      concepto: tituloFac,
      fechaVencimiento: fechaVenc,
    });
  };

  const handleConfirmarMetodo = () => {
    if (!seleccionMetodo) return;

    const itemActual = seleccionMetodo;
    setSeleccionMetodo(null);

    if (metodoElegido === 'tarjeta') {
      setPagoActivo({
        idFactura: itemActual.idFactura,
        idsLista: itemActual.idsLista,
        monto: itemActual.monto,
        concepto: itemActual.concepto,
      });
      return;
    }

    if (metodoElegido === 'transferencia') {
      Alert.alert(
        'Transferencia bancaria',
        `Monto a pagar: ${formatRD(itemActual.monto)} (${itemActual.concepto}). Aquí puedes mostrar los datos bancarios de ONERED.`
      );
      return;
    }

    Alert.alert(
      'Balance ONERED',
      `Seleccionaste pagar ${formatRD(itemActual.monto)} con tu Balance ONERED.`
    );
  };

  const handleConsultar = async () => {
    setCargando(true);

    try {
      const res = await fetch(`${API_BASE_URL}/api/facturas/consultar`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(accessToken),
        },
        body: JSON.stringify({}),
      });

      const data = await res.json();

      if (res.status === 401) {
        onSessionExpired();
        return;
      }

      if (data.exito) {
        setDatosCliente(data.cliente);
        setFacturasPendientes(data.facturasPendientes || []);
        setFacturasPagadas(data.facturasPagadas || []);
        setFacturasAnuladas(data.facturasAnuladas || []);

        await registrarPushEnBackend(data.cliente);
      } else {
        Alert.alert('Sin resultados', data.mensaje || 'No se encontraron registros.');
      }
    } catch {
      Alert.alert('Error de conexión', 'No se pudo consultar el servidor.');
    } finally {
      setCargando(false);
    }
  };
const compartirPdf = async (html: string, nombreArchivoBase: string) => {
  const nombreSeguro =
    nombreArchivoBase
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'documento';

  const nombreArchivo = `${nombreSeguro}_${Date.now()}.pdf`;

  // 1. Generar PDF incluyendo base64 para no depender de copiar el archivo temporal
  const printed = await Print.printToFileAsync({ html, base64: true });

  let uriParaCompartir = printed.uri.startsWith('file://')
    ? printed.uri
    : `file://${printed.uri}`;

  // 2. Intentar escribir una copia limpia usando base64 (evita Missing 'READ' permission)
  if (printed.base64) {
    try {
      const legacyCache = FileSystemLegacy.cacheDirectory || FileSystemLegacy.documentDirectory;
      if (legacyCache) {
        const base = legacyCache.endsWith('/') ? legacyCache : `${legacyCache}/`;
        const destino = `${base}${nombreArchivo}`;
        await FileSystemLegacy.writeAsStringAsync(destino, printed.base64, {
          encoding: FileSystemLegacy.EncodingType.Base64,
        });
        uriParaCompartir = destino;
      }
    } catch {
      // Si falla la escritura en legacy, se usa el URI directo de Print.printToFileAsync
    }
  }

  // 3. Compartir o imprimir
  const disponible = await Sharing.isAvailableAsync();
  if (disponible) {
    await Sharing.shareAsync(uriParaCompartir, {
      mimeType: 'application/pdf',
      dialogTitle: nombreArchivoBase,
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ uri: uriParaCompartir });
  }
};

  const combinedInvoices = [
    ...facturasPendientes.map((fac: any, idx: number) => ({
      ...fac,
      __kind: esFacturaAnulada(fac) ? ('anulada' as const) : ('pendiente' as const),
      __key: `pend-${String(fac.idFactura ?? idx)}`,
    })),
    ...facturasPagadas.map((fac: any, idx: number) => ({
      ...fac,
      __kind: esFacturaAnulada(fac) ? ('anulada' as const) : ('pagada' as const),
      __key: `paid-${String(fac.idFactura ?? idx)}`,
    })),
    ...facturasAnuladas.map((fac: any, idx: number) => ({
      ...fac,
      __kind: 'anulada' as const,
      __key: `void-${String(fac.idFactura ?? idx)}`,
    })),
  ];

  const montoPendiente = totalPendienteReal;
  const puedePagar = !!datosCliente && pendientesReales.length > 0 && montoPendiente > 0;

  // Descarga PLURAL: un PDF con todo el historial del cliente
  const handleDescargarHistorialPdf = async () => {
    if (!datosCliente) {
      await handleConsultar();
      return;
    }

    try {
      const filasHtml = combinedInvoices
        .map((fac: any) => {
          const esVoid = fac.__kind === 'anulada';
          const esPend = fac.__kind === 'pendiente';
          const idFac = escapeHtml(fac.idFactura || fac.id || 'N/A');
          const concepto = escapeHtml(
            fac.periodo || fac.descripcion || fac.concepto || `Factura #${idFac}`
          );
          const vence = escapeHtml(
            fac.fechaVencimiento || fac.vencimiento || fac.fecha || 'N/A'
          );
          const estadoTexto = esVoid ? 'Anulada' : esPend ? 'Pendiente' : 'Pagada';
          const montoTexto = escapeHtml(formatRD(fac.monto ?? fac.total));

          return `
            <tr>
              <td>#${idFac}</td>
              <td>${concepto}</td>
              <td>${vence}</td>
              <td>${estadoTexto}</td>
              <td style="text-align:right;font-weight:700;">${montoTexto}</td>
            </tr>
          `;
        })
        .join('');

      const nombreCliente = escapeHtml(
        datosCliente.nombre || datosCliente.cliente || `Cliente #${clientId}`
      );

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <style>
              body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
              h1 { color: #102c59; margin-bottom: 4px; font-size: 22px; }
              .sub { color: #475569; margin-bottom: 16px; font-size: 13px; }
              .box { background: #f0f5ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 14px; margin-bottom: 18px; }
              table { width: 100%; border-collapse: collapse; font-size: 12px; }
              th, td { border-bottom: 1px solid #e2e8f0; padding: 9px 8px; text-align: left; }
              th { background: #102c59; color: #ffffff; }
            </style>
          </head>
          <body>
            <h1>Historial de Facturas - ONERED</h1>
            <div class="sub">Cliente: <strong>${nombreCliente}</strong> · ID: <strong>#${escapeHtml(
              datosCliente.id ?? clientId
            )}</strong></div>
            <div class="box">
              <div><strong>Total Pendiente:</strong> ${escapeHtml(formatRD(montoPendiente))}</div>
              <div><strong>Total de registros en historial:</strong> ${combinedInvoices.length}</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Factura</th>
                  <th>Concepto / Período</th>
                  <th>Vencimiento</th>
                  <th>Estado</th>
                  <th style="text-align:right;">Monto</th>
                </tr>
              </thead>
              <tbody>
                ${
                  filasHtml ||
                  '<tr><td colspan="5" style="text-align:center;">Sin facturas registradas</td></tr>'
                }
              </tbody>
            </table>
          </body>
        </html>
      `;

      await compartirPdf(html, 'historial_facturas_onered');
    } catch (err) {
      console.error('Error al generar PDF de historial:', err);
      Alert.alert('Error', 'No se pudo generar el PDF del historial.');
    }
  };

  // Descarga INDIVIDUAL: un PDF estilo ONERED solo de la factura seleccionada
  const handleDescargarFacturaIndividualPdf = async (fac: any) => {
    if (!fac) return;

    try {
      const idFac = String(fac.idFactura || fac.id || 'N/A');
      const html = construirHtmlFacturaOncred({
        fac,
        cliente: datosCliente,
        clientId,
      });

      await compartirPdf(html, `factura_${idFac}`);
    } catch (err) {
      console.error('Error al generar PDF individual:', err);
      Alert.alert('Error', 'No se pudo generar el PDF de la factura.');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header blanco superior con flecha izquierda, título y casa derecha */}
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver atrás"
          onPress={onBackHome}
          style={styles.headerBtn}
          activeOpacity={0.8}
        >
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Consultar Facturas</Text>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Ir al inicio"
          onPress={onBackHome}
          style={styles.headerBtn}
          activeOpacity={0.8}
        >
          <View style={styles.homeIconWrap}>
            <View style={styles.homeRoof} />
            <View style={styles.homeBody} />
          </View>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Tarjeta azul Total Pendiente con botón rojo Pagar ahora */}
        <View style={styles.pendingBannerCard}>
          <View style={styles.pendingBannerAccent} />

          <View style={styles.pendingLeftGroup}>
            <View style={styles.docIconBox}>
              <View style={styles.docLine} />
              <View style={styles.docLine} />
              <View style={[styles.docLine, styles.docLineShort]} />
            </View>

            <View style={styles.pendingTextCol}>
              <Text style={styles.pendingLabel}>Total Pendiente</Text>
              {cargando ? (
                <ActivityIndicator size="small" color="#ffffff" style={styles.inlineSpinner} />
              ) : (
                <Text style={styles.pendingAmount}>
                  {datosCliente ? formatRD(montoPendiente) : 'RD$ 0.00'}
                </Text>
              )}
            </View>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={puedePagar ? abrirSelectorPagoTotal : handleConsultar}
            disabled={cargando}
            style={[
              styles.payNowPill,
              !puedePagar && datosCliente && styles.payNowPillMuted,
            ]}
            activeOpacity={0.85}
          >
            <Text style={styles.payNowText}>
              {!datosCliente ? 'Consultar' : puedePagar ? 'Pagar ahora' : 'Al día'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.historyHeaderRow}>
          <Text style={styles.sectionTitle}>Historial de facturas</Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleConsultar}
            disabled={cargando}
            activeOpacity={0.75}
          >
            <Text style={styles.refreshLink}>
              {cargando ? 'Consultando...' : 'Actualizar'}
            </Text>
          </TouchableOpacity>
        </View>

        {combinedInvoices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {datosCliente
                ? 'No hay facturas registradas en tu historial'
                : `Cuenta #${clientId} lista para consultar`}
            </Text>
            <Text style={styles.emptySubtitle}>
              {datosCliente
                ? 'Tu historial de facturas aparecerá aquí cuando existan movimientos.'
                : 'Pulsa "Pagar ahora / Consultar" o "Actualizar" para cargar tus facturas desde el servidor.'}
            </Text>
          </View>
        ) : (
          <View style={styles.historyList}>
            {combinedInvoices.map((fac: any) => {
              const isVoid = fac.__kind === 'anulada';
              const isPending = fac.__kind === 'pendiente';
              const tituloFactura =
                fac.periodo || fac.descripcion || `Factura #${fac.idFactura}`;
              const fechaVenc =
                fac.fechaVencimiento || fac.vencimiento || fac.fecha || 'N/A';

              const estadoTexto = isVoid
                ? 'Anulada'
                : isPending
                ? 'Pendiente'
                : 'Pagada';

              return (
                <TouchableOpacity
                  key={fac.__key}
                  accessibilityRole="button"
                  style={[styles.invoiceRowCard, isVoid && styles.invoiceRowVoid]}
                  onPress={
                    isPending
                      ? () => abrirSelectorFacturaIndividual(fac)
                      : isVoid
                      ? () =>
                          Alert.alert(
                            'Factura anulada',
                            `${tituloFactura} se encuentra anulada.`
                          )
                      : () => handleDescargarFacturaIndividualPdf(fac)
                  }
                  activeOpacity={0.85}
                >
                  <View style={styles.invoiceLeftCol}>
                    <Text style={styles.invoiceTitle} numberOfLines={1}>
                      {tituloFactura}
                    </Text>
                    <Text style={styles.invoiceDateText}>Vencimiento: {fechaVenc}</Text>
                  </View>

                  <View style={styles.invoiceRightCol}>
                    <Text
                      style={[
                        styles.invoiceAmount,
                        isVoid
                          ? styles.amountVoid
                          : isPending
                          ? styles.amountPending
                          : styles.amountPaid,
                      ]}
                    >
                      {formatRD(fac.monto)}
                    </Text>
                    <View
                      style={[
                        styles.statusBadge,
                        isVoid
                          ? styles.badgeVoid
                          : isPending
                          ? styles.badgePending
                          : styles.badgePaid,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          isVoid
                            ? styles.badgeTextVoid
                            : isPending
                            ? styles.badgeTextPending
                            : styles.badgeTextPaid,
                        ]}
                      >
                        {estadoTexto}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.rowChevron}>›</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Botón azul inferior Descargar facturas (historial completo en PDF) */}
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.downloadBtn}
          onPress={handleDescargarHistorialPdf}
          disabled={cargando}
          activeOpacity={0.85}
        >
          <View style={styles.downloadIconWrap}>
            <View style={styles.downloadArrowBar} />
            <View style={styles.downloadTray} />
          </View>
          <Text style={styles.downloadBtnText}>Historial de facturas</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Pantalla puente: Pagar Factura / Métodos de pago */}
      <Modal
        visible={!!seleccionMetodo}
        animationType="slide"
        onRequestClose={() => setSeleccionMetodo(null)}
      >
        <SafeAreaView style={styles.bridgeSafeArea}>
          <View style={styles.bridgeContainer}>
            <View style={styles.bridgeHeader}>
              <TouchableOpacity
                onPress={() => setSeleccionMetodo(null)}
                style={styles.headerBtn}
                activeOpacity={0.75}
              >
                <Ionicons name="arrow-back" size={24} color="#102c59" />
              </TouchableOpacity>

              <Text style={styles.headerTitle}>Pagar Factura</Text>

              <TouchableOpacity
                onPress={() => {
                  setSeleccionMetodo(null);
                  onBackHome?.();
                }}
                style={styles.headerBtn}
                activeOpacity={0.75}
              >
                <Ionicons name="home" size={22} color="#102c59" />
              </TouchableOpacity>
            </View>

            <View style={styles.bridgeFacturaCard}>
              <View style={styles.bridgeCalendarBox}>
                <Ionicons name="calendar" size={32} color="#d9232e" />
              </View>
              <View style={styles.bridgeFacturaInfo}>
                <Text style={styles.bridgeFacturaLabel}>
                  {seleccionMetodo?.concepto || 'Factura Pendiente'}
                </Text>
                <Text style={styles.bridgeFacturaMonto}>
                  {formatRD(seleccionMetodo?.monto)}
                </Text>
                <Text style={styles.bridgeFacturaVenc}>
                  Vencimiento: {seleccionMetodo?.fechaVencimiento || 'N/A'}
                </Text>
              </View>
            </View>

            <Text style={styles.bridgeSectionTitle}>Métodos de pago</Text>

            <View style={styles.bridgeMethodsList}>
              {(
                [
                  {
                    id: 'tarjeta',
                    titulo: 'Tarjeta de crédito o débito',
                    icon: <Ionicons name="card" size={22} color="#155eef" />,
                  },
                  {
                    id: 'transferencia',
                    titulo: 'Transferencia bancaria (Proximanente)',
                    icon: <MaterialCommunityIcons name="bank" size={22} color="#102c59" />,
                  },
                ] as const
              ).map((op) => {
                const active = metodoElegido === op.id;
                return (
                  <TouchableOpacity
                    key={op.id}
                    style={[styles.bridgeMethodCard, active && styles.bridgeMethodActive]}
                    onPress={() => setMetodoElegido(op.id)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.bridgeMethodLeft}>
                      <View style={styles.bridgeMethodIcon}>{op.icon}</View>
                      <Text style={styles.bridgeMethodText}>{op.titulo}</Text>
                    </View>
                    <View style={[styles.radioOuter, active && styles.radioOuterActive]}>
                      {active && <View style={styles.radioInner} />}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.bridgeContinueBtn}
              onPress={handleConfirmarMetodo}
              activeOpacity={0.88}
            >
              <Text style={styles.bridgeContinueText}>Continuar</Text>
              <Ionicons name="arrow-forward" size={20} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.securityPill}>
              <Ionicons name="shield-checkmark" size={16} color="#155eef" />
              <Text style={styles.securityPillText}>Pago seguro y protegido</Text>
            </View>
          </View>
        </SafeAreaView>
      </Modal>

      <PagoAzulModal
        visible={!!pagoActivo}
        cliente={datosCliente}
        pago={pagoActivo}
        accessToken={accessToken}
        onSessionExpired={onSessionExpired}
        onCerrar={() => setPagoActivo(null)}
        onPagoCompletado={async () => {
          setPagoActivo(null);
          await handleConsultar();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  topBar: {
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 28) + 14 : 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {
    color: '#102c59',
    fontSize: 25,
    fontWeight: '800',
    lineHeight: 28,
  },
  headerTitle: {
    color: '#102c59',
    fontSize: 19,
    fontWeight: '800',
  },
  homeIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeRoof: {
    width: 0,
    height: 0,
    borderLeftWidth: 11,
    borderRightWidth: 11,
    borderBottomWidth: 9,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#102c59',
  },
  homeBody: {
    width: 14,
    height: 11,
    borderWidth: 2.2,
    borderTopWidth: 0,
    borderColor: '#102c59',
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 28,
    gap: 14,
  },
  pendingBannerCard: {
    backgroundColor: '#1046a0',
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 5,
  },
  pendingBannerAccent: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(7, 25, 54, 0.35)',
  },
  pendingLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
  },
  docIconBox: {
    width: 34,
    height: 42,
    borderRadius: 6,
    borderWidth: 2.2,
    borderColor: '#ffffff',
    paddingHorizontal: 6,
    paddingTop: 10,
    gap: 5,
  },
  docLine: {
    height: 2.2,
    borderRadius: 2,
    backgroundColor: '#ffffff',
  },
  docLineShort: {
    width: 11,
  },
  pendingTextCol: {
    flex: 1,
  },
  pendingLabel: {
    color: '#dbeafe',
    fontSize: 13,
    fontWeight: '600',
  },
  pendingAmount: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    marginTop: 2,
  },
  inlineSpinner: {
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  payNowPill: {
    backgroundColor: '#e11d2a',
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 999,
    marginLeft: 10,
  },
  payNowPillMuted: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  payNowText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: {
    color: '#102c59',
    fontSize: 18,
    fontWeight: '800',
  },
  refreshLink: {
    color: '#155eef',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  emptyTitle: {
    color: '#102c59',
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#64748b',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 6,
  },
  historyList: {
    gap: 10,
  },
  invoiceRowCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  invoiceRowVoid: {
    backgroundColor: '#f8fafc',
    opacity: 0.85,
  },
  invoiceLeftCol: {
    flex: 1,
    paddingRight: 10,
  },
  invoiceTitle: {
    color: '#102c59',
    fontSize: 16,
    fontWeight: '800',
  },
  invoiceDateText: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  invoiceRightCol: {
    alignItems: 'flex-end',
    gap: 5,
    marginRight: 8,
  },
  invoiceAmount: {
    fontSize: 15,
    fontWeight: '800',
  },
  amountPending: {
    color: '#102c59',
  },
  amountPaid: {
    color: '#15803d',
  },
  amountVoid: {
    color: '#64748b',
    textDecorationLine: 'line-through',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgePending: {
    backgroundColor: '#fee2e2',
  },
  badgePaid: {
    backgroundColor: '#dcfce7',
  },
  badgeVoid: {
    backgroundColor: '#e2e8f0',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  badgeTextPending: {
    color: '#dc2626',
  },
  badgeTextPaid: {
    color: '#15803d',
  },
  badgeTextVoid: {
    color: '#475569',
  },
  rowChevron: {
    color: '#102c59',
    fontSize: 22,
    fontWeight: '700',
  },
  downloadBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: '#1046a0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 4,
  },
  downloadIconWrap: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  downloadArrowBar: {
    width: 2.5,
    height: 10,
    backgroundColor: '#ffffff',
    borderRadius: 1,
    marginBottom: 2,
  },
  downloadTray: {
    width: 15,
    height: 5,
    borderWidth: 2,
    borderTopWidth: 0,
    borderColor: '#ffffff',
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  downloadBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  bridgeSafeArea: {
    flex: 1,
    backgroundColor: '#f4f7fb',
  },
  bridgeContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight || 24) + 8 : 12,
    paddingBottom: 24,
  },
  bridgeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  bridgeFacturaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f3dce0',
    marginBottom: 24,
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  bridgeCalendarBox: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: '#fff5f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  bridgeFacturaInfo: {
    flex: 1,
  },
  bridgeFacturaLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#102c59',
  },
  bridgeFacturaMonto: {
    fontSize: 25,
    fontWeight: '900',
    color: '#102c59',
    marginTop: 2,
  },
  bridgeFacturaVenc: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 3,
  },
  bridgeSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#102c59',
    marginBottom: 12,
  },
  bridgeMethodsList: {
    gap: 12,
    marginBottom: 26,
  },
  bridgeMethodCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingVertical: 15,
    paddingHorizontal: 16,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  bridgeMethodActive: {
    borderColor: '#155eef',
    backgroundColor: '#f8faff',
  },
  bridgeMethodLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  bridgeMethodIcon: {
    width: 34,
    alignItems: 'center',
    marginRight: 12,
  },
  bridgeMethodText: {
    fontSize: 15,
    fontWeight: '700',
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
  radioOuterActive: {
    borderColor: '#155eef',
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#155eef',
  },
  bridgeContinueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#d9232e',
    borderRadius: 999,
    paddingVertical: 15,
    marginBottom: 16,
    shadowColor: '#d9232e',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  bridgeContinueText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  securityPill: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eef2f9',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  securityPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
});