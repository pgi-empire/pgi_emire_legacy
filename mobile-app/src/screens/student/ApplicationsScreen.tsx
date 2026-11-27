import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { Application } from '../../types';

export const ApplicationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, refreshProfile } = useAuth();

  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const mountTime = useRef(Date.now());

  const loadApplications = useCallback(async (force = false) => {
    try {
      const res = await apiCache.get<{ applications: Application[] }>('/api/student/applications', {
        forceRefresh: force,
        ttlMs: 2 * 60 * 1000,
        onBackgroundUpdate: (fresh) => {
          if (fresh?.applications) setApplications(fresh.applications);
        },
      });
      if (res?.applications) {
        setApplications(res.applications);
      }
      if (__DEV__) {
        console.log('[Perf] ApplicationsScreen data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err) {
      console.warn('Applications fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] ApplicationsScreen first render:', Date.now() - mountTime.current, 'ms');
    }
    loadApplications();
  }, [loadApplications]);

  const onRefresh = () => {
    setRefreshing(true);
    refreshProfile().catch(() => {});
    loadApplications(true);
  };

  const handleConfirmPlacement = async (companyId: string, companyName: string) => {
    showAlert(
      'Confirm Offer Acceptance',
      `Accepting the placement offer from ${companyName} will mark you as Placed in the Placement Portal Hall of Fame. Do you wish to proceed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Accept & Confirm',
          style: 'default',
          onPress: async () => {
            setConfirming(true);
            try {
              await api.post('/api/student/confirm-placement', { company_id: companyId });
              showAlert('Congratulations!', `You are officially placed at ${companyName}! You have been added to the Hall of Fame.`);
              await refreshProfile();
              await loadApplications(true);
            } catch (err: any) {
              showAlert('Confirmation Failed', err.message || 'Could not confirm placement.');
            } finally {
              setConfirming(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <Header
        title="Placement Offers & Status"
        showBack
        onBack={() => navigation.goBack()}
      />

      {/* Hall of fame / placed banner if already placed */}
      {user?.is_placed || user?.placed ? (
        <View style={styles.placedBanner}>
          <Ionicons name="trophy" size={24} color="#854d0e" />
          <View style={styles.placedTextCol}>
            <Text style={styles.placedTitle}>Placed at {user.placed_company_name || 'Partner Company'}!</Text>
            <Text style={styles.placedSub}>Your placement is confirmed. You are featured in the Hall of Fame.</Text>
          </View>
        </View>
      ) : null}

      <FlatList
        data={applications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        ListEmptyComponent={
          loading && applications.length === 0 ? (
            <View style={{ paddingVertical: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={{ marginTop: 12, fontSize: 13, color: '#64748b', fontWeight: '500' }}>
                Loading placement offers & shortlists...
              </Text>
            </View>
          ) : (
            <EmptyState
              icon="briefcase-outline"
              title="No Placement Offers Yet"
              description="Corporate recruiters review student profiles and verified assessment scores directly. When a partner company shortlists your profile or extends an offer, it will appear here."
              actionTitle="View Partner Companies"
              onAction={() => navigation.navigate('Companies')}
            />
          )
        }
        renderItem={({ item }) => {
          return (
            <Card style={styles.appCard} variant="elevated">
              <View style={styles.appHeader}>
                <View style={styles.companyIcon}>
                  <Text style={styles.companyInitial}>
                    {(item.company_name || 'C').charAt(0)}
                  </Text>
                </View>
                <View style={styles.appInfo}>
                  <Text style={styles.companyName} numberOfLines={1}>
                    {item.company_name || 'Partner Company'}
                  </Text>
                  <Text style={styles.roleText}>Role: {item.role || 'Graduate Trainee'}</Text>
                  <Text style={styles.statusText}>
                    Status: {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Active'}
                  </Text>
                </View>
                <Badge label={user?.company_confirmed_hire ? "Offer Extended" : "Shortlisted"} variant="success" size="sm" />
              </View>

              {/* Recruiter Selection / Offer Confirmation Box */}
              {user?.company_confirmed_hire && !user?.is_placed ? (
                <View style={styles.offerBox}>
                  <View style={styles.offerHeader}>
                    <Ionicons name="sparkles" size={18} color="#15803d" />
                    <Text style={styles.offerTitle}>Official Offer Extended!</Text>
                  </View>
                  <Text style={styles.offerDesc}>
                    {item.company_name} has selected your profile for placement. Confirm acceptance below to finalize your hiring.
                  </Text>
                  <Button
                    title="Confirm Placement Offer"
                    size="sm"
                    variant="primary"
                    loading={confirming}
                    onPress={() => handleConfirmPlacement(item.company_id, item.company_name || 'Company')}
                    icon={<Ionicons name="checkmark-done-circle" size={16} color="#ffffff" />}
                    style={styles.confirmBtn}
                  />
                </View>
              ) : null}
            </Card>
          );
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  placedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.goldLight,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    gap: 12,
  },
  placedTextCol: {
    flex: 1,
  },
  placedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#854d0e',
  },
  placedSub: {
    fontSize: 12,
    color: '#a16207',
    marginTop: 2,
  },
  listContent: {
    padding: 16,
    gap: 14,
  },
  appCard: {
    padding: 16,
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  companyIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  companyInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  appInfo: {
    flex: 1,
  },
  companyName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 2,
  },
  roleText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: '600',
    marginBottom: 2,
  },
  statusText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
  offerBox: {
    marginTop: 14,
    backgroundColor: '#dcfce7',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#86efac',
  },
  offerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  offerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#15803d',
  },
  offerDesc: {
    fontSize: 12,
    color: '#166534',
    lineHeight: 16,
    marginBottom: 10,
  },
  confirmBtn: {
    alignSelf: 'flex-start',
  },
});
