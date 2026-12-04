import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { NotificationsModal } from '../../components/NotificationsModal';
import { CandidateAvatar } from '../../components/CandidateAvatar';
import { calculateProfileStrength } from '../../utils/profileStrength';

export const AssessmentScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const getAssessmentUrl = () => {
    const baseUrl = 'https://jobportal.plantgreeninertia.com/technical-assessment.html';
    if (user?.email) {
      return `${baseUrl}?email=${encodeURIComponent(user.email)}`;
    }
    return baseUrl;
  };

  const profileStrength = user?.profile_strength ?? calculateProfileStrength(user);

  const handleCopyLink = async () => {
    if (profileStrength < 80) {
      showAlert({
        title: 'Profile 80% Required',
        message: `Your profile is currently ${profileStrength}% complete. Please complete at least 80% of your profile before copying the assessment link.`,
        type: 'warning',
        buttons: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Complete Profile',
            onPress: () => navigation.navigate('Profile'),
          },
        ],
      });
      return;
    }

    const url = getAssessmentUrl();
    try {
      await Clipboard.setStringAsync(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
      showAlert({
        title: 'Link Copied',
        message: 'Assessment link copied to clipboard.\n\nOpen Google Chrome or Microsoft Edge on your laptop or desktop computer to begin.',
        type: 'success',
      });
    } catch {
      showAlert({ title: 'Assessment Link', message: url, type: 'info' });
    }
  };

  return (
    <View style={styles.screen}>
      {/* Top App Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.brandRow}>
          <ExpoImage
            source={require('../../../assets/pgi logo.png')}
            style={styles.headerLogo}
            contentFit="contain"
          />
          <View style={styles.brandTextCol}>
            <Text style={styles.headerTitle}>PGI Placement</Text>
            <Text style={styles.headerSubtitle}>AI Assessment Suite</Text>
          </View>
        </View>

        <View style={styles.topActionsRow}>
          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => setShowNotificationsModal(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="notifications-outline" size={20} color="#1e293b" />
            <View style={styles.notifBadge} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatarWrapper}
            onPress={() => navigation.navigate('Profile')}
            activeOpacity={0.8}
          >
            <CandidateAvatar
              uri={user?.photo_url}
              name={user?.full_name}
              size={36}
              borderRadius={18}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Centered Desktop-Only Card */}
      <View style={[styles.centerContainer, { paddingBottom: Math.max(insets.bottom + 64, 80) }]}>
        <View style={styles.card}>
          <View style={styles.iconBox}>
            <Ionicons name="laptop-outline" size={28} color="#1e293b" />
          </View>

          <Text style={styles.title}>Use a laptop or desktop</Text>

          <Text style={styles.subtitle}>
            The assessment can only be taken on a laptop or desktop computer.
          </Text>

          <View style={styles.namePill}>
            <Text style={styles.nameLabel}>Name</Text>
            <Text style={styles.nameValue} numberOfLines={1}>
              {user?.full_name || 'Student'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.copyBtn}
            onPress={handleCopyLink}
            activeOpacity={0.85}
          >
            <Ionicons
              name={copied ? 'checkmark-outline' : 'link-outline'}
              size={18}
              color="#ffffff"
              style={{ marginRight: 8 }}
            />
            <Text style={styles.copyBtnText}>
              {copied ? 'Link copied' : 'Copy link'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <NotificationsModal
        visible={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        navigation={navigation}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerLogo: {
    width: 32,
    height: 32,
    marginRight: 10,
  },
  brandTextCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1,
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#dc2626',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  avatarWrapper: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },
  iconBox: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
    paddingHorizontal: 8,
  },
  namePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 22,
    gap: 8,
    maxWidth: '100%',
  },
  nameLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  nameValue: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    flexShrink: 1,
  },
  copyBtn: {
    width: '100%',
    height: 48,
    backgroundColor: '#14532d',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
  },
});
