import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import ActivarCuentaModal from '../components/ActivarCuentaModal';
import ConsultaRapidaModal from '../components/ConsultaRapidaModal';

export interface LoginCredentials {
  clientId: string;
  password: string;
  rememberPassword?: boolean;
}

export interface LoginResult {
  success: boolean;
  message?: string;
}

export interface ActivatedSessionData {
  exito?: boolean;
  token: string;
  clientId: string;
  expiresAt?: string;
  cliente?: {
    id: string;
    nombre: string;
    estado: string;
  };
}

interface LoginScreenProps {
  onLogin: (credentials: LoginCredentials) => Promise<LoginResult>;
  onActivated?: (sessionData: ActivatedSessionData) => Promise<void> | void;
  apiBaseUrl?: string;
  initialMessage?: string;
  onForgotPassword?: () => void;
}

export default function LoginScreen({
  onLogin,
  onActivated,
  apiBaseUrl,
  initialMessage,
  onForgotPassword,
}: LoginScreenProps) {
  const [clientId, setClientId] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [rememberPassword, setRememberPassword] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialMessage || '');

  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [activateModalVisible, setActivateModalVisible] = useState(false);
  const [quickPayVisible, setQuickPayVisible] = useState(false);

  const [resetModalVisible, setResetModalVisible] = useState(false);
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const resolvedApiBaseUrl = String(
    apiBaseUrl || process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3001'
  ).replace(/\/+$/, '');

  const handleLogin = async () => {
    const normalizedClientId = clientId.trim();
    if (!normalizedClientId || !password) {
      setError('Ingresa tu Cédula o ID y contraseña.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const result = await onLogin({
        clientId: normalizedClientId,
        password,
        rememberPassword,
      });
      if (!result.success) {
        setError(result.message || 'No fue posible validar tus datos.');
      }
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'No fue posible validar tus datos. Inténtalo más tarde.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPress = () => {
    if (onForgotPassword) {
      onForgotPassword();
      return;
    }
    setError('');
    setResetIdentifier(clientId.trim());
    setResetFeedback(null);
    setResetModalVisible(true);
  };

    const [channelOptions, setChannelOptions] = useState<
    Array<{ canal: 'correo' | 'movil'; label: string }>
  >([]);

  const handleSubmitPasswordReset = async (canalOverride?: 'correo' | 'movil') => {
    const cleanId = resetIdentifier.trim();
    if (!cleanId) {
      setResetFeedback({
        type: 'error',
        message: 'Ingresa tu Cédula o ID para consultar tu cuenta.',
      });
      return;
    }

    setResetLoading(true);
    setResetFeedback(null);

  try {
    const res = await fetch(`${resolvedApiBaseUrl}/api/auth/request-password-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: cleanId,
        ...(canalOverride ? { canal: canalOverride } : {}),
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok && data?.exito !== false) {
      if (data?.requiereSeleccion && Array.isArray(data?.opciones)) {
        setChannelOptions(data.opciones);
        setResetFeedback({
          type: 'success',
          message: data?.mensaje || 'Elige dónde deseas recibir el enlace de recuperación:',
        });
        return;
      }

      setChannelOptions([]);
        setClientId(cleanId);
        setResetCodeSent(true);
        setResetFeedback({
          type: 'success',
          message:
            data?.mensaje ||
            'Verificamos tu cuenta y te enviamos el código de recuperación.',
        });
    } else {
      setResetFeedback({
        type: 'error',
        message:
          data?.mensaje ||
          'No se pudo procesar la solicitud. Verifica tu Cédula o ID e inténtalo de nuevo.',
      });
    }
    } catch {
      setResetFeedback({
        type: 'error',
        message:
          'No se pudo conectar con el servidor para verificar tu cuenta. Inténtalo más tarde.',
      });
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmPasswordReset = async () => {
  const cleanId = resetIdentifier.trim();
  const cleanCode = resetCode.trim();

      if (!cleanId || !cleanCode || !newPassword) {
        setResetFeedback({
          type: 'error',
          message: 'Completa tu Cédula/ID, el código recibido y la nueva contraseña.',
        });
        return;
      }

      if (newPassword !== confirmPassword) {
        setResetFeedback({
          type: 'error',
          message: 'Las contraseñas no coinciden.',
        });
        return;
      }

      setResetLoading(true);
      setResetFeedback(null);

      try {
        const res = await fetch(`${resolvedApiBaseUrl}/api/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId: cleanId,
            code: cleanCode,
            newPassword,
          }),
        });

        const data = await res.json().catch(() => ({}));

        if (res.ok && data?.exito !== false) {
          setResetFeedback({
            type: 'success',
            message: data?.mensaje || 'Contraseña actualizada. Ya puedes iniciar sesión.',
          });
          setTimeout(() => {
            setResetModalVisible(false);
            setResetCodeSent(true);
            setResetCode('');
            setNewPassword('');
            setConfirmPassword('');
          }, 1200);
        } else {
          setResetFeedback({
            type: 'error',
            message: data?.mensaje || 'Código inválido o expirado.',
          });
        }
      } catch {
        setResetFeedback({
          type: 'error',
          message: 'No se pudo conectar con el servidor para cambiar la contraseña.',
        });
      } finally {
        setResetLoading(false);
      }
    };

  const handleContinuarActivacionDesdeReset = () => {
    const cleanId = resetIdentifier.trim();
    if (cleanId) {
      setClientId(cleanId);
    }
    setResetModalVisible(false);
    setActivateModalVisible(true);
  };

return (
  <SafeAreaView style={styles.safeArea}>
    <View pointerEvents="none" style={styles.decorLayer}>
      <View style={styles.topOval} />
      <View style={[styles.blueStripe, styles.stripeOne]} />
      <View style={[styles.blueStripe, styles.stripeTwo]} />
      <View style={[styles.blueStripe, styles.stripeThree]} />
      <View style={styles.bottomOval} />
    </View>

    <KeyboardAvoidingView
      style={styles.keyboardView}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainSection}>
          <View style={styles.brandHeader}>
            <Image
              source={require('../../assets/logo-onered1.png')}
              style={styles.brandLogo}
              resizeMode="contain"
              accessibilityLabel="Logo OneRed"
            />
          </View>

          <View style={styles.intro}>
            <Text style={styles.title}>Bienvenido</Text>
            <Text style={styles.subtitle}>Inicia sesión para continuar</Text>
          </View>

          <View style={styles.formCard}>
            <View style={styles.inputRow}>
              <View style={styles.userIconBox} accessibilityLabel="Ícono de cédula o ID">
                <View style={styles.userHead} />
                <View style={styles.userShoulders} />
              </View>

              <TextInput
                style={styles.input}
                value={clientId}
                onChangeText={(value) => {
                  setClientId(value);
                  setError('');
                }}
                placeholder="Coloque su ID"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="number-pad"
                returnKeyType="next"
                accessibilityLabel="ID"
              />
            </View>

            <View style={[styles.inputRow, styles.passwordRow]}>
              <View style={styles.lockIconBox} accessibilityLabel="Ícono de contraseña">
                <View style={styles.lockShackle} />
                <View style={styles.lockBody} />
              </View>

              <TextInput
                style={styles.passwordInput}
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  setError('');
                }}
                placeholder="Contraseña"
                placeholderTextColor="#64748b"
                secureTextEntry={!passwordVisible}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                accessibilityLabel="Contraseña"
              />

              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={passwordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                onPress={() => setPasswordVisible((visible) => !visible)}
                style={styles.visibilityButton}
              >
                <View style={styles.eyeIconBox}>
                  <View style={styles.eyeOuter} />
                  <View style={styles.eyePupil} />
                  {!passwordVisible && <View style={styles.eyeSlash} />}
                </View>
              </TouchableOpacity>
            </View>

            {!!error && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {error}
              </Text>
            )}

            <TouchableOpacity
              accessibilityRole="button"
              activeOpacity={0.88}
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <View style={styles.loginButtonContent}>
                  <Text style={styles.loginButtonText}>Iniciar sesión</Text>
                  <Text style={styles.loginArrow}>→</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rememberPassword }}
              onPress={() => setRememberPassword((prev) => !prev)}
              style={styles.rememberRow}
              activeOpacity={0.8}
            >
              <View style={[styles.checkboxBox, rememberPassword && styles.checkboxBoxChecked]}>
                {rememberPassword && <Text style={styles.checkmarkText}>✓</Text>}
              </View>
              <Text style={styles.rememberText}>Recordar contraseña</Text>
            </TouchableOpacity>

            <View style={styles.accountActionsGroup}>
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  setError('');
                  setActivateModalVisible(true);
                }}
                style={styles.activateButton}
              >
                <Text style={styles.activateText}>Activar mi cuenta</Text>
              </TouchableOpacity>

              <TouchableOpacity
                accessibilityRole="button"
                onPress={handleForgotPress}
                style={styles.forgotButton}
              >
                <Text style={styles.forgotText}>¿Olvidaste tu contraseña?</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.quickPaySection}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Pagar factura"
              activeOpacity={0.88}
              onPress={() => {
                setError('');
                setQuickPayVisible(true);
              }}
              style={styles.quickPayButton}
            >
              <View style={styles.quickPayLeft}>
                <View style={styles.quickPayDot} />
                <View>
                  <Text style={styles.quickPayText}>Pagar factura</Text>
                  <Text style={styles.quickPaySubtext}>Consulta y pago rápido sin iniciar sesión</Text>
                </View>
              </View>
              <Text style={styles.quickPayChevron}>›</Text>
            </TouchableOpacity>
          </View>
        </View>

        <Modal
          visible={resetModalVisible}
          animationType="fade"
          transparent
          onRequestClose={() => {
            if (!resetLoading) {
              setResetModalVisible(false);
              setResetCodeSent(false);
            }
          }}
        >
          <View style={styles.resetBackdrop}>
            <View style={styles.resetCard}>
              {!resetCodeSent ? (
                <>
                  <Text style={styles.resetTitle}>Recuperar contraseña</Text>
                  <Text style={styles.resetSubtitle}>
                    Ingresa tu Cédula o ID para consultar si tienes teléfono o correo disponible y enviarte el código de recuperación.
                  </Text>

                  <TextInput
                    style={styles.resetInput}
                    value={resetIdentifier}
                    onChangeText={(value) => {
                      setResetIdentifier(value);
                      if (resetFeedback) setResetFeedback(null);
                      if (channelOptions.length > 0) setChannelOptions([]);
                    }}
                    placeholder="Cédula o ID"
                    placeholderTextColor="#64748b"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="number-pad"
                    editable={!resetLoading}
                    returnKeyType="send"
                    onSubmitEditing={() => handleSubmitPasswordReset()}
                  />

                  {!!resetFeedback && (
                    <Text
                      style={[
                        styles.resetFeedbackText,
                        resetFeedback.type === 'success'
                          ? styles.resetSuccessText
                          : styles.resetErrorText,
                      ]}
                    >
                      {resetFeedback.message}
                    </Text>
                  )}

                  {channelOptions.length > 0 && (
                    <View style={styles.channelOptionsContainer}>
                      {channelOptions.map((opcion) => (
                        <TouchableOpacity
                          key={opcion.canal}
                          accessibilityRole="button"
                          style={styles.resetSecondaryBtn}
                          onPress={() => handleSubmitPasswordReset(opcion.canal)}
                          disabled={resetLoading}
                        >
                          <Text style={styles.resetSecondaryText}>{opcion.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}

                  {channelOptions.length === 0 && (
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={[styles.resetSubmitBtn, resetLoading && styles.loginButtonDisabled]}
                      onPress={() => handleSubmitPasswordReset()}
                      disabled={resetLoading}
                    >
                      {resetLoading ? (
                        <ActivityIndicator color="#ffffff" />
                      ) : (
                        <Text style={styles.resetSubmitText}>Enviar enlace de recuperación</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </>
              ) : (
                <View style={{ gap: 10 }}>
                  <Text style={styles.resetTitle}>Coloque aquí el código de recuperación</Text>

                  <TextInput
                    style={styles.resetInput}
                    value={resetCode}
                    onChangeText={(val) => {
                      setResetCode(val);
                      if (resetFeedback) setResetFeedback(null);
                    }}
                    placeholder="Código de 6 dígitos"
                    placeholderTextColor="#64748b"
                    keyboardType="number-pad"
                    maxLength={6}
                    editable={!resetLoading}
                  />

                  <TextInput
                    style={styles.resetInput}
                    value={newPassword}
                    onChangeText={(val) => {
                      setNewPassword(val);
                      if (resetFeedback) setResetFeedback(null);
                    }}
                    placeholder="Nueva contraseña"
                    placeholderTextColor="#64748b"
                    secureTextEntry
                    editable={!resetLoading}
                  />

                  <TextInput
                    style={styles.resetInput}
                    value={confirmPassword}
                    onChangeText={(val) => {
                      setConfirmPassword(val);
                      if (resetFeedback) setResetFeedback(null);
                    }}
                    placeholder="Confirmar nueva contraseña"
                    placeholderTextColor="#64748b"
                    secureTextEntry
                    editable={!resetLoading}
                  />

                  {!!resetFeedback && (
                    <Text
                      style={[
                        styles.resetFeedbackText,
                        resetFeedback.type === 'success'
                          ? styles.resetSuccessText
                          : styles.resetErrorText,
                      ]}
                    >
                      {resetFeedback.message}
                    </Text>
                  )}

                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.resetSubmitBtn, resetLoading && styles.loginButtonDisabled]}
                    onPress={handleConfirmPasswordReset}
                    disabled={resetLoading}
                  >
                    {resetLoading ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={styles.resetSubmitText}>Guardar nueva contraseña</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              <TouchableOpacity
                accessibilityRole="button"
                style={styles.resetCancelBtn}
                onPress={() => {
                  setResetModalVisible(false);
                  setResetCodeSent(false);
                }}
                disabled={resetLoading}
              >
                <Text style={styles.resetCancelText}>Cerrar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <ConsultaRapidaModal
          visible={quickPayVisible}
          apiBaseUrl={resolvedApiBaseUrl}
          initialClientId={clientId.trim()}
          onClose={() => setQuickPayVisible(false)}
        />

        <ActivarCuentaModal
          visible={activateModalVisible}
          onClose={() => setActivateModalVisible(false)}
          apiBaseUrl={resolvedApiBaseUrl}
          initialClientId={clientId.trim()}
          onActivated={async (data) => {
            setActivateModalVisible(false);
            if (onActivated) {
              await onActivated(data);
            } else {
              Alert.alert(
                'Cuenta activada',
                'Tu cuenta fue activada. Ya puedes iniciar sesión con tu contraseña.'
              );
            }
          }}
        />

        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>
            <Text style={styles.footerBlue}>SIEMPRE</Text>{' '}
            <Text style={styles.footerBlack}>CONECTADO</Text>
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>
);
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  keyboardView: {
    flex: 1,
  },
  decorLayer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  topOval: {
    position: 'absolute',
    width: 440,
    height: 250,
    borderRadius: 220,
    backgroundColor: 'rgba(16, 44, 89, 0.06)',
    top: -115,
    left: -80,
    transform: [{ rotate: '-10deg' }],
  },
  blueStripe: {
    position: 'absolute',
    height: 6,
    borderRadius: 999,
    transform: [{ rotate: '-18deg' }],
  },
  stripeOne: {
    width: 220,
    backgroundColor: 'rgba(21, 94, 239, 0.14)',
    top: 120,
    right: -45,
  },
  stripeTwo: {
    width: 170,
    backgroundColor: 'rgba(16, 44, 89, 0.11)',
    top: 140,
    right: -35,
  },
  stripeThree: {
    width: 190,
    backgroundColor: 'rgba(21, 94, 239, 0.12)',
    bottom: 135,
    left: -40,
  },
  bottomOval: {
    position: 'absolute',
    width: 460,
    height: 240,
    borderRadius: 230,
    backgroundColor: 'rgba(21, 94, 239, 0.06)',
    bottom: -135,
    right: -85,
    transform: [{ rotate: '-8deg' }],
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
  },
  mainSection: {
    flex: 1,
    justifyContent: 'center',
  },
  brandHeader: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  brandLogo: {
    width: 240,
    height: 110,
  },
  intro: {
    alignItems: 'center',
    marginBottom: 22,
  },
  title: {
    color: '#102c59',
    fontSize: 32,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: '#475569',
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 6,
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  inputRow: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 14,
  },
  passwordRow: {
    marginTop: 14,
  },
  userIconBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  userHead: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#111827',
    marginBottom: 2,
  },
  userShoulders: {
    width: 16,
    height: 7,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: '#111827',
  },
  lockIconBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginRight: 10,
  },
  lockShackle: {
    width: 11,
    height: 8,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderWidth: 1.8,
    borderBottomWidth: 0,
    borderColor: '#111827',
    marginBottom: -1,
  },
  lockBody: {
    width: 15,
    height: 10,
    borderRadius: 2.5,
    backgroundColor: '#111827',
  },
  input: {
    flex: 1,
    height: 52,
    color: '#111827',
    fontSize: 15,
  },
  passwordInput: {
    flex: 1,
    height: 52,
    color: '#111827',
    fontSize: 15,
  },
  visibilityButton: {
    paddingLeft: 8,
    paddingVertical: 8,
  },
  eyeIconBox: {
    width: 24,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeOuter: {
    width: 20,
    height: 12,
    borderRadius: 10,
    borderWidth: 1.7,
    borderColor: '#111827',
    backgroundColor: '#ffffff',
  },
  eyePupil: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#111827',
  },
  eyeSlash: {
    position: 'absolute',
    width: 22,
    height: 1.8,
    backgroundColor: '#111827',
    transform: [{ rotate: '-32deg' }],
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 10,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#64748b',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  checkboxBoxChecked: {
    backgroundColor: '#155eef',
    borderColor: '#155eef',
  },
  checkmarkText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  rememberText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  errorText: {
    color: '#b42318',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 12,
    textAlign: 'center',
  },
  loginButton: {
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 27,
    backgroundColor: '#155eef',
    marginTop: 20,
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loginButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  loginArrow: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '800',
  },
  quickPaySection: {
    marginTop: 14,
  },
  quickPayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#1d6fe8',
    borderRadius: 18,
    paddingVertical: 13,
    paddingHorizontal: 16,
    shadowColor: '#102c59',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  quickPayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  quickPayDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1d6fe8',
  },
  quickPayText: {
    color: '#102c59',
    fontSize: 15,
    fontWeight: '800',
  },
  quickPaySubtext: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  quickPayChevron: {
    color: '#1d6fe8',
    fontSize: 22,
    fontWeight: '700',
  },
  accountActionsGroup: {
    gap: 6,
    marginTop: 12,
  },
  activateButton: {
    alignItems: 'center',
    marginTop: 4,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#155eef',
    backgroundColor: '#eff6ff',
  },
  activateText: {
    color: '#155eef',
    fontSize: 14,
    fontWeight: '700',
  },
  forgotButton: {
    alignItems: 'center',
    marginTop: 10,
    paddingVertical: 4,
  },
  forgotText: {
    color: '#102c59',
    fontSize: 13,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  channelOptionsContainer: {
    marginTop: 10,
    gap: 8,
  },
  resetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 44, 89, 0.52)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  resetCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  resetTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#102c59',
  },
  resetSubtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: '#475569',
    marginTop: 6,
    marginBottom: 14,
  },
  resetInput: {
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#111827',
  },
  resetFeedbackText: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 10,
    fontWeight: '600',
  },
  resetSuccessText: {
    color: '#15803d',
  },
  resetErrorText: {
    color: '#b42318',
  },
  resetSubmitBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: '#155eef',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  resetSubmitText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
  resetSecondaryBtn: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#155eef',
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  resetSecondaryText: {
    color: '#155eef',
    fontSize: 13,
    fontWeight: '700',
  },
  resetCancelBtn: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 6,
  },
  resetCancelText: {
    color: '#475569',
    fontSize: 13,
    fontWeight: '700',
  },
  footerContainer: {
    paddingTop: 18,
    paddingBottom: 4,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 13,
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  footerBlue: {
    color: '#155eef',
    fontWeight: '800',
  },
  footerBlack: {
    color: '#111827',
    fontWeight: '800',
  },
});