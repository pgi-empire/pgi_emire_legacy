import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { API_BASE } from '../services/api';

export const cleanPhotoUrl = (rawUrl?: string | null): string | null => {
  if (!rawUrl) return null;
  let trimmed = rawUrl.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  // If backend returns a relative avatar path e.g. "/api/avatar/...", resolve it against API_BASE
  if (trimmed.startsWith('/')) {
    trimmed = `${API_BASE}${trimmed}`;
  }
  // Strip trailing question marks and slashes
  return trimmed.replace(/\?+$/, '').trim();
};

export const getInitials = (name?: string | null): string => {
  if (!name) return 'ST';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (name[0] || 'S').toUpperCase();
};

const MONOGRAM_PALETTES = [
  { bg: '#dcfce7', text: '#166534' }, // Emerald
  { bg: '#e0f2fe', text: '#0369a1' }, // Sky
  { bg: '#fef3c7', text: '#b45309' }, // Amber
  { bg: '#fce7f3', text: '#be185d' }, // Rose
  { bg: '#ede9fe', text: '#6d28d9' }, // Purple
  { bg: '#ccfbf1', text: '#0f766e' }, // Teal
];

export const getAvatarPalette = (name?: string | null) => {
  if (!name) return MONOGRAM_PALETTES[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % MONOGRAM_PALETTES.length;
  return MONOGRAM_PALETTES[index];
};

interface CandidateAvatarProps {
  uri?: string | null;
  name?: string | null;
  size?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  colorPair?: { bg: string; text: string };
}

export const CandidateAvatar: React.FC<CandidateAvatarProps> = ({
  uri,
  name,
  size = 46,
  borderRadius = 12,
  style,
  colorPair,
}) => {
  const [loadFailed, setLoadFailed] = useState(false);
  const cleanedUri = cleanPhotoUrl(uri);
  const palette = colorPair || getAvatarPalette(name);
  const initials = getInitials(name);

  // Reset failure status if URI changes
  useEffect(() => {
    setLoadFailed(false);
  }, [cleanedUri]);

  const boxStyle: ViewStyle = {
    width: size,
    height: size,
    borderRadius,
    overflow: 'hidden',
    backgroundColor: palette.bg,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  };

  return (
    <View style={[boxStyle, style]}>
      {/* Background Monogram is always present */}
      <Text
        style={{
          fontSize: Math.round(size * 0.36),
          fontWeight: '900',
          color: palette.text,
          letterSpacing: 0.5,
        }}
      >
        {initials}
      </Text>

      {/* Profile Photo rendered on top if available */}
      {cleanedUri && !loadFailed ? (
        <ExpoImage
          source={{ uri: cleanedUri }}
          style={[
            StyleSheet.absoluteFill,
            { width: size, height: size, borderRadius },
          ]}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
          onError={() => setLoadFailed(true)}
        />
      ) : null}
    </View>
  );
};
