import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Linking,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { configService } from '../../services/configService';
import { ALL_DOMAINS, CATEGORIES } from '../../data/assessmentData';
import { AssessmentAccessResponse, DomainAccessInfo, DomainAccessStatus } from '../../types';
import { NotificationsModal } from '../../components/NotificationsModal';
import { CandidateAvatar } from '../../components/CandidateAvatar';

export const AssessmentScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, refreshProfile } = useAuth();

  // Access Data State
  const [accessData, setAccessData] = useState<AssessmentAccessResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const mountTime = useRef(Date.now());

  // Filter / Category Tab
  const [selectedCategory, setSelectedCategory] = useState<'all' | 'tech' | 'nontech'>('all');

  // Modal State
  const [selectedDomain, setSelectedDomain] = useState<DomainAccessInfo | null>(null);
  const [showHandoffModal, setShowHandoffModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);

  // Action Loading & Feedback State
  const [copied, setCopied] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Fetch /api/student/assessment-access (cached + SWR)
  const loadAssessmentAccess = useCallback(async (force = false) => {
    try {
      const res = await apiCache.get<AssessmentAccessResponse>('/api/student/assessment-access', {
        forceRefresh: force,
        ttlMs: 5 * 60 * 1000,
        onBackgroundUpdate: (fresh) => {
          if (fresh) setAccessData(fresh);
        },
      });
      if (res) {
        setAccessData(res);
      }
      if (__DEV__) {
        console.log('[Perf] AssessmentScreen data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err) {
      try {
        const fallback = await api.get<AssessmentAccessResponse>('/api/student/assessment/access');
        setAccessData(fallback);
      } catch (fallbackErr) {
        console.warn('Error loading assessment access:', fallbackErr);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] AssessmentScreen first render:', Date.now() - mountTime.current, 'ms');
    }
    loadAssessmentAccess();
  }, [loadAssessmentAccess]);

  const onRefresh = () => {
    setRefreshing(true);
    refreshProfile().catch(() => {});
    loadAssessmentAccess(true);
  };

  // Derive domain list merging local metadata and server status
  const domainList: DomainAccessInfo[] = useMemo(() => {
    const serverDomains = accessData?.domains || [];
    const serverStatusMap = accessData?.domain_status || {};
    const prices = configService.getPrices();
    const unlockFee = prices.domain_unlock_price;
    const retestFee = prices.retest_price;
    const chosenFreeDomain = accessData?.free_domain || user?.free_domain;
    const isFreeAvailable = accessData?.free_domain_available ?? (accessData?.free_test_used !== undefined ? !accessData.free_test_used : !chosenFreeDomain);

    return ALL_DOMAINS.map((d) => {
      const serverMatch = serverDomains.find((sd) => sd.id === d.id);
      const category: 'tech' | 'nontech' = d.type === 'code' || d.id === 'solar' ? 'tech' : 'nontech';

      // Domain is only closed if configService specifies open_for_assessment === false
      const isOpen = configService.isDomainOpenForAssessment(d.id);
      const isClosed = !isOpen;

      let status: DomainAccessStatus = 'locked';
      if (isClosed) {
        status = 'hiring_closed';
      } else if (serverMatch?.status === 'unlocked' || serverStatusMap[d.id] === 'unlocked') {
        // First-time fee already unlocked, candidate can take the assessment
        status = 'unlocked';
      } else if (
        serverMatch?.status === 'free_used' ||
        (serverMatch?.status as string) === 'retest' ||
        serverStatusMap[d.id] === 'free_used' ||
        (serverStatusMap[d.id] as string) === 'retest' ||
        (user?.free_test_used && (user?.free_domain === d.id || user?.qualified_domain === d.id)) ||
        (user?.assessment_status === 'failed' && (user?.qualified_domain === d.id || user?.free_domain === d.id))
      ) {
        // Candidate has previously attempted this domain: Retest/Reassessment costs ₹49
        status = 'free_used';
      } else {
        // Fresh / First-time assessment in this domain: costs ₹99
        status = 'locked';
      }

      const fee = isClosed
        ? 0
        : status === 'free_used'
        ? retestFee // ₹49 for retest (2nd attempt onwards)
        : unlockFee; // ₹99 for first-time assessment

      return {
        id: d.id,
        name: d.name,
        category,
        status,
        fee,
        icon: d.icon,
        desc: d.desc,
        areas: d.areas,
        hiring_active: !isClosed,
        is_free_domain: user?.free_domain === d.id,
      };
    });
  }, [accessData, user?.free_domain, user?.qualified_domain, user?.assessment_status, user?.free_test_used]);

  // Filtered by Category Tab
  const filteredDomains = useMemo(() => {
    if (selectedCategory === 'all') return domainList;
    return domainList.filter((d) => d.category === selectedCategory);
  }, [domainList, selectedCategory]);

  const prices = configService.getPrices();
  const unlockFee = prices.domain_unlock_price;
  const retestFee = prices.retest_price;
  const chosenFreeDomain = accessData?.free_domain || user?.free_domain;
  const hasSelectedFreeDomain = Boolean(chosenFreeDomain);
  const isEligible = user?.assessment_status === 'eligible';
  const applicationId = accessData?.application_id || (user?.id ? `PGI-APP-${user.id.slice(0, 8).toUpperCase()}` : 'PGI-APP-CANDIDATE');
  const feeInr = accessData?.fee || unlockFee;
  const isFreeTestAvailable = accessData?.free_domain_available ?? (accessData?.free_test_used !== undefined ? !accessData.free_test_used : !chosenFreeDomain);

  // Build Desktop Assessment URL for a domain
  const getDomainWebUrl = (domainId: string) => {
    const studentEmail = user?.email ? encodeURIComponent(user.email) : '';
    return studentEmail
      ? `https://jobportal.plantgreeninertia.com/technical-assessment.html?domain=${domainId}&email=${studentEmail}`
      : `https://jobportal.plantgreeninertia.com/technical-assessment.html?domain=${domainId}`;
  };

  // Handle Domain Tap - All open assessments redirect to laptop site
  const handleDomainPress = (domain: DomainAccessInfo) => {
    setSelectedDomain(domain);
    const isClosed = domain.status === 'hiring_closed' || !configService.isDomainOpenForAssessment(domain.id);
    if (isClosed) {
      showAlert({
        title: 'Hiring Closed',
        message: `Recruitment is currently closed for ${domain.name}.\n\nIn the Technical Track, Solar Engineering is currently accepting candidate assessments.`,
        type: 'info',
      });
      return;
    }

    setShowHandoffModal(true);
  };

  // Open Assessment Directly in Browser
  const handleOpenInBrowser = async () => {
    if (!selectedDomain) return;
    const url = getDomainWebUrl(selectedDomain.id);
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      await Linking.openURL(url).catch(() => {});
    }
  };

  // Copy Link to Clipboard
  const handleCopyLink = async () => {
    if (!selectedDomain) return;
    const url = getDomainWebUrl(selectedDomain.id);
    try {
      await Clipboard.setStringAsync(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
      showAlert({
        title: 'Link Copied',
        message: `Assessment link for ${selectedDomain.name} copied to clipboard.\n\nOpen Google Chrome or Microsoft Edge on your computer to begin.`,
        type: 'success',
      });
    } catch {
      showAlert({ title: 'Copy Link', message: url, type: 'info' });
    }
  };

  // Send Link to Email
  const handleSendEmailLink = async () => {
    if (!selectedDomain || sendingEmail) return;
    const url = getDomainWebUrl(selectedDomain.id);
    setSendingEmail(true);

    try {
      const res = await api.post<{ message: string; email?: string }>('/api/student/send-assessment-link', {
        domain: selectedDomain.id,
        assessment_url: url,
      });

      showAlert({
        title: 'Link Sent to Your Email',
        message:
          res.message ||
          `We have sent the desktop assessment link for ${selectedDomain.name} to ${user?.email || 'your registered email'}.\n\nOpen it on your laptop to start testing.`,
        type: 'success',
      });
    } catch (err: any) {
      console.warn('Send email error:', err);
      // Fallback: copy link and notify
      await Clipboard.setStringAsync(url);
      showAlert({
        title: 'Assessment Link Ready',
        message: `Assessment link for ${selectedDomain.name} copied to clipboard. You can paste and email it to yourself or open on your laptop.`,
        type: 'info',
      });
    } finally {
      setSendingEmail(false);
    }
  };

  // Share Link via Native Share Sheet
  const handleShareLink = async () => {
    if (!selectedDomain) return;
    const url = getDomainWebUrl(selectedDomain.id);
    try {
      await Share.share({
        title: `PGI Placement Assessment - ${selectedDomain.name}`,
        message: `Plant Green Inertia (PGI) Placement Assessment Link for ${user?.full_name || 'Candidate'} (${selectedDomain.name}):\n\n${url}\n\nNote: Assessments strictly require a laptop/desktop with a working webcam for AI proctoring.`,
      });
    } catch (err) {
      console.warn('Share error:', err);
    }
  };

  return (
    <View style={styles.screen}>
      {/* Top App Bar with PGI Logo, Subtitle & Actions */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.brandRow}>
          <ExpoImage
            source={require('../../../assets/pgi logo.png')}
            style={styles.headerLogo}
            contentFit="contain"
          />
          <View style={styles.brandTextCol}>
            <Text style={styles.headerTitle}>PGI Placement</Text>
            <Text style={styles.headerSubtitle}>Domain Assessments</Text>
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

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom + 64, 80) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#14532d']} />
        }
      >
        {/* Banner 1: Strict Desktop/Laptop Proctoring Requirement */}
        <View style={styles.proctorBanner}>
          <View style={styles.proctorIconBox}>
            <Ionicons name="laptop-outline" size={24} color="#0f172a" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.proctorTitle}>Assessments can only be taken on a laptop or desktop.</Text>
            <Text style={styles.proctorSubtitle}>
              Live webcam proctoring, identity validation, and hands-on challenges run exclusively in computer browsers. Assessments and payments cannot be made inside the mobile app.
            </Text>
          </View>
        </View>

        {/* Banner 2: Website Assessment & Access Policy */}
        <View style={styles.freeNoticeCard}>
          <View style={styles.giftIconCircle}>
            <Ionicons name="globe-outline" size={18} color="#15803d" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.freeNoticeTitle}>Take & Pay on Laptop Website</Text>
            <Text style={styles.freeNoticeText}>
              All assessment attempts (first attempt ₹{unlockFee}, retests ₹{retestFee}) are accessed and paid directly on the laptop website. In-app payment is disabled.
            </Text>
          </View>
        </View>

        {/* Banner 3: If Already Cleared / Eligible */}
        {isEligible ? (
          <View style={styles.clearedBanner}>
            <Ionicons name="checkmark-circle" size={22} color="#15803d" />
            <View style={{ flex: 1 }}>
              <Text style={styles.clearedTitle}>Assessment Cleared ✓</Text>
              <Text style={styles.clearedSub}>
                Verified candidate in {user?.qualified_domain || 'Engineering Track'}. Profile active in Hall of Fame.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.viewScorecardBtn}
              onPress={() => navigation.navigate('Report')}
              activeOpacity={0.8}
            >
              <Text style={styles.viewScorecardText}>Scorecard</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Section Heading & Category Tabs */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>Available Domains ({domainList.length})</Text>
          <Text style={styles.sectionSub}>Select a track to launch on your laptop</Text>
        </View>

        {/* Filter Pills */}
        <View style={styles.categoryPillsRow}>
          <TouchableOpacity
            style={[styles.catPill, selectedCategory === 'all' && styles.catPillActive]}
            onPress={() => setSelectedCategory('all')}
          >
            <Text style={[styles.catPillText, selectedCategory === 'all' && styles.catPillTextActive]}>
              All ({domainList.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.catPill, selectedCategory === 'tech' && styles.catPillActive]}
            onPress={() => setSelectedCategory('tech')}
          >
            <Ionicons
              name="code-slash"
              size={13}
              color={selectedCategory === 'tech' ? '#ffffff' : '#64748b'}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.catPillText, selectedCategory === 'tech' && styles.catPillTextActive]}>
              Technical ({domainList.filter((d) => d.category === 'tech').length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.catPill, selectedCategory === 'nontech' && styles.catPillActive]}
            onPress={() => setSelectedCategory('nontech')}
          >
            <Ionicons
              name="people"
              size={13}
              color={selectedCategory === 'nontech' ? '#ffffff' : '#64748b'}
              style={{ marginRight: 4 }}
            />
            <Text style={[styles.catPillText, selectedCategory === 'nontech' && styles.catPillTextActive]}>
              Non-Technical ({domainList.filter((d) => d.category === 'nontech').length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Domains List */}
        {loading ? (
          <View style={styles.loaderWrap}>
            <ActivityIndicator size="large" color="#14532d" />
            <Text style={styles.loaderText}>Loading domain access status...</Text>
          </View>
        ) : (
          <View style={styles.domainCardsCol}>
            {filteredDomains.map((domain) => {
              const isClosed = domain.status === 'hiring_closed' || !domain.hiring_active;
              const isUnlocked = !isClosed && domain.status === 'unlocked';
              const isFreeUsed = !isClosed && domain.status === 'free_used';
              const isLocked = !isClosed && domain.status === 'locked';

              return (
                <TouchableOpacity
                  key={domain.id}
                  style={[
                    styles.domainCard,
                    isClosed && styles.domainCardClosed,
                    isUnlocked && styles.domainCardUnlocked,
                    isLocked && styles.domainCardLocked,
                  ]}
                  activeOpacity={isClosed ? 0.95 : 0.88}
                  onPress={() => handleDomainPress(domain)}
                >
                  {/* Card Header: Icon Monogram + Title + Status Badge */}
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.domainMonogram,
                        domain.category === 'tech' ? styles.monoTech : styles.monoNontech,
                      ]}
                    >
                      <Text
                        style={[
                          styles.monogramText,
                          domain.category === 'tech' ? styles.monoTextTech : styles.monoTextNontech,
                        ]}
                      >
                        {domain.icon || domain.id.slice(0, 2).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.domainInfoCol}>
                      <View style={styles.titleStatusRow}>
                        <Text style={styles.domainTitle} numberOfLines={1}>
                          {domain.name}
                        </Text>
                      </View>
                      <Text style={styles.domainCategoryText}>
                        {domain.category === 'tech' ? 'Technical Track' : 'Non-Technical Track'}
                      </Text>
                    </View>

                    {/* Status Badge */}
                    {isClosed && (
                      <View style={styles.badgeClosed}>
                        <Ionicons name="lock-closed" size={11} color="#64748b" style={{ marginRight: 3 }} />
                        <Text style={styles.badgeClosedText}>Hiring Closed</Text>
                      </View>
                    )}
                    {isUnlocked && (
                      <View style={styles.badgeUnlocked}>
                        <Ionicons name="checkmark-circle" size={12} color="#0284c7" style={{ marginRight: 3 }} />
                        <Text style={styles.badgeUnlockedText}>Unlocked • Laptop</Text>
                      </View>
                    )}
                    {isFreeUsed && (
                      <View style={styles.badgeUsed}>
                        <Ionicons name="repeat-outline" size={11} color="#64748b" style={{ marginRight: 3 }} />
                        <Text style={styles.badgeUsedText}>Retest • Laptop</Text>
                      </View>
                    )}
                    {isLocked && (
                      <View style={styles.badgeLocked}>
                        <Ionicons name="laptop-outline" size={11} color="#b45309" style={{ marginRight: 3 }} />
                        <Text style={styles.badgeLockedText}>Laptop Required</Text>
                      </View>
                    )}
                  </View>

                  {/* Description */}
                  <Text style={styles.domainDesc} numberOfLines={2}>
                    {domain.desc}
                  </Text>

                  {/* Areas Tags */}
                  {domain.areas && domain.areas.length > 0 && (
                    <View style={styles.areasRow}>
                      {domain.areas.slice(0, 3).map((area, idx) => (
                        <View key={idx} style={styles.areaTag}>
                          <Text style={styles.areaTagText}>{area}</Text>
                        </View>
                      ))}
                      {domain.areas.length > 3 && (
                        <View style={styles.areaTagMore}>
                          <Text style={styles.areaTagMoreText}>+{domain.areas.length - 3}</Text>
                        </View>
                      )}
                    </View>
                  )}

                  {/* Card Bottom CTA Row */}
                  <View style={styles.cardFooter}>
                    {isClosed ? (
                      <View style={styles.ctaClosedBtn}>
                        <Ionicons name="lock-closed-outline" size={14} color="#64748b" style={{ marginRight: 6 }} />
                        <Text style={styles.ctaClosedBtnText}>Hiring Closed</Text>
                      </View>
                    ) : (
                      <View style={styles.ctaPrimaryBtn}>
                        <Ionicons name="laptop-outline" size={15} color="#ffffff" style={{ marginRight: 6 }} />
                        <Text style={styles.ctaPrimaryBtnText}>Take on laptop</Text>
                        <Ionicons name="arrow-forward" size={14} color="#ffffff" style={{ marginLeft: 6 }} />
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* MODAL 1: Laptop Handoff (All assessments & retests redirect to laptop site) */}
      <Modal
        visible={showHandoffModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowHandoffModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowHandoffModal(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.handoffCard}>
            {/* Close Button */}
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowHandoffModal(false)}
            >
              <Ionicons name="close" size={20} color="#64748b" />
            </TouchableOpacity>

            {/* Laptop Icon Box */}
            <View style={styles.handoffIconBox}>
              <Ionicons name="laptop-outline" size={40} color="#14532d" />
            </View>

            <Text style={styles.handoffHeading}>Take Assessment on Laptop</Text>
            <Text style={styles.handoffSub}>
              {selectedDomain?.name} requires live camera proctoring and coding challenges on a computer browser.
            </Text>

            {/* Notice: No in-app payment, everything on website */}
            <View style={styles.webRedirectNotice}>
              <Ionicons name="information-circle-outline" size={18} color="#065f46" style={{ marginRight: 8, marginTop: 1 }} />
              <Text style={styles.webRedirectNoticeText}>
                Proctored testing, webcam validation, and payments/retests are completed directly on the laptop website (jobportal.plantgreeninertia.com). No in-app payment is required.
              </Text>
            </View>

            {/* Student Application ID Pill */}
            <View style={styles.appIdBox}>
              <View style={{ flex: 1 }}>
                <Text style={styles.appIdLabel}>Application ID</Text>
                <Text style={styles.appIdValue}>{applicationId}</Text>
              </View>
              <View style={styles.verifiedTag}>
                <Ionicons name="shield-checkmark" size={13} color="#15803d" style={{ marginRight: 4 }} />
                <Text style={styles.verifiedTagText}>Verified</Text>
              </View>
            </View>

            {/* Candidate & Domain Details Card */}
            <View style={styles.handoffDetailsBox}>
              <View style={styles.handoffDetailRow}>
                <Text style={styles.hDetailLabel}>Candidate:</Text>
                <Text style={styles.hDetailVal}>{user?.full_name || 'Student Candidate'}</Text>
              </View>
              <View style={styles.handoffDetailRow}>
                <Text style={styles.hDetailLabel}>Email:</Text>
                <Text style={styles.hDetailVal} numberOfLines={1}>{user?.email || 'N/A'}</Text>
              </View>
              <View style={styles.handoffDetailRow}>
                <Text style={styles.hDetailLabel}>Track:</Text>
                <Text style={[styles.hDetailVal, { color: '#15803d', fontWeight: '800' }]}>
                  {selectedDomain?.name}
                </Text>
              </View>
            </View>

            {/* Action 1: Open Website in Browser */}
            <TouchableOpacity
              style={styles.modalOpenWebBtn}
              onPress={handleOpenInBrowser}
              activeOpacity={0.85}
            >
              <Ionicons name="open-outline" size={18} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.modalOpenWebBtnText}>Open Assessment Site</Text>
              <Ionicons name="arrow-forward" size={15} color="#ffffff" style={{ marginLeft: 6 }} />
            </TouchableOpacity>

            {/* Action 2: Copy Link Button */}
            <TouchableOpacity
              style={[styles.modalCopyBtn, copied && styles.modalCopyBtnActive]}
              onPress={handleCopyLink}
              activeOpacity={0.85}
            >
              <Ionicons
                name={copied ? 'checkmark-circle' : 'link-outline'}
                size={18}
                color={copied ? '#ffffff' : '#14532d'}
                style={{ marginRight: 8 }}
              />
              <Text style={[styles.modalCopyBtnText, copied && styles.modalCopyBtnTextActive]}>
                {copied ? 'Link Copied to Clipboard! ✓' : 'Copy Assessment Link'}
              </Text>
            </TouchableOpacity>

            {/* Action 3: Send Link to My Email */}
            <TouchableOpacity
              style={styles.modalEmailBtn}
              onPress={handleSendEmailLink}
              disabled={sendingEmail}
              activeOpacity={0.85}
            >
              {sendingEmail ? (
                <ActivityIndicator size="small" color="#14532d" style={{ marginRight: 8 }} />
              ) : (
                <Ionicons name="mail-outline" size={18} color="#14532d" style={{ marginRight: 8 }} />
              )}
              <Text style={styles.modalEmailBtnText}>
                {sendingEmail ? 'Sending Link to Email...' : 'Send link to my email'}
              </Text>
            </TouchableOpacity>

            {/* Action 4: Share Link */}
            <TouchableOpacity
              style={styles.modalShareBtn}
              onPress={handleShareLink}
              activeOpacity={0.8}
            >
              <Ionicons name="share-social-outline" size={16} color="#64748b" style={{ marginRight: 6 }} />
              <Text style={styles.modalShareBtnText}>Share to Laptop via WhatsApp / App</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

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
    backgroundColor: '#f8fafc',
  },

  /* Top Bar */
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerLogo: {
    width: 34,
    height: 34,
    marginRight: 10,
  },
  brandTextCol: {},
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#14532d',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  topActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#dc2626',
  },
  avatarWrapper: {},
  avatarImg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#14532d',
  },
  avatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#14532d',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 15,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* Scroll Body */
  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },

  /* Banner 1: Proctoring */
  proctorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    gap: 12,
  },
  proctorIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  proctorTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 3,
  },
  proctorSubtitle: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },

  /* Banner 2: Free 1st Test Notice */
  freeNoticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#86efac',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },
  giftIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  freeNoticeTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#15803d',
    marginBottom: 2,
  },
  freeNoticeText: {
    fontSize: 12.5,
    color: '#166534',
    lineHeight: 17,
  },

  /* Banner 3: Cleared */
  clearedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
    gap: 10,
  },
  clearedTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#047857',
  },
  clearedSub: {
    fontSize: 12,
    color: '#065f46',
    marginTop: 2,
  },
  viewScorecardBtn: {
    backgroundColor: '#047857',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  viewScorecardText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* Section Header */
  sectionHeaderRow: {
    marginBottom: 10,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  sectionSub: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 2,
  },

  /* Filter Category Pills */
  categoryPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  catPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  catPillActive: {
    backgroundColor: '#14532d',
    borderColor: '#14532d',
  },
  catPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748b',
  },
  catPillTextActive: {
    color: '#ffffff',
  },

  /* Loader */
  loaderWrap: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },

  /* Domain Cards */
  domainCardsCol: {
    gap: 12,
  },
  domainCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  domainCardUnlocked: {
    borderColor: '#cbd5e1',
  },
  domainCardLocked: {
    borderColor: '#e2e8f0',
  },
  domainCardClosed: {
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    opacity: 0.85,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  domainMonogram: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  monoTech: {
    backgroundColor: '#e0f2fe',
  },
  monoNontech: {
    backgroundColor: '#fef3c7',
  },
  monogramText: {
    fontSize: 15,
    fontWeight: '800',
  },
  monoTextTech: {
    color: '#0369a1',
  },
  monoTextNontech: {
    color: '#b45309',
  },
  domainInfoCol: {
    flex: 1,
  },
  titleStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  domainTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  domainCategoryText: {
    fontSize: 11.5,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 1,
  },

  /* Badges */
  badgeFree: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  badgeFreeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803d',
  },
  badgeUnlocked: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0f2fe',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  badgeUnlockedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0369a1',
  },
  badgeUsed: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  badgeUsedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  badgeLocked: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  badgeLockedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#b45309',
  },
  badgeClosed: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  badgeClosedText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },

  domainDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 10,
  },

  /* Areas */
  areasRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  areaTag: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  areaTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  areaTagMore: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
  },
  areaTagMoreText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },

  /* Card Footer CTAs */
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
  },
  ctaPrimaryBtn: {
    backgroundColor: '#14532d',
    borderRadius: 10,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaPrimaryBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  ctaUnlockBtn: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 10,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaUnlockBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#065f46',
  },
  ctaClosedBtn: {
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaClosedBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },

  /* Modal Styles */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCloseBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },

  /* Handoff Modal Card */
  handoffCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  handoffIconBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#f0fdf4',
    borderWidth: 1.5,
    borderColor: '#bbf7d0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    marginTop: 4,
  },
  handoffHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  handoffSub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    paddingHorizontal: 8,
  },

  /* Application ID Box */
  appIdBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  appIdLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  appIdValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: 0.3,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  verifiedTagText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803d',
  },

  /* Handoff Details */
  handoffDetailsBox: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    gap: 4,
  },
  handoffDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  hDetailLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  hDetailVal: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '700',
  },

  /* Web Redirect Notice */
  webRedirectNotice: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  webRedirectNoticeText: {
    flex: 1,
    fontSize: 11.5,
    color: '#065f46',
    fontWeight: '600',
    lineHeight: 16,
  },

  /* Modal Action Buttons */
  modalOpenWebBtn: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    backgroundColor: '#14532d',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    shadowColor: '#14532d',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  modalOpenWebBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  modalCopyBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    backgroundColor: '#f0fdf4',
    borderWidth: 1.5,
    borderColor: '#86efac',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalCopyBtnActive: {
    backgroundColor: '#15803d',
    borderColor: '#15803d',
  },
  modalCopyBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#14532d',
  },
  modalCopyBtnTextActive: {
    color: '#ffffff',
  },
  modalEmailBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalEmailBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
  },
  modalShareBtn: {
    width: '100%',
    height: 40,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalShareBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#475569',
  },
});
