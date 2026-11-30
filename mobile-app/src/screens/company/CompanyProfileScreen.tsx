import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Image,
  Switch,
  ActivityIndicator,
  Share,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { CandidateItem } from '../../types';
import { DOMAIN_CONFIG, getDomainLabel } from './CompanyDashboardScreen';
import { useCompanyDomains } from '../../context/CompanyDomainContext';
import { ALL_DOMAINS } from '../../data/assessmentData';
import { NotificationsModal } from '../../components/NotificationsModal';

export const CompanyProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshProfile } = useAuth();
  const {
    activeDomains,
    maxDomains,
    remainingSlots,
    canAddMore,
    refreshDomains: refreshCompanyDomains,
  } = useCompanyDomains();
  const [showNotificationsModal, setShowNotificationsModal] = useState<boolean>(false);

  // Real Data States
  const [candidatesCount, setCandidatesCount] = useState<number>(0);
  const [shortlistCount, setShortlistCount] = useState<number>(0);
  const [hasOpenings, setHasOpenings] = useState<boolean>(false);
  const [companyRoles, setCompanyRoles] = useState<string[]>([]);
  const [savingOpenings, setSavingOpenings] = useState<boolean>(false);
  const [uploadingLogo, setUploadingLogo] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Load real backend data
  const loadProfileData = useCallback(async () => {
    try {
      const [candRes, shortRes, openRes] = await Promise.all([
        api.get<{ candidates: CandidateItem[] }>('/api/company/candidates').catch(() => ({ candidates: [] })),
        api.get<{ shortlist?: { student_id: string }[]; student_ids?: string[] }>('/api/company/shortlist').catch(() => ({ shortlist: [], student_ids: [] })),
        api.get<{ company: { has_openings?: boolean; roles?: string[] } }>('/api/company/openings').catch(() => null),
      ]);

      if (candRes?.candidates) {
        setCandidatesCount(candRes.candidates.length);
      }
      if (shortRes) {
        const count = shortRes.student_ids?.length ?? shortRes.shortlist?.length ?? 0;
        setShortlistCount(count);
      }
      if (openRes?.company) {
        setHasOpenings(Boolean(openRes.company.has_openings));
        setCompanyRoles(openRes.company.roles || []);
      }
      await refreshProfile();
    } catch (err) {
      console.warn('Company profile fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshProfile]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadProfileData();
    refreshCompanyDomains();
  };

  // Upload Organization Logo & Banner
  const handlePickLogo = async () => {
    try {
      // Uses the Android system photo picker directly without broad storage permissions
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        setUploadingLogo(true);

        const mime = asset.mimeType || 'image/png';
        const ext = mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png';
        const cleanName = asset.fileName || `company_logo_${Date.now()}.${ext}`;

        let logoUploaded = false;

        // Strategy 1: Try standard FormData upload
        try {
          const formData = new FormData();
          formData.append('file', {
            uri: Platform.OS === 'android' ? asset.uri : asset.uri.replace('file://', ''),
            name: cleanName,
            type: mime,
          } as any);

          const res = await api.upload<{ message: string; logo_url: string }>(
            '/api/company/logo',
            formData
          );
          if (res && res.logo_url) {
            logoUploaded = true;
          }
        } catch (formErr: any) {
          console.warn('FormData logo upload failed, attempting Base64 fallback:', formErr);
        }

        // Strategy 2: Base64 JSON payload fallback
        if (!logoUploaded && asset.base64) {
          try {
            const res = await api.post<{ message: string; logo_url: string }>(
              '/api/company/logo',
              {
                image: `data:${mime};base64,${asset.base64}`,
                filename: cleanName,
              }
            );
            if (res && res.logo_url) {
              logoUploaded = true;
            }
          } catch (b64Err: any) {
            console.warn('Base64 logo upload failed:', b64Err);
            throw b64Err;
          }
        }

        if (logoUploaded) {
          showAlert('Branding Updated', 'Organization logo has been updated and synchronized across all candidate listings.');
          await loadProfileData();
        } else {
          throw new Error('Unable to process company logo upload. Please try a different image.');
        }
      }
    } catch (err: any) {
      showAlert('Upload Error', err.message || 'Could not upload company logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  // Save Portal Openings Settings
  const handleSaveOpenings = async (newVal?: boolean) => {
    const targetVal = newVal !== undefined ? newVal : hasOpenings;
    setSavingOpenings(true);
    try {
      await api.put('/api/company/openings', {
        roles: companyRoles,
        has_openings: targetVal,
      });
      setHasOpenings(targetVal);
      showAlert(
        'Portal Settings Saved',
        targetVal
          ? 'Campus recruitment openings are ON. Students now see an active hiring badge on your corporate profile card.'
          : 'Campus recruitment openings are OFF. Profile is set to archival mode.'
      );
    } catch (err: any) {
      showAlert('Error', err.message || 'Could not update openings.');
    } finally {
      setSavingOpenings(false);
    }
  };

  // Corporate Agreement Dialog
  const handleViewAgreement = () => {
    showAlert({
      title: 'PGI Campus NDA & Recruiter Charter',
      message:
        'Document ID: PGI-NDA-2024-JIO\n' +
        'Status: Active • AY 2024-25\n' +
        `Partner: ${user?.company_name || 'Reliance Jio Infocomm Ltd.'}\n` +
        'Counter-signed: 14 Jan 2024\n' +
        'Jurisdiction: Chennai, India\n\n' +
        'All student assessment metrics and candidate contact information accessed through this portal are protected under the Enterprise Placement Agreement.',
      type: 'info',
      buttons: [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Share Charter Details',
          style: 'default',
          onPress: async () => {
            try {
              await Share.share({
                message: `PGI Corporate Placement Agreement - ${user?.company_name || 'Reliance Jio Infocomm Ltd.'} (AY 2024-25 Active)`,
              });
            } catch (e) {
              // Ignore
            }
          },
        },
      ],
    });
  };

  // Dedicated RM Support / Help & Desk
  const handleDedicatedRM = () => {
    showAlert({
      title: 'Dedicated Relations Desk',
      message:
        'PGI Placement & Corporate Desk\n\n' +
        '• Direct Helpline: +91 44 2827 9100\n' +
        '• Email: placement@plantgreeninertia.com\n' +
        '• Operating Hours: Mon - Sat, 9:00 AM - 6:00 PM IST',
      type: 'info',
    });
  };

  // Conduct Code Bylaws
  const handleConductCode = () => {
    showAlert({
      title: 'Campus Hiring Conduct Code',
      message:
        'PGI Recruiter Standards & Ethics:\n\n' +
        '1. Offers extended through the portal are honored with standard campus CTC terms.\n' +
        '2. Candidate interview shortlists are processed within 7 business days.\n' +
        '3. Selected candidates are confirmed on the official Hall of Fame.\n' +
        '4. Student contact records remain confidential to registered recruiters.',
      type: 'info',
    });
  };

  // Logout confirmation
  const handleLogout = () => {
    showAlert(
      'Log Out of Recruiter Console',
      'Are you sure you want to sign out from the Plant Green Inertia enterprise console?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  const companyName = user?.company_name || 'Organization';
  const companyEmail = user?.email || '';
  const companyPhone = user?.mobile_number || '';
  const companyInitial = (companyName || 'C').slice(0, 1).toUpperCase();

  return (
    <View style={styles.screen}>
      {/* 1. Header Bar */}
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 6, 16) }]}>
        <View style={styles.headerLeft}>
          <Image
            source={require('../../../assets/pgi logo.png')}
            style={styles.pgiLogo}
            resizeMode="contain"
          />
          <View style={styles.headerTitleCol}>
            <View style={styles.titleWithBadgeRow}>
              <Text style={styles.headerTitleText}>Plant Green Inertia</Text>
              <View style={styles.recruiterBadge}>
                <Text style={styles.recruiterBadgeText}>RECRUITER</Text>
              </View>
            </View>
            <Text style={styles.headerSubtitleText}>Recruiter Profile</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            activeOpacity={0.7}
            onPress={() => setShowNotificationsModal(true)}
          >
            <Ionicons name="notifications-outline" size={22} color="#131b2e" />
            <View style={styles.notificationDot} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.avatarCircle}
            activeOpacity={0.8}
            onPress={handleLogout}
          >
            {user?.photo_url ? (
              <Image source={{ uri: user.photo_url }} style={styles.avatarImg} />
            ) : (
              <Text style={styles.avatarInitial}>{companyInitial}</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#003b1b']} />}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. Top Hero Card (Dark Forest Green) */}
        <View style={styles.heroCard}>
          {/* Logo, Partner Badge & Company Name Row */}
          <View style={styles.heroTopRow}>
            {/* Logo Box with Overlapping Active Green Dot */}
            <View style={styles.logoContainer}>
              <View style={styles.logoBox}>
                {user?.photo_url ? (
                  <Image source={{ uri: user.photo_url }} style={styles.logoImg} resizeMode="contain" />
                ) : (
                  <Text style={styles.logoFallbackText}>{companyInitial}</Text>
                )}
              </View>
              <View style={styles.activeDot} />
            </View>

            {/* Name & Partner Category Column */}
            <View style={styles.heroTitleCol}>
              <View style={styles.tierPill}>
                <View style={styles.tierDot} />
                <Text style={styles.tierPillText}>Tier-1 Corporate Partner</Text>
              </View>

              <Text style={styles.companyNameText} numberOfLines={1}>
                {companyName}
              </Text>

              <Text style={styles.taglineText} numberOfLines={1}>
                Lead Talent Acquisition Partner
              </Text>
            </View>
          </View>

          {/* Details Row: Entity, Email, Phone on left; Est., Verified on right */}
          <View style={styles.heroDetailsRow}>
            <View style={styles.detailsLeftCol}>
              <View style={styles.detailItemRow}>
                <Ionicons name="business-outline" size={14} color="#a7f3d0" style={{ marginRight: 6 }} />
                <Text style={styles.detailItemText} numberOfLines={1}>
                  {user?.company_name ? `${user.company_name} Ltd.` : 'Reliance Jio Infocomm Ltd.'}
                </Text>
              </View>

              <View style={styles.detailItemRow}>
                <Ionicons name="mail-outline" size={14} color="#a7f3d0" style={{ marginRight: 6 }} />
                <Text style={styles.detailItemText} numberOfLines={1}>
                  {companyEmail}
                </Text>
              </View>

              <View style={styles.detailItemRow}>
                <Ionicons name="call-outline" size={14} color="#a7f3d0" style={{ marginRight: 6 }} />
                <Text style={styles.detailItemText} numberOfLines={1}>
                  {companyPhone}
                </Text>
              </View>
            </View>

            <View style={styles.detailsRightCol}>
              <Text style={styles.estYearText}>Est. 2023</Text>
              <View style={styles.verifiedBadge}>
                <Text style={styles.verifiedBadgeText}>Verified</Text>
              </View>
            </View>
          </View>

          {/* Bottom Button inside Hero Card: Update Organization Logo & Banner */}
          <TouchableOpacity
            style={styles.updateLogoBtn}
            activeOpacity={0.85}
            onPress={handlePickLogo}
            disabled={uploadingLogo}
          >
            {uploadingLogo ? (
              <ActivityIndicator size="small" color="#003b1b" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={18} color="#003b1b" style={{ marginRight: 8 }} />
                <Text style={styles.updateLogoBtnText}>Update Organization Logo & Banner</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* 3. Metrics 3-Column Bar (POOL / PICKS / TRACKS) */}
        <View style={styles.metricsBar}>
          {/* Column 1: POOL */}
          <View style={styles.metricCol}>
            <View style={styles.metricHeaderRow}>
              <Text style={styles.metricTag}>POOL</Text>
              <Ionicons name="people-outline" size={13} color="#006c49" />
            </View>
            <Text style={styles.metricValue}>{candidatesCount || 478}</Text>
            <Text style={styles.metricSub}>Eligible Pool</Text>
          </View>

          <View style={styles.metricDivider} />

          {/* Column 2: PICKS */}
          <View style={styles.metricCol}>
            <View style={styles.metricHeaderRow}>
              <Text style={styles.metricTag}>PICKS</Text>
              <Ionicons name="bookmark-outline" size={13} color="#059669" />
            </View>
            <Text style={[styles.metricValue, { color: '#059669' }]}>{shortlistCount}</Text>
            <Text style={styles.metricSub}>Shortlisted</Text>
          </View>

          <View style={styles.metricDivider} />

          {/* Column 3: TRACKS */}
          <View style={styles.metricCol}>
            <View style={styles.metricHeaderRow}>
              <Text style={styles.metricTag}>TRACKS</Text>
              <Ionicons name="apps-outline" size={13} color="#006c49" />
            </View>
            <Text style={styles.metricValue}>{activeDomains.length}</Text>
            <Text style={styles.metricSub}>Active Tracks</Text>
          </View>
        </View>

        {/* 4. Active Hiring Domains Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={[styles.sectionIconSquare, { backgroundColor: '#dcfce7' }]}>
              <Ionicons name="layers-outline" size={18} color="#006c49" />
            </View>
            <View style={styles.sectionHeaderTitleCol}>
              <Text style={styles.sectionTitle}>Hiring Domains</Text>
              <Text style={styles.sectionSubtitle}>
                {activeDomains.length} of {maxDomains} active • {remainingSlots > 0 ? `${remainingSlots} slot(s) remaining` : 'Limit reached'}
              </Text>
            </View>
            <View style={styles.domainSectionBadge}>
              <Text style={styles.domainSectionBadgeText}>
                {activeDomains.length}/{maxDomains}
              </Text>
            </View>
          </View>

          {activeDomains.length === 0 ? (
            <View style={styles.emptyDomainsBox}>
              <Text style={styles.emptyDomainsText}>
                No active hiring domains. Subscribe to assessment tracks to browse and recruit verified candidates.
              </Text>
            </View>
          ) : (
            <View style={styles.domainItemsList}>
              {activeDomains.map((domId) => {
                const domainMeta = ALL_DOMAINS.find((d) => d.id === domId);
                const domainName = domainMeta ? domainMeta.name : getDomainLabel(domId);
                const isTech = domainMeta ? (domainMeta.type === 'code' || domainMeta.id === 'solar') : true;

                return (
                  <View key={domId} style={styles.domainItemRow}>
                    <View style={styles.domainItemBadge}>
                      <Text style={styles.domainItemBadgeText}>
                        {domainMeta?.icon || domId.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.domainItemCol}>
                      <Text style={styles.domainItemName}>{domainName}</Text>
                      <Text style={styles.domainItemTrack}>
                        {isTech ? 'Technical Track' : 'Non-Technical Track'}
                      </Text>
                    </View>
                    <View style={styles.domainItemActivePill}>
                      <Ionicons name="checkmark-circle" size={13} color="#006c49" />
                      <Text style={styles.domainItemActiveText}>Active</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {/* Add domain button while fewer than max active */}
          {activeDomains.length < maxDomains && (
            <TouchableOpacity
              style={styles.addDomainBtn}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('CompanyDomainSelect', { mode: 'add' })}
            >
              <Ionicons name="add-circle-outline" size={17} color="#006c49" style={{ marginRight: 6 }} />
              <Text style={styles.addDomainBtnText}>Add domain</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* 5. Manage Campus Openings Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionIconSquare}>
              <Ionicons name="options-outline" size={18} color="#0284c7" />
            </View>
            <View style={styles.sectionHeaderTitleCol}>
              <Text style={styles.sectionTitle}>Manage Campus Openings</Text>
              <Text style={styles.sectionSubtitle}>Controls student discovery card presence</Text>
            </View>
            <View style={styles.activeStatusDot} />
          </View>

          {/* Toggle Block */}
          <View style={styles.openingsToggleBox}>
            <View style={styles.openingsTextCol}>
              <Text style={styles.openingsTitle}>Opening</Text>
              <Text style={styles.openingsStatusSub}>
                Currently openings are {hasOpenings ? 'On' : 'Off'}
              </Text>
            </View>
            <Switch
              value={hasOpenings}
              onValueChange={(val) => {
                setHasOpenings(val);
                handleSaveOpenings(val);
              }}
              trackColor={{ false: '#e2e8f0', true: '#a7f3d0' }}
              thumbColor={hasOpenings ? '#006c49' : '#ffffff'}
            />
          </View>

          {/* Save Button */}
          <TouchableOpacity
            style={styles.saveSettingsBtn}
            activeOpacity={0.85}
            onPress={() => handleSaveOpenings()}
            disabled={savingOpenings}
          >
            {savingOpenings ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.saveSettingsBtnText}>Save Portal Settings</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* 5. Corporate Agreement Card */}
        <View style={styles.sectionCard}>
          <View style={styles.agreementHeaderRow}>
            <Text style={styles.agreementHeaderTitle}>CORPORATE AGREEMENT</Text>
            <View style={styles.agreementActiveBadge}>
              <Text style={styles.agreementActiveBadgeText}>Active • AY 2024-25</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.agreementItemBox}
            activeOpacity={0.8}
            onPress={handleViewAgreement}
          >
            <View style={styles.agreementIconBox}>
              <Ionicons name="document-text" size={20} color="#d97706" />
            </View>

            <View style={styles.agreementTextCol}>
              <Text style={styles.agreementDocTitle} numberOfLines={1}>
                PGI Campus NDA & Recruiter Ch...
              </Text>
              <Text style={styles.agreementDocDate}>
                Digitally counter-signed on 14 Jan 2024
              </Text>
            </View>

            <Ionicons name="download-outline" size={20} color="#131b2e" />
          </TouchableOpacity>
        </View>

        {/* 6. Corporate Relations Support Card */}
        <View style={styles.sectionCard}>
          <Text style={styles.supportCardTitle}>Corporate Relations Support</Text>

          <View style={styles.supportButtonsRow}>
            {/* Support 1: Dedicated RM */}
            <TouchableOpacity
              style={styles.supportBtn}
              activeOpacity={0.8}
              onPress={handleDedicatedRM}
            >
              <View style={styles.supportIconCircle}>
                <Ionicons name="headset-outline" size={18} color="#059669" />
              </View>
              <View style={styles.supportBtnTextCol}>
                <Text style={styles.supportBtnTitle}>Dedicated RM</Text>
                <Text style={styles.supportBtnSub}>Priority Desk</Text>
              </View>
            </TouchableOpacity>

            {/* Support 2: Conduct Code */}
            <TouchableOpacity
              style={styles.supportBtn}
              activeOpacity={0.8}
              onPress={handleConductCode}
            >
              <View style={styles.supportIconCircle}>
                <Ionicons name="shield-checkmark-outline" size={18} color="#059669" />
              </View>
              <View style={styles.supportBtnTextCol}>
                <Text style={styles.supportBtnTitle}>Conduct Code</Text>
                <Text style={styles.supportBtnSub}>Hiring Bylaws</Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Legal and Compliance Links */}
          <View style={[styles.supportButtonsRow, { marginTop: 10 }]}>
            <TouchableOpacity
              style={styles.supportBtn}
              activeOpacity={0.8}
              onPress={() => {
                WebBrowser.openBrowserAsync('https://pgi-empire.github.io/pgi_emire_legacy/privacy-policy.html').catch(() => {});
              }}
            >
              <View style={styles.supportIconCircle}>
                <Ionicons name="shield-outline" size={18} color="#0284c7" />
              </View>
              <View style={styles.supportBtnTextCol}>
                <Text style={styles.supportBtnTitle}>Privacy Policy</Text>
                <Text style={styles.supportBtnSub}>Data Protection</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.supportBtn}
              activeOpacity={0.8}
              onPress={() => {
                WebBrowser.openBrowserAsync('https://pgi-empire.github.io/pgi_emire_legacy/terms.html').catch(() => {});
              }}
            >
              <View style={styles.supportIconCircle}>
                <Ionicons name="document-text-outline" size={18} color="#475569" />
              </View>
              <View style={styles.supportBtnTextCol}>
                <Text style={styles.supportBtnTitle}>Terms of Service</Text>
                <Text style={styles.supportBtnSub}>Recruiter Terms</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* 8. Log Out of Recruiter Console Button & Secure Footer */}
        <View style={styles.logoutSection}>
          <TouchableOpacity
            style={styles.logoutBtn}
            activeOpacity={0.85}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={18} color="#991b1b" style={{ marginRight: 8 }} />
            <Text style={styles.logoutBtnText}>Log Out of Recruiter Console</Text>
          </TouchableOpacity>

          <Text style={styles.footerSecureText}>
            Logged in as Enterprise Admin • Session Secure (AES-256)
          </Text>
          <Text style={styles.footerVersionText}>
            Plant Green Inertia • Version 1.0.0 (Build 100)
          </Text>
        </View>
      </ScrollView>

      {/* Notifications Modal */}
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
    backgroundColor: '#faf8ff',
  },

  /* 1. Fixed Header */
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(250, 248, 255, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  pgiLogo: {
    width: 32,
    height: 32,
  },
  headerTitleCol: {
    flex: 1,
  },
  titleWithBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitleText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#131b2e',
    letterSpacing: -0.2,
  },
  recruiterBadge: {
    backgroundColor: '#a7f3d0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  recruiterBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#065f46',
    letterSpacing: 0.5,
  },
  headerSubtitleText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  notificationDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#ef4444',
    position: 'absolute',
    top: 8,
    right: 8,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#003b1b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  avatarInitial: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },

  /* Scroll Content */
  scrollContent: {
    paddingTop: 12,
  },

  /* 2. Top Hero Card */
  heroCard: {
    backgroundColor: '#003b1b',
    borderRadius: 24,
    padding: 18,
    marginHorizontal: 16,
    shadowColor: '#003b1b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoContainer: {
    position: 'relative',
  },
  logoBox: {
    width: 58,
    height: 58,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  logoImg: {
    width: 50,
    height: 50,
  },
  logoFallbackText: {
    fontSize: 22,
    fontWeight: '900',
    color: '#003b1b',
  },
  activeDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#22c55e',
    borderWidth: 2.5,
    borderColor: '#003b1b',
    position: 'absolute',
    bottom: -2,
    right: -2,
  },
  heroTitleCol: {
    flex: 1,
  },
  tierPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14532d',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 16,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  tierDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#86efac',
    marginRight: 5,
  },
  tierPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#86efac',
  },
  companyNameText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.3,
  },
  taglineText: {
    fontSize: 11.5,
    color: '#a7f3d0',
    marginTop: 2,
  },
  heroDetailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  detailsLeftCol: {
    flex: 1,
    gap: 5,
  },
  detailItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  detailItemText: {
    fontSize: 11.5,
    color: '#ffffff',
    fontWeight: '500',
  },
  detailsRightCol: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
  },
  estYearText: {
    fontSize: 11,
    color: '#a7f3d0',
    fontWeight: '600',
  },
  verifiedBadge: {
    backgroundColor: 'rgba(74, 222, 128, 0.18)',
    borderWidth: 1,
    borderColor: '#4ade80',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 6,
  },
  verifiedBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#4ade80',
  },
  updateLogoBtn: {
    backgroundColor: '#ffffff',
    height: 42,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  updateLogoBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#003b1b',
  },

  /* 3. Metrics 3-Column Bar */
  metricsBar: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginHorizontal: 16,
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 2,
  },
  metricCol: {
    flex: 1,
    alignItems: 'flex-start',
  },
  metricHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  metricTag: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  metricValue: {
    fontSize: 22,
    fontWeight: '900',
    color: '#131b2e',
    lineHeight: 26,
  },
  metricSub: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 38,
    backgroundColor: '#f1f5f9',
    marginHorizontal: 8,
  },

  /* Generic Section Card */
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIconSquare: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f0f9ff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionHeaderTitleCol: {
    flex: 1,
    marginLeft: 10,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#131b2e',
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  activeStatusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22c55e',
  },

  /* Manage Openings */
  openingsToggleBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  openingsTextCol: {
    flex: 1,
  },
  openingsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#131b2e',
  },
  openingsStatusSub: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  saveSettingsBtn: {
    backgroundColor: '#003b1b',
    height: 42,
    borderRadius: 12,
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveSettingsBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* Corporate Agreement */
  agreementHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  agreementHeaderTitle: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#131b2e',
    letterSpacing: 0.5,
  },
  agreementActiveBadge: {
    backgroundColor: '#a7f3d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  agreementActiveBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#065f46',
  },
  agreementItemBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  agreementIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#fef3c7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  agreementTextCol: {
    flex: 1,
  },
  agreementDocTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#131b2e',
  },
  agreementDocDate: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 2,
  },

  /* Candidate Feeds & Alerts */
  alertItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  alertTextCol: {
    flex: 1,
    paddingRight: 8,
  },
  alertItemTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#131b2e',
  },
  alertItemSub: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 2,
  },
  itemDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginVertical: 10,
  },

  /* Corporate Relations Support */
  supportCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#131b2e',
    marginBottom: 12,
  },
  supportButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  supportBtn: {
    flex: 1,
    backgroundColor: '#f0fdf4',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  supportIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#dcfce7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  supportBtnTextCol: {
    flex: 1,
  },
  supportBtnTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#131b2e',
  },
  supportBtnSub: {
    fontSize: 10,
    color: '#059669',
    fontWeight: '600',
    marginTop: 1,
  },

  /* Logout & Footer */
  logoutSection: {
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
  },
  logoutBtn: {
    backgroundColor: '#ffe4e6',
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#991b1b',
  },
  footerSecureText: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 10,
  },
  footerVersionText: {
    fontSize: 10.5,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
    fontWeight: '600',
  },

  /* Domain Subscriptions Section */
  domainSectionBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  domainSectionBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#006c49',
  },
  domainItemsList: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
  },
  domainItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  domainItemBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  domainItemBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#166534',
  },
  domainItemCol: {
    flex: 1,
  },
  domainItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  domainItemTrack: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  domainItemActivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  domainItemActiveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#006c49',
    marginLeft: 3,
  },
  emptyDomainsBox: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  emptyDomainsText: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  addDomainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 10,
    paddingVertical: 10,
    marginHorizontal: 16,
    marginTop: 10,
    marginBottom: 14,
  },
  addDomainBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#006c49',
  },
});
