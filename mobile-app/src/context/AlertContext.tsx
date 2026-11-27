import React, { createContext, useContext, useState, useRef, useCallback, useEffect, useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Easing,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

export type AlertType = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

export interface AlertConfig {
  title: string;
  message?: string;
  type?: AlertType;
  icon?: keyof typeof Ionicons.glyphMap;
  buttons?: AlertButton[];
  cancelable?: boolean;
}

interface AlertContextValue {
  showAlert: (
    configOrTitle: string | AlertConfig,
    message?: string,
    buttons?: AlertButton[],
    options?: Partial<AlertConfig>
  ) => void;
  showSuccess: (title: string, message?: string, onOk?: () => void) => void;
  showError: (title: string, message?: string, onOk?: () => void) => void;
  showConfirm: (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText?: string,
    cancelText?: string,
    isDestructive?: boolean
  ) => void;
  hideAlert: () => void;
}

// Global reference for standalone invocations
let globalAlertHandler:
  | ((
      configOrTitle: string | AlertConfig,
      message?: string,
      buttons?: AlertButton[],
      options?: Partial<AlertConfig>
    ) => void)
  | null = null;

let globalHideHandler: (() => void) | null = null;

/**
 * Global showAlert function that can be imported and invoked anywhere,
 * directly replacing React Native's default Alert.alert(...).
 */
export const showAlert = (
  configOrTitle: string | AlertConfig,
  message?: string,
  buttons?: AlertButton[],
  options?: Partial<AlertConfig>
) => {
  if (globalAlertHandler) {
    globalAlertHandler(configOrTitle, message, buttons, options);
  } else {
    // Fallback if context not mounted yet
    if (typeof configOrTitle === 'string') {
      Alert.alert(configOrTitle, message, buttons as any);
    } else {
      Alert.alert(configOrTitle.title, configOrTitle.message, configOrTitle.buttons as any);
    }
  }
};

export const hideAlert = () => {
  if (globalHideHandler) {
    globalHideHandler();
  }
};

const AlertContext = createContext<AlertContextValue | null>(null);

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    // Provide graceful fallback
    return {
      showAlert,
      showSuccess: (title: string, msg?: string, onOk?: () => void) =>
        showAlert({ title, message: msg, type: 'success', buttons: [{ text: 'OK', onPress: onOk }] }),
      showError: (title: string, msg?: string, onOk?: () => void) =>
        showAlert({ title, message: msg, type: 'error', buttons: [{ text: 'OK', onPress: onOk }] }),
      showConfirm: (
        title: string,
        msg: string,
        onConfirm: () => void,
        confirmText = 'Confirm',
        cancelText = 'Cancel',
        isDestructive = false
      ) =>
        showAlert({
          title,
          message: msg,
          type: 'confirm',
          buttons: [
            { text: cancelText, style: 'cancel' },
            {
              text: confirmText,
              style: isDestructive ? 'destructive' : 'default',
              onPress: onConfirm,
            },
          ],
        }),
      hideAlert,
    };
  }
  return context;
};

// Helper to auto-infer alert type based on content
const inferAlertType = (title: string, message?: string, buttons?: AlertButton[]): AlertType => {
  const combined = `${title} ${message || ''}`.toLowerCase();

  if (buttons && buttons.length > 1) {
    return 'confirm';
  }

  if (
    combined.includes('success') ||
    combined.includes('congratulations') ||
    combined.includes('copied') ||
    combined.includes('updated') ||
    combined.includes('saved') ||
    combined.includes('uploaded') ||
    combined.includes('unlocked') ||
    combined.includes('confirmed')
  ) {
    return 'success';
  }

  if (
    combined.includes('error') ||
    combined.includes('failed') ||
    combined.includes('cannot') ||
    combined.includes('could not') ||
    combined.includes('unable')
  ) {
    return 'error';
  }

  if (
    combined.includes('warning') ||
    combined.includes('permission') ||
    combined.includes('required') ||
    combined.includes('duplicate') ||
    combined.includes('notice')
  ) {
    return 'warning';
  }

  return 'info';
};

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<AlertConfig>({ title: '' });

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.88)).current;

  const dismiss = useCallback(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 0.9,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
    });
  }, [fadeAnim, scaleAnim]);

  const triggerAlert = useCallback(
    (
      configOrTitle: string | AlertConfig,
      message?: string,
      buttons?: AlertButton[],
      options?: Partial<AlertConfig>
    ) => {
      let resolvedConfig: AlertConfig;

      if (typeof configOrTitle === 'string') {
        const title = configOrTitle;
        const autoType = options?.type || inferAlertType(title, message, buttons);
        resolvedConfig = {
          title,
          message,
          type: autoType,
          buttons: buttons || [{ text: 'OK', style: 'default' }],
          cancelable: options?.cancelable ?? true,
          icon: options?.icon,
        };
      } else {
        const autoType = configOrTitle.type || inferAlertType(configOrTitle.title, configOrTitle.message, configOrTitle.buttons);
        resolvedConfig = {
          ...configOrTitle,
          type: autoType,
          buttons: configOrTitle.buttons || [{ text: 'OK', style: 'default' }],
          cancelable: configOrTitle.cancelable ?? true,
        };
      }

      setConfig(resolvedConfig);
      setVisible(true);

      fadeAnim.setValue(0);
      scaleAnim.setValue(0.86);

      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 70,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [fadeAnim, scaleAnim]
  );

  useEffect(() => {
    globalAlertHandler = triggerAlert;
    globalHideHandler = dismiss;
    return () => {
      globalAlertHandler = null;
      globalHideHandler = null;
    };
  }, [triggerAlert, dismiss]);

  const handleButtonPress = (btn: AlertButton) => {
    dismiss();
    if (btn.onPress) {
      setTimeout(() => {
        btn.onPress?.();
      }, 100);
    }
  };

  const showSuccess = useCallback((title: string, msg?: string, onOk?: () => void) => {
    triggerAlert({
      title,
      message: msg,
      type: 'success',
      buttons: [{ text: 'Great!', style: 'default', onPress: onOk }],
    });
  }, [triggerAlert]);

  const showError = useCallback((title: string, msg?: string, onOk?: () => void) => {
    triggerAlert({
      title,
      message: msg,
      type: 'error',
      buttons: [{ text: 'Understood', style: 'default', onPress: onOk }],
    });
  }, [triggerAlert]);

  const showConfirm = useCallback((
    title: string,
    msg: string,
    onConfirm: () => void,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    isDestructive = false
  ) => {
    triggerAlert({
      title,
      message: msg,
      type: 'confirm',
      buttons: [
        { text: cancelText, style: 'cancel' },
        {
          text: confirmText,
          style: isDestructive ? 'destructive' : 'default',
          onPress: onConfirm,
        },
      ],
    });
  }, [triggerAlert]);

  // Determine icon & theme colors based on type
  const type = config.type || 'info';

  let iconName: keyof typeof Ionicons.glyphMap = 'information-circle';
  let iconColor = '#003b1b';
  let iconBg = '#f0fdf4';
  let iconBorder = '#bbf7d0';

  if (type === 'success') {
    iconName = 'checkmark-circle';
    iconColor = '#059669';
    iconBg = '#ecfdf5';
    iconBorder = '#a7f3d0';
  } else if (type === 'error') {
    iconName = 'alert-circle';
    iconColor = '#dc2626';
    iconBg = '#fef2f2';
    iconBorder = '#fecaca';
  } else if (type === 'warning') {
    iconName = 'warning';
    iconColor = '#d97706';
    iconBg = '#fffbeb';
    iconBorder = '#fde68a';
  } else if (type === 'confirm') {
    const isLogoutOrDelete =
      config.title.toLowerCase().includes('sign out') ||
      config.title.toLowerCase().includes('logout') ||
      config.title.toLowerCase().includes('hide') ||
      config.title.toLowerCase().includes('remove') ||
      config.title.toLowerCase().includes('delete');

    if (isLogoutOrDelete) {
      iconName = 'log-out-outline';
      iconColor = '#e11d48';
      iconBg = '#fff1f2';
      iconBorder = '#fecdd3';
    } else {
      iconName = 'help-circle-outline';
      iconColor = '#003b1b';
      iconBg = '#ecfdf5';
      iconBorder = '#a7f3d0';
    }
  }

  // Allow custom icon override
  if (config.icon) {
    iconName = config.icon;
  }

  const buttons = config.buttons && config.buttons.length > 0
    ? config.buttons
    : [{ text: 'OK', style: 'default' as const }];

  const isMultipleButtons = buttons.length === 2;

  const contextValue = useMemo(
    () => ({
      showAlert: triggerAlert,
      showSuccess,
      showError,
      showConfirm,
      hideAlert: dismiss,
    }),
    [triggerAlert, showSuccess, showError, showConfirm, dismiss]
  );

  return (
    <AlertContext.Provider value={contextValue}>
      {children}

      <Modal
        visible={visible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => {
          if (config.cancelable) dismiss();
        }}
      >
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => {
              if (config.cancelable) dismiss();
            }}
          />

          <Animated.View
            style={[
              styles.card,
              {
                opacity: fadeAnim,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            {/* Top Glowing Icon Badge */}
            <View style={[styles.iconContainer, { backgroundColor: iconBg, borderColor: iconBorder }]}>
              <Ionicons name={iconName} size={32} color={iconColor} />
            </View>

            {/* Alert Title */}
            <Text style={styles.title}>{config.title}</Text>

            {/* Alert Message */}
            {config.message ? (
              <Text style={styles.message}>{config.message}</Text>
            ) : null}

            {/* Buttons Row / Column */}
            <View style={isMultipleButtons ? styles.buttonRow : styles.buttonColumn}>
              {buttons.map((btn, index) => {
                const isCancel = btn.style === 'cancel';
                const isDestructive = btn.style === 'destructive';
                const isPrimary = !isCancel && !isDestructive;

                return (
                  <TouchableOpacity
                    key={index}
                    activeOpacity={0.82}
                    style={[
                      styles.buttonBase,
                      isMultipleButtons && styles.buttonFlex,
                      isCancel && styles.buttonCancel,
                      isDestructive && styles.buttonDestructive,
                      isPrimary && styles.buttonPrimary,
                    ]}
                    onPress={() => handleButtonPress(btn)}
                  >
                    <Text
                      style={[
                        styles.buttonTextBase,
                        isCancel && styles.buttonTextCancel,
                        isDestructive && styles.buttonTextDestructive,
                        isPrimary && styles.buttonTextPrimary,
                      ]}
                      numberOfLines={1}
                    >
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>
    </AlertContext.Provider>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 20, 10, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: Math.min(width - 48, 345),
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingTop: 26,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#002914',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 16,
  },
  iconContainer: {
    width: 62,
    height: 62,
    borderRadius: 31,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: -0.3,
    paddingHorizontal: 4,
  },
  message: {
    fontSize: 14,
    fontWeight: '500',
    color: '#475569',
    textAlign: 'center',
    lineHeight: 20.5,
    marginTop: 8,
    marginBottom: 18,
    paddingHorizontal: 6,
  },
  buttonRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  buttonColumn: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  buttonBase: {
    height: 47,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  buttonFlex: {
    flex: 1,
  },
  buttonPrimary: {
    backgroundColor: '#003b1b',
    borderWidth: 1,
    borderColor: '#002b13',
  },
  buttonDestructive: {
    backgroundColor: '#dc2626',
    borderWidth: 1,
    borderColor: '#b91c1c',
  },
  buttonCancel: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  buttonTextBase: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  buttonTextPrimary: {
    color: '#ffffff',
    fontWeight: '800',
  },
  buttonTextDestructive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  buttonTextCancel: {
    color: '#475569',
    fontWeight: '700',
  },
});
