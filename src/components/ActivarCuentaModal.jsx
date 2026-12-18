import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { API_BASE_URL } from '../config/api';

export interface ActivarCuentaModalProps {
  visible: boolean;
  onClose: () => void;
  apiBaseUrl?: string;
  onActivated?: (data: any) => Promise<void> | void;
  initialClientId?: string;
}

export default function ActivarCuentaModal({
  visible,
  onClose,
  apiBaseUrl,
  onActivated,
  initialClientId = '',
}: ActivarCuentaModalProps) {
  const [clientId, setClientId] = useState(initialClientId);
  const [identification, setIdentification] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setClientId(initialClientId);
      setErrorMsg('');
    }
  }, [visible, initialClientId]);

  const handleActivate = async () => {
    setErrorMsg('');
    const cleanId = clientId.trim();
    const cleanIdentification = identification.trim();

    if (!/^\d{1,32}$/.test(cleanId)) {
      setErrorMsg('Ingresa un ID de cliente válido.');
      return;
    }

    if (!cleanIdentification) {
      setErrorMsg('Ingresa tu número de identificación.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    const baseUrl = String(
      apiBaseUrl || API_BASE_URL || 'http://localhost:3001'
    ).replace(/\/+$/, '');

    setSubmitting(true);
    try {
      const response = await fetch(`${baseUrl}/api/auth/activar`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          clientId: cleanId,
          identification: cleanIdentification,
          password,
        }),
      });

      const rawText = await response.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!response.ok || !data?.exito) {
        setErrorMsg(
          data?.mensaje ||
            `No se pudo activar la cuenta (HTTP ${response.status}).`
        );
        return;
      }

      setPassword('');
      setIdentification('');
      if (typeof onActivated === 'function') {
        await onActivated(data);
      }
      onClose();
    } catch {
      setErrorMsg('Error de conexión con el servidor.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Activar mi cuenta</Text>
          <Text style={styles.subtitle}>
            Ingresa tu ID de cliente, tu número de identificación y tu contraseña (mínimo 6 caracteres).
          </Text>

          <Text style={styles.label}>ID de cliente</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej. 768"
            keyboardType="number-pad"
            value={clientId}
            onChangeText={(value) => {
              setClientId(value);
              if (errorMsg) setErrorMsg('');
            }}
            editable={!submitting}
          />

          <Text style={styles.label}>N° Identificación</Text>
          <TextInput
            style={styles.input}
            placeholder="Cédula o documento registrado"
            autoCapitalize="none"
            autoCorrect={false}
            value={identification}
            onChangeText={(value) => {
              setIdentification(value);
              if (errorMsg) setErrorMsg('');
            }}
            editable={!submitting}
          />

          <Text style={styles.label}>Contraseña (mínimo 6 caracteres)</Text>
          <View style={styles.passwordRow}>
            <TextInput
              style={[styles.input, styles.passwordInput]}
              placeholder="Mínimo 6 caracteres"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (errorMsg) setErrorMsg('');
              }}
              editable={!submitting}
            />
            <Pressable
              style={styles.toggleBtn}
              onPress={() => setShowPassword((prev) => !prev)}
              disabled={submitting}
            >
              <Text style={styles.toggleText}>{showPassword ? 'Ocultar' : 'Ver'}</Text>
            </Pressable>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <Pressable
            style={[styles.primaryBtn, submitting && styles.disabledBtn]}
            onPress={handleActivate}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>Activar cuenta</Text>
            )}
          </Pressable>

          <Pressable style={styles.cancelBtn} onPress={onClose} disabled={submitting}>
            <Text style={styles.cancelText}>Volver al login</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13,
    color: '#555',
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f0f0f0',
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorText: {
    color: '#c62828',
    fontSize: 13,
    marginTop: 10,
  },
  primaryBtn: {
    marginTop: 16,
    backgroundColor: '#0d6efd',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  cancelBtn: {
    marginTop: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  cancelText: {
    color: '#555',
    fontSize: 14,
  },
  disabledBtn: {
    opacity: 0.6,
  },
});