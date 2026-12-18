import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';

interface ChatwootSoporteModalProps {
  visible: boolean;
  onClose: () => void;
  clientId?: string;
  clientName?: string;
  email?: string;
  phone?: string;
  planName?: string;
}

const CHATWOOT_BASE_URL = 'https://chatone.oneredrd.com';
const CHATWOOT_WEBSITE_TOKEN = 'coVW3GVVA4bpCSXrfLwGrJSo';

function escapeJsString(value: unknown): string {
  return JSON.stringify(String(value ?? '').trim());
}

export default function ChatwootSoporteModal({
  visible,
  onClose,
  clientId = '',
  clientName = '',
  email = '',
  phone = '',
  planName = '',
}: ChatwootSoporteModalProps) {
  const [cargando, setCargando] = useState(true);
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const [conversacionIniciada, setConversacionIniciada] = useState(false);
  const [headerMinimizado, setHeaderMinimizado] = useState(false);
  const webViewRef = useRef<WebView>(null);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = () => {
      setTecladoVisible(true);
      if (conversacionIniciada) {
        setHeaderMinimizado(true);
      }
    };

    const onHide = () => {
      setTecladoVisible(false);
      if (!conversacionIniciada) {
        setHeaderMinimizado(false);
      }
    };

    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);

    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [conversacionIniciada]);

  useEffect(() => {
    if (!visible) {
      setTecladoVisible(false);
      setHeaderMinimizado(false);
    }
  }, [visible]);

  const htmlContent = useMemo(() => {
    const cleanId = String(clientId || '').trim();
    const cleanName = String(clientName || '').trim();
    const cleanPhone = String(phone || '').trim();
    const formattedPhone =
      cleanPhone && !cleanPhone.startsWith('+')
        ? `+1${cleanPhone.replace(/\D/g, '')}`
        : cleanPhone;

    const identifier = cleanId ? `onered_cliente_${cleanId}` : 'onered_invitado';
    const userPayload = JSON.stringify({
      name: cleanName || (cleanId ? `Cliente #${cleanId}` : 'Cliente ONERED'),
      email: email && email !== 'No registrado' ? email : undefined,
      phone_number:
        formattedPhone && formattedPhone.length > 4 ? formattedPhone : undefined,
    });

    const customAttrsPayload = JSON.stringify({
      client_id: cleanId || undefined,
      plan_name: planName || undefined,
      origen: 'app_movil_onered',
      canal: 'soporte_movil',
    });

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
          <style>
            html, body {
              margin: 0;
              padding: 0;
              width: 100%;
              height: 100%;
              background: #f5f7fb;
              overflow: hidden;
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            }
            .woot-widget-bubble {
              display: none !important;
            }
          </style>
        </head>
        <body>
          <script>
            function notificarApp(tipo) {
              if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
                window.ReactNativeWebView.postMessage(JSON.stringify({ type: tipo }));
              }
            }

            window.chatwootSettings = {
              hideMessageBubble: true,
              position: 'right',
              locale: 'es',
              type: 'expanded_bubble'
            };

            window.addEventListener('chatwoot:ready', function () {
              if (window.$chatwoot) {
                if (typeof window.$chatwoot.setUser === 'function') {
                  window.$chatwoot.setUser(${escapeJsString(identifier)}, ${userPayload});
                }
                if (typeof window.$chatwoot.setCustomAttributes === 'function') {
                  window.$chatwoot.setCustomAttributes(${customAttrsPayload});
                }
                if (typeof window.$chatwoot.toggle === 'function') {
                  window.$chatwoot.toggle('open');
                }
              }
            });

            window.addEventListener('message', function (event) {
              try {
                var raw = typeof event.data === 'string' ? event.data : JSON.stringify(event.data);
                if (raw.indexOf('chatwoot:') !== -1 && (raw.indexOf('message') !== -1 || raw.indexOf('conversation') !== -1)) {
                  notificarApp('chat_started');
                }
              } catch (e) {}
            });

            document.addEventListener('click', function (e) {
              var target = e.target;
              if (target && (target.closest('form') || target.tagName === 'BUTTON')) {
                notificarApp('chat_started');
              }
            }, true);

            (function(d, t) {
              var BASE_URL = ${escapeJsString(CHATWOOT_BASE_URL)};
              var g = d.createElement(t), s = d.getElementsByTagName(t)[0];
              g.src = BASE_URL + "/packs/js/sdk.js";
              g.defer = true;
              g.async = true;
              s.parentNode.insertBefore(g, s);
              g.onload = function() {
                window.chatwootSDK.run({
                  websiteToken: ${escapeJsString(CHATWOOT_WEBSITE_TOKEN)},
                  baseUrl: BASE_URL
                });
              };
            })(document, "script");
          </script>
        </body>
      </html>
    `;
  }, [clientId, clientName, email, phone, planName]);

  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event?.nativeEvent?.data || '{}');
      if (data?.type === 'chat_started') {
        setConversacionIniciada(true);
        if (tecladoVisible) {
          setHeaderMinimizado(true);
        }
      }
    } catch {
      // Ignorar mensajes no JSON del WebView
    }
  };

  const ocultarBarraSuperior = headerMinimizado || (tecladoVisible && conversacionIniciada);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {!ocultarBarraSuperior ? (
          <View style={styles.header}>
            <View style={styles.headerTextCol}>
              <View style={styles.badgeRow}>
                <View style={styles.onlineDot} />
                <Text style={styles.badgeText}>Soporte ONERED</Text>
              </View>
              <Text style={styles.subtitle} numberOfLines={1}>
                {clientName ? `${clientName}${clientId ? ` · #${clientId}` : ''}` : 'Asistencia directa'}
              </Text>
            </View>

            <View style={styles.headerActions}>
              {conversacionIniciada && (
                <TouchableOpacity
                  onPress={() => setHeaderMinimizado(true)}
                  style={styles.iconBtn}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Minimizar encabezado"
                >
                  <Ionicons name="chevron-up" size={20} color="#102c59" />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Cerrar chat de soporte"
              >
                <Ionicons name="close" size={20} color="#102c59" />
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.compactBar}>
            <TouchableOpacity
              onPress={() => {
                Keyboard.dismiss();
                setHeaderMinimizado(false);
              }}
              style={styles.expandChip}
              activeOpacity={0.85}
            >
              <Ionicons name="chevron-down" size={16} color="#102c59" />
              <Text style={styles.compactText}>Soporte ONERED · Expandir</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onClose}
              style={styles.compactCloseBtn}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Cerrar chat"
            >
              <Ionicons name="close" size={18} color="#102c59" />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.webviewWrap}>
          <WebView
            ref={webViewRef}
            source={{ html: htmlContent, baseUrl: CHATWOOT_BASE_URL }}
            originWhitelist={['*']}
            javaScriptEnabled
            domStorageEnabled
            onMessage={handleWebViewMessage}
            onLoadEnd={() => setCargando(false)}
            style={styles.webview}
          />

          {cargando && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#155eef" />
              <Text style={styles.loadingText}>Conectando con Soporte ONERED...</Text>
            </View>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f7fb',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16a34a',
  },
  badgeText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#102c59',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#eef4fc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBar: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#eef4fc',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  compactText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#102c59',
  },
  compactCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webviewWrap: {
    flex: 1,
    position: 'relative',
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#f5f7fb',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
});