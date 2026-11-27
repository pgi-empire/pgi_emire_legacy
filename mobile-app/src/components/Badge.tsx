import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { colors } from '../theme/colors';

interface BadgeProps {
  label: string;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'gold' | 'neutral';
  size?: 'sm' | 'md';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'neutral',
  size = 'md',
  style,
  textStyle,
}) => {
  const getContainerStyle = (): ViewStyle => {
    switch (variant) {
      case 'success':
        return styles.success;
      case 'warning':
        return styles.warning;
      case 'danger':
        return styles.danger;
      case 'info':
        return styles.info;
      case 'gold':
        return styles.gold;
      case 'neutral':
      default:
        return styles.neutral;
    }
  };

  const getLabelStyle = (): TextStyle => {
    switch (variant) {
      case 'success':
        return styles.successText;
      case 'warning':
        return styles.warningText;
      case 'danger':
        return styles.dangerText;
      case 'info':
        return styles.infoText;
      case 'gold':
        return styles.goldText;
      case 'neutral':
      default:
        return styles.neutralText;
    }
  };

  return (
    <View
      style={[
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        getContainerStyle(),
        style,
      ]}
    >
      <Text style={[styles.text, getLabelStyle(), textStyle]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: {
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  md: {
    paddingVertical: 5,
    paddingHorizontal: 12,
  },
  text: {
    fontWeight: '700',
    fontSize: 12,
  },
  success: {
    backgroundColor: colors.successBg,
    borderColor: '#86efac',
    borderWidth: 1,
  },
  successText: {
    color: '#15803d',
  },
  warning: {
    backgroundColor: colors.warningBg,
    borderColor: '#fde68a',
    borderWidth: 1,
  },
  warningText: {
    color: '#b45309',
  },
  danger: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
    borderWidth: 1,
  },
  dangerText: {
    color: '#b91c1c',
  },
  info: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primaryBorder,
    borderWidth: 1,
  },
  infoText: {
    color: colors.primary,
  },
  gold: {
    backgroundColor: colors.goldLight,
    borderColor: colors.goldBorder,
    borderWidth: 1,
  },
  goldText: {
    color: '#854d0e',
  },
  neutral: {
    backgroundColor: '#f3f4f6',
    borderColor: '#e5e7eb',
    borderWidth: 1,
  },
  neutralText: {
    color: '#4b5563',
  },
});
