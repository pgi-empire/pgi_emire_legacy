import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Loader } from '../../components/Loader';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { NotificationsModal } from '../../components/NotificationsModal';
import { CandidateAvatar } from '../../components/CandidateAvatar';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { Company, Drive } from '../../types';
import { calculateProfileStrength } from '../../utils/profileStrength';

const DOMAIN_MAP: Record<string, string> = {
  swe: 'Software Eng',
  ds: 'Data Science',
  core: 'Core Eng',
  embedded: 'Embedded IoT',
  finance: 'Finance',
  marketing: 'Marketing',
  hr: 'Human Resources',
  sales: 'Sales & BD',
  operations: 'Operations',
};

interface StudentDashboardScreenProps {
  navigation: any;
}

export const StudentDashboardScreen: React.FC<StudentDashboardScreenProps> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, refreshProfile, logout } = useAuth();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const mountTime = useRef(Date.now());

  const loadDashboardData = useCallback(async (force = false) => {
    try {
      const [compRes, driveRes] = await Promise.all([
        apiCache.get<{ companies: Company[] }>('/api/dashboard/companies', {
          forceRefresh: force,
          onBackgroundUpdate: (res) => setCompanies(res.companies || []),
        }),
        apiCache.get<{ drives: Drive[] }>('/api/dashboard/drives', {
          forceRefresh: force,
          onBackgroundUpdate: (res) => setDrives(res.drives || []),
        }),
      ]);
      setCompanies(compRes.companies || []);
      setDrives(driveRes.drives || []);
      if (__DEV__) {
        console.log('[Perf] StudentDashboard data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err) {
      console.warn('Dashboard load error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] StudentDashboard first render:', Date.now() - mountTime.current, 'ms');
    }
    loadDashboardData();
    // Non-blocking prefetch of other screens after transition settles
    const prefetchTimer = setTimeout(() => {
      apiCache.prefetch([
        '/api/hall-of-fame',
        '/api/student/assessment-access',
        '/api/dashboard/companies',
        '/api/chat/conversations',
      ]);
    }, 400);

    return () => clearTimeout(prefetchTimer);
  }, [loadDashboardData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData(true);
  };

  // Real Profile strength from user profile or formula fallback
  const profileStrength = user?.profile_strength ?? calculateProfileStrength(user);
  const isEligible = user?.assessment_status === 'eligible';

  // Domain display
  const rawDom = (user?.qualified_domain || '').toLowerCase();
  const domainLabel = DOMAIN_MAP[rawDom] || user?.qualified_domain || (isEligible ? 'Verified Track' : 'General');

  // Real assessment score percentage if completed
  const assessmentScorePct =
    user?.round1_total && user.round1_total > 0
      ? Math.round(((user.round1_correct || 0) / user.round1_total) * 100)
      : null;

  // Color generator for company initial badges
  const getAvatarBg = (name: string) => {
    const char = name.charCodeAt(0) || 65;
    const hues = ['#fee2e2', '#e0e7ff', '#fef3c7', '#dcfce7', '#e0f2fe', '#f3e8ff'];
    return hues[char % hues.length];
  };

  const getAvatarColor = (name: string) => {
    const char = name.charCodeAt(0) || 65;
    const colors = ['#dc2626', '#4338ca', '#b45309', '#15803d', '#0284c7', '#7e22ce'];
    return colors[char % colors.length];
  };

  return (
    <View style={styles.screen}>
      {/* Top App Header with PGI Brand, Bell, and Profile Avatar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.brandRow}>
          <ExpoImage
            source={require('../../../assets/pgi logo.png')}
            style={styles.headerLogo}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
          <View style={styles.brandTextCol}>
            <Text style={styles.headerTitle}>PGI Placement</Text>
            <Text style={styles.headerSubtitle}>Home</Text>
          </View>
        </View>

        <View style={styles.topActionsRow}>
          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => {
              showAlert({
                title: 'Help & Support',
                message:
                  'PGI Placement Assistance Desk\n\n' +
                  '• Helpline: +91 44 2827 9100\n' +
                  '• Email: placement@plantgreeninertia.com\n' +
                  '• Operating Hours: Mon - Sat, 9:00 AM - 6:00 PM IST',
                type: 'info',
              });
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="help-circle-outline" size={20} color="#1e293b" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => navigation.navigate('Chat')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={20} color="#1e293b" />
          </TouchableOpacity>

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
            <View style={styles.onlineDot} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom + 52, 64) },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#14532d']}
          />
        }
      >
        {/* Student Greeting Section */}
        <View style={styles.greetingSection}>
          <View style={styles.greetingHeaderRow}>
            <Text style={styles.greetingName} numberOfLines={1}>
              Hello, {user?.full_name || 'Student Candidate'}
            </Text>
            <View style={[styles.statusPill, isEligible ? styles.statusPillEligible : styles.statusPillPending]}>
              <View style={[styles.statusPillDot, isEligible ? styles.statusDotEligible : styles.statusDotPending]} />
              <Text style={[styles.statusPillText, isEligible ? styles.statusTextEligible : styles.statusTextPending]}>
                {isEligible ? 'Eligible' : 'In Progress'}
              </Text>
            </View>
          </View>

          <View style={styles.academicRow}>
            <Ionicons name="school-outline" size={15} color="#64748b" style={{ marginRight: 6 }} />
            <Text style={styles.academicText} numberOfLines={1}>
              {user?.degree || 'B.Tech / Degree Candidate'} • {user?.college || 'Registered College'}
            </Text>
          </View>
        </View>

        {/* 3 Metric Ribbon Stat Cards */}
        <View style={styles.metricsRow}>
          {/* Card 1: Tie-Up Companies */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => navigation.navigate('Companies')}
            activeOpacity={0.85}
          >
            <View style={[styles.metricIconBg, { backgroundColor: '#ede9fe' }]}>
              <Ionicons name="business" size={18} color="#7c3aed" />
            </View>
            <Text style={styles.metricValue}>{companies.length}</Text>
            <Text style={styles.metricLabel}>Tie-Up Partners</Text>
          </TouchableOpacity>

          {/* Card 2: Active Drives */}
          <View style={styles.metricCard}>
            <View style={[styles.metricIconBg, { backgroundColor: '#dcfce7' }]}>
              <Ionicons name="calendar" size={18} color="#16a34a" />
            </View>
            <Text style={styles.metricValue}>{drives.length}</Text>
            <Text style={styles.metricLabel}>Campus Drives</Text>
          </View>

          {/* Card 3: Placement Offers / Status */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => navigation.navigate('Applications')}
            activeOpacity={0.85}
          >
            <View style={[styles.metricIconBg, { backgroundColor: '#fef3c7' }]}>
              <Ionicons name="star" size={18} color="#d97706" />
            </View>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {user?.company_confirmed_hire ? 'Offer Confirmed' : isEligible ? 'Qualified' : 'Pending'}
            </Text>
            <Text style={styles.metricLabel}>Hiring Status</Text>
          </TouchableOpacity>
        </View>

        {/* Profile Strength Card */}
        <View style={styles.profileStrengthCard}>
          <View style={styles.ringContainer}>
            <View style={styles.ringOuter}>
              <View style={styles.ringInner}>
                <Text style={styles.ringPercentText}>{profileStrength}%</Text>
              </View>
            </View>
          </View>

          <View style={styles.strengthInfoCol}>
            <View style={styles.strengthTitleRow}>
              <Text style={styles.strengthTitle}>Profile Strength</Text>
              {profileStrength >= 100 ? (
                <Text style={[styles.strengthLeftText, { color: '#059669' }]}>100% Complete ✓</Text>
              ) : (
                <Text style={styles.strengthLeftText}>+{100 - profileStrength}% left</Text>
              )}
            </View>
            <Text style={styles.strengthDesc}>
              {profileStrength >= 100
                ? 'Your verified candidate profile is 100% complete and active for tier-1 corporate recruiter selections.'
                : 'Upload verified photo, resume & skills to unlock direct tier-1 recruiter referrals!'}
            </Text>

            {profileStrength < 100 ? (
              <TouchableOpacity
                style={styles.completeProfileBtn}
                onPress={() => navigation.navigate('Profile')}
                activeOpacity={0.8}
              >
                <Ionicons name="document-text-outline" size={15} color="#14532d" style={{ marginRight: 6 }} />
                <Text style={styles.completeProfileBtnText}>Complete Profile</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Assessment Hero Card (Real Verified Assessment Score) */}
        <View style={styles.assessmentHeroCard}>
          {/* Top Trophy Pill */}
          <View style={styles.trophyPill}>
            <Ionicons name="shield-checkmark" size={13} color="#92400e" style={{ marginRight: 5 }} />
            <Text style={styles.trophyPillText}>
              {isEligible ? 'Qualified for Direct Placement Drives' : 'Mandatory Placement Assessment'}
            </Text>
          </View>

          <Text style={styles.heroSubHeading}>
            {user?.qualified_domain
              ? `PGI DOMAIN EVALUATION — ${domainLabel.toUpperCase()}`
              : 'PGI CANDIDATE EVALUATION'}
          </Text>
          <Text style={styles.heroMainTitle}>
            {isEligible ? 'Verified Assessment Score' : 'Assessment Status: Pending'}
          </Text>

          {/* 3 Columns Real Assessment Score Breakdown */}
          <View style={styles.scoreRow}>
            <View style={styles.scoreCol}>
              <Text style={styles.scoreLabel}>Domain</Text>
              <Text style={styles.scoreVal} numberOfLines={1}>
                {domainLabel}
              </Text>
              <Text style={styles.scoreTier}>
                {isEligible ? 'Qualified Track' : 'Not Chosen'}
              </Text>
            </View>

            <View style={styles.scoreCol}>
              <Text style={styles.scoreLabel}>Score</Text>
              <Text style={styles.scoreVal}>
                {assessmentScorePct !== null
                  ? `${assessmentScorePct}%`
                  : isEligible
                  ? 'Cleared ✓'
                  : '--'}
              </Text>
              <Text style={styles.scoreTier}>
                {user?.round1_correct && user?.round1_total
                  ? `${user.round1_correct}/${user.round1_total} Correct`
                  : isEligible
                  ? 'Qualified'
                  : 'Desktop Exam'}
              </Text>
            </View>

            <View style={styles.scoreCol}>
              <Text style={styles.scoreLabel}>Hiring Pool</Text>
              <Text style={styles.scoreVal}>
                {isEligible ? 'Eligible' : 'Locked'}
              </Text>
              <Text style={styles.scoreTier}>
                {isEligible ? 'Verified Pool' : 'Take Exam'}
              </Text>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.heroBtnRow}>
            {isEligible ? (
              <>
                <TouchableOpacity
                  style={styles.heroWhiteBtn}
                  onPress={() => navigation.navigate('Report')}
                  activeOpacity={0.85}
                >
                  <Ionicons name="stats-chart-outline" size={15} color="#14532d" style={{ marginRight: 6 }} />
                  <Text style={styles.heroWhiteBtnText} numberOfLines={1} adjustsFontSizeToFit>
                    View Performance Report
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.heroOutlineBtn}
                  onPress={() => navigation.navigate('HallOfFame')}
                  activeOpacity={0.85}
                >
                  <Ionicons name="trophy-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.heroOutlineBtnText}>Hall of Fame</Text>
                </TouchableOpacity>
              </>
            ) : (
              <TouchableOpacity
                style={styles.heroWhiteBtn}
                onPress={() => navigation.navigate('Assessment')}
                activeOpacity={0.85}
              >
                <Ionicons name="laptop-outline" size={16} color="#14532d" style={{ marginRight: 6 }} />
                <Text style={styles.heroWhiteBtnText}>Take Assessment</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Section: Live & Upcoming Drives */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleLeft}>
            <Ionicons name="flash" size={18} color="#eab308" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Live & Upcoming Drives</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Companies')}>
            <Text style={styles.viewAllText}>View All &gt;</Text>
          </TouchableOpacity>
        </View>

        {drives.length === 0 ? (
          <View style={styles.emptyDriveCard}>
            <Ionicons name="calendar-outline" size={24} color="#94a3b8" />
            <Text style={styles.emptyDriveText}>Upcoming campus drives will be announced soon.</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.drivesScroll}
          >
            {drives.map((d, idx) => (
              <View key={d.id || idx} style={styles.driveCard}>
                <View style={styles.driveCardTopRow}>
                  <View style={styles.driveBadge}>
                    <Text style={styles.driveBadgeText}>Upcoming Drive</Text>
                  </View>
                  <Text style={styles.driveDateText}>
                    Date: {d.date_label || 'Oct 2026'}
                  </Text>
                </View>

                <View style={styles.driveCompanyRow}>
                  <View style={styles.driveAvatar}>
                    <Text style={styles.driveAvatarInitial}>
                      {(d.title || 'D').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.driveCompanyTextCol}>
                    <Text style={styles.driveTitle} numberOfLines={1}>
                      {d.title || 'Corporate Placement Drive'}
                    </Text>
                    <Text style={styles.driveRole} numberOfLines={1}>
                      Campus Sourcing Cohort
                    </Text>
                  </View>
                </View>

                <View style={styles.driveFooterRow}>
                  <View>
                    <Text style={styles.packageLabel}>Package</Text>
                    <Text style={styles.packageValue}>
                      {d.package_range || d.salary_range || 'Competitive'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.detailsBtn}
                    onPress={() => {
                      if (companies.length > 0) {
                        setSelectedCompany(companies[0]);
                      }
                    }}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.detailsBtnText}>Details</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>
        )}

        {/* Section: Hiring Partner Directory */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleLeft}>
            <Ionicons name="business" size={18} color="#14532d" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Hiring Partner Directory</Text>
          </View>
          <Text style={styles.subCountText}>{companies.length} Corporate Partners</Text>
        </View>

        {/* 2-Column Grid of Partner Companies */}
        <View style={styles.companyGrid}>
          {companies.slice(0, 6).map((comp) => {
            const roleName =
              comp.roles && comp.roles.length > 0
                ? comp.roles[0]
                : 'Graduate Engineer Trainee';
            const bg = getAvatarBg(comp.name);
            const color = getAvatarColor(comp.name);

            return (
              <TouchableOpacity
                key={comp.id}
                style={styles.partnerCard}
                onPress={() => setSelectedCompany(comp)}
                activeOpacity={0.85}
              >
                <View style={styles.partnerCardHeader}>
                  <View style={[styles.partnerInitialBox, { backgroundColor: bg }]}>
                    <Text style={[styles.partnerInitialText, { color }]}>
                      {comp.name.substring(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.partnerName} numberOfLines={1}>
                      {comp.name}
                    </Text>
                    <Text
                      style={[
                        styles.partnerTag,
                        comp.has_openings ? styles.tagHiring : styles.tagPartner,
                      ]}
                      numberOfLines={1}
                    >
                      {comp.has_openings ? 'Actively Hiring' : 'Tier-1 Partner'}
                    </Text>
                  </View>
                </View>

                <View style={styles.partnerCardBody}>
                  <Text style={styles.partnerRole} numberOfLines={1}>
                    {roleName}
                  </Text>
                  <Text style={styles.partnerPackage}>
                    {comp.has_openings ? '₹6.5 – 9.5 LPA' : '₹5.0 – 8.0 LPA'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Bottom AI Technical Mock / Prep Resource Banner */}
        <View style={styles.mockBannerCard}>
          <View style={styles.mockIconBg}>
            <Ionicons name="sparkles" size={20} color="#059669" />
          </View>
          <View style={styles.mockTextCol}>
            <Text style={styles.mockTitle}>AI Technical Mock & Prep Kits</Text>
            <Text style={styles.mockSub}>
              Curated questions & mock tests for your upcoming interviews
            </Text>
          </View>
          <TouchableOpacity
            style={styles.mockStartBtn}
            onPress={() => navigation.navigate('Resources')}
            activeOpacity={0.85}
          >
            <Text style={styles.mockStartBtnText}>Explore</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Strictly View-Only Company Details Modal */}
      <Modal
        visible={Boolean(selectedCompany)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedCompany(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { paddingBottom: Math.max(insets.bottom + 16, 24) }]}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderInfo}>
                <View style={styles.modalAvatar}>
                  <Text style={styles.modalAvatarText}>
                    {selectedCompany?.name?.charAt(0) || 'C'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle} numberOfLines={1}>
                    {selectedCompany?.name}
                  </Text>
                  <View style={{ flexDirection: 'row', marginTop: 4 }}>
                    {selectedCompany?.has_openings ? (
                      <Badge label="Actively Hiring" variant="success" size="sm" />
                    ) : (
                      <Badge label="Placement Tie-Up Partner" variant="neutral" size="sm" />
                    )}
                  </View>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedCompany(null)}
                style={styles.closeBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <View style={styles.detailSection}>
                <View style={styles.sectionTitleRow}>
                  <Ionicons name="briefcase-outline" size={18} color="#14532d" />
                  <Text style={styles.detailSectionTitle}>Hiring Profiles & Roles</Text>
                </View>
                <View style={styles.detailRolesList}>
                  {selectedCompany?.roles && selectedCompany.roles.length > 0 ? (
                    selectedCompany.roles.map((r, idx) => (
                      <View key={idx} style={styles.detailRoleItem}>
                        <Ionicons name="checkmark-circle" size={16} color="#15803d" />
                        <Text style={styles.detailRoleText}>{r}</Text>
                      </View>
                    ))
                  ) : (
                    <View style={styles.detailRoleItem}>
                      <Ionicons name="checkmark-circle" size={16} color="#15803d" />
                      <Text style={styles.detailRoleText}>Graduate Engineer Trainee</Text>
                    </View>
                  )}
                </View>
              </View>

              <View style={styles.detailSection}>
                <View style={styles.sectionTitleRow}>
                  <Ionicons name="information-circle-outline" size={18} color="#14532d" />
                  <Text style={styles.detailSectionTitle}>Campus Recruitment Process</Text>
                </View>
                <View style={styles.infoCard}>
                  <Text style={styles.infoText}>
                    • Corporate recruiters review student profiles and verified assessment scores directly on the recruiter portal.
                  </Text>
                  <Text style={[styles.infoText, { marginTop: 8 }]}>
                    • When your score meets their criteria, they shortlist your profile, unlock your contact details, and contact you for placement interviews.
                  </Text>
                  <Text style={[styles.infoText, { marginTop: 8 }]}>
                    • Ensure your technical assessment is cleared and your resume PDF is updated to maximize recruiter visibility.
                  </Text>
                </View>
              </View>

              <Button
                title="Close"
                size="md"
                variant="outline"
                onPress={() => setSelectedCompany(null)}
                style={styles.closeActionBtn}
              />
            </ScrollView>
          </View>
        </View>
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
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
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
    backgroundColor: '#059669',
  },
  avatarWrapper: {
    position: 'relative',
  },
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
  onlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#ffffff',
  },

  /* Scroll Body */
  scrollBody: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },

  /* Greeting Section */
  greetingSection: {
    marginBottom: 16,
  },
  greetingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  greetingName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.4,
    flex: 1,
    paddingRight: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  statusPillEligible: {
    backgroundColor: '#dcfce7',
  },
  statusPillPending: {
    backgroundColor: '#fef3c7',
  },
  statusPillDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  statusDotEligible: {
    backgroundColor: '#15803d',
  },
  statusDotPending: {
    backgroundColor: '#d97706',
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statusTextEligible: {
    color: '#15803d',
  },
  statusTextPending: {
    color: '#d97706',
  },
  academicRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  academicText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },

  /* 3 Metric Ribbon Stat Cards */
  metricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  metricCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  metricIconBg: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  metricValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2,
    textAlign: 'center',
  },
  metricLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#64748b',
    textAlign: 'center',
  },

  /* Profile Strength Card */
  profileStrengthCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  ringContainer: {
    marginRight: 14,
  },
  ringOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 5,
    borderColor: '#10b981',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0fdf4',
  },
  ringInner: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringPercentText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  strengthInfoCol: {
    flex: 1,
  },
  strengthTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  strengthTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  strengthLeftText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#15803d',
  },
  strengthDesc: {
    fontSize: 12.5,
    color: '#64748b',
    lineHeight: 17,
    marginBottom: 8,
  },
  completeProfileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#eef2ff',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  completeProfileBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#14532d',
  },

  /* Assessment Hero Card (Dark Green Emerald) */
  assessmentHeroCard: {
    backgroundColor: '#14532d',
    borderRadius: 24,
    padding: 20,
    marginBottom: 22,
    shadowColor: '#14532d',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 5,
  },
  trophyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#fef3c7',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 20,
    marginBottom: 10,
  },
  trophyPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400e',
  },
  heroSubHeading: {
    fontSize: 12,
    fontWeight: '700',
    color: '#86efac',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  heroMainTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.4,
    marginBottom: 16,
  },
  scoreRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginBottom: 16,
  },
  scoreCol: {
    flex: 1,
    alignItems: 'center',
  },
  scoreLabel: {
    fontSize: 12.5,
    color: '#a7f3d0',
    fontWeight: '600',
    marginBottom: 2,
  },
  scoreVal: {
    fontSize: 18.5,
    fontWeight: '800',
    color: '#ffffff',
  },
  scoreTier: {
    fontSize: 11.5,
    color: '#86efac',
    marginTop: 2,
    fontWeight: '600',
  },
  heroBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  heroWhiteBtn: {
    flex: 1.35,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  heroWhiteBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#14532d',
    flexShrink: 1,
  },
  heroOutlineBtn: {
    flex: 0.9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  heroOutlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* Section Header */
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  viewAllText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#059669',
  },
  subCountText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },

  /* Live Drives Horizontal Scroll */
  drivesScroll: {
    gap: 12,
    paddingBottom: 4,
    marginBottom: 22,
  },
  emptyDriveCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 20,
    gap: 6,
  },
  emptyDriveText: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
  },
  driveCard: {
    width: 260,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  driveCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  driveBadge: {
    backgroundColor: '#dcfce7',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  driveBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803d',
  },
  driveDateText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  driveCompanyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  driveAvatar: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  driveAvatarInitial: {
    fontSize: 16,
    fontWeight: '800',
    color: '#14532d',
  },
  driveCompanyTextCol: {
    flex: 1,
  },
  driveTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  driveRole: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 1,
  },
  driveFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  packageLabel: {
    fontSize: 11.5,
    color: '#64748b',
  },
  packageValue: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#14532d',
  },
  detailsBtn: {
    backgroundColor: '#14532d',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  detailsBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* 2-Column Partner Directory Grid */
  companyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 20,
  },
  partnerCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  partnerCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  partnerInitialBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  partnerInitialText: {
    fontSize: 13,
    fontWeight: '800',
  },
  partnerName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  partnerTag: {
    fontSize: 11.5,
    fontWeight: '600',
    marginTop: 1,
  },
  tagHiring: {
    color: '#15803d',
  },
  tagPartner: {
    color: '#64748b',
  },
  partnerCardBody: {
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 6,
  },
  partnerRole: {
    fontSize: 12.5,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 2,
  },
  partnerPackage: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#14532d',
  },

  /* Mock Banner Card */
  mockBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  mockIconBg: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  mockTextCol: {
    flex: 1,
    paddingRight: 6,
  },
  mockTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  mockSub: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 2,
  },
  mockStartBtn: {
    backgroundColor: '#14532d',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  mockStartBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* View-Only Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingHorizontal: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalHeaderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  modalAvatar: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  modalAvatarText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#14532d',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  closeBtn: {
    padding: 4,
  },
  modalBody: {
    paddingVertical: 16,
  },
  detailSection: {
    marginBottom: 20,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  detailSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginLeft: 6,
  },
  detailRolesList: {
    gap: 8,
  },
  detailRoleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  detailRoleText: {
    fontSize: 13,
    color: '#1e293b',
    fontWeight: '600',
    marginLeft: 8,
  },
  infoCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  infoText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
  },
  closeActionBtn: {
    marginTop: 8,
    marginBottom: 12,
  },
});
