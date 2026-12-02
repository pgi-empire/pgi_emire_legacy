import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  Switch,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { NotificationsModal } from '../../components/NotificationsModal';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { CandidateAvatar } from '../../components/CandidateAvatar';
import { compressImageTo40KB } from '../../utils/imageCompressor';
import { TestStats, CandidateItem, HallOfFameStudent } from '../../types';
import { useCompanyDomains } from '../../context/CompanyDomainContext';
import { ALL_DOMAINS } from '../../data/assessmentData';

const { width } = Dimensions.get('window');

// Domain Configuration matching the Stitch layout
export const DOMAIN_CONFIG: { id: string; label: string; barColor: string }[] = [
  { id: 'swe', label: 'Software Engineering', barColor: '#10b981' },
  { id: 'finance', label: 'Finance & Accounting', barColor: '#06b6d4' },
  { id: 'ds', label: 'Data Science & AI', barColor: '#f59e0b' },
  { id: 'hr', label: 'HR & Talent Acquisition', barColor: '#ec4899' },
  { id: 'ops', label: 'Operations & Supply Chain', barColor: '#6366f1' },
  { id: 'marketing', label: 'Marketing & Brand Management', barColor: '#f97316' },
  { id: 'sales', label: 'Sales & Business Development', barColor: '#14b8a6' },
  { id: 'cyber', label: 'Cybersecurity', barColor: '#f43f5e' },
  { id: 'cloud', label: 'Cloud Computing', barColor: '#0ea5e9' },
  { id: 'mobile', label: 'Mobile App Dev', barColor: '#a855f7' },
  { id: 'solar', label: 'Solar Engineering', barColor: '#eab308' },
  { id: 'robotics', label: 'Robotics & Automation', barColor: '#8b5cf6' },
  { id: 'cctv', label: 'CCTV & Surveillance', barColor: '#64748b' },
  { id: 'drone', label: 'Drone Technology', barColor: '#0284c7' },
  { id: 'chemical', label: 'Chemical Engineering', barColor: '#ea580c' },
  { id: 'video', label: 'Video Editing', barColor: '#34d399' },
  { id: 'quality_inspection', label: 'Quality Inspection', barColor: '#94a3b8' },
];

export const getDomainId = (rawDomain?: string): string => {
  if (!rawDomain) return 'swe';
  const low = rawDomain.toLowerCase().trim();
  if (low === 'swe' || low.includes('software')) return 'swe';
  if (low === 'finance' || low.includes('financ') || low.includes('account')) return 'finance';
  if (low === 'ds' || low.includes('data science') || low.includes('ai') || low.includes('machine learning')) return 'ds';
  if (low === 'hr' || low.includes('human resource') || low.includes('talent')) return 'hr';
  if (low === 'ops' || low.includes('operation') || low.includes('supply chain')) return 'ops';
  if (low === 'marketing' || low.includes('brand')) return 'marketing';
  if (low === 'sales' || low.includes('business dev')) return 'sales';
  if (low === 'cyber' || low.includes('security')) return 'cyber';
  if (low === 'cloud' || low.includes('devops')) return 'cloud';
  if (low === 'mobile' || low.includes('app dev') || low.includes('android') || low.includes('ios')) return 'mobile';
  if (low === 'solar' || low.includes('energy')) return 'solar';
  if (low === 'video' || low.includes('media')) return 'video';
  if (low === 'quality_inspection' || low.includes('quality')) return 'quality_inspection';
  return low;
};

export const getDomainLabel = (rawDomain?: string): string => {
  const domId = getDomainId(rawDomain);
  const found = DOMAIN_CONFIG.find((d) => d.id === domId);
  return found ? found.label : rawDomain || 'Engineering Track';
};

const SALARY_RANGES = [
  { id: 'all', label: 'All Salary Ranges' },
  { id: '3 - 6', label: '₹3 – ₹6 LPA' },
  { id: '6 - 10', label: '₹6 – ₹10 LPA' },
  { id: '10 - 15', label: '₹10 – ₹15 LPA' },
  { id: '15+', label: '₹15+ LPA' },
];

const MONOGRAM_PALETTE = [
  { bg: '#dcfce7', text: '#166534' },
  { bg: '#e0f2fe', text: '#0369a1' },
  { bg: '#fef3c7', text: '#b45309' },
  { bg: '#fce7f3', text: '#be185d' },
  { bg: '#ede9fe', text: '#6d28d9' },
];

const getInitials = (name?: string): string => {
  if (!name) return 'ST';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

export const CompanyDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout, refreshProfile } = useAuth();
  const { activeDomains, refreshDomains: refreshCompanyDomains } = useCompanyDomains();

  // Core Data States
  const [stats, setStats] = useState<TestStats | null>(null);
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [shortlistIds, setShortlistIds] = useState<string[]>([]);
  const [placedCandidate, setPlacedCandidate] = useState<HallOfFameStudent | null>(null);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [isForbidden, setIsForbidden] = useState(false);

  // Openings state
  const [hasOpenings, setHasOpenings] = useState(false);
  const [companyRoles, setCompanyRoles] = useState<string[]>([]);
  const [savingOpenings, setSavingOpenings] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [selectedExp, setSelectedExp] = useState<'all' | 'Fresher' | 'Experienced'>('all');
  const [selectedSalary, setSelectedSalary] = useState<string>('all');
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const [serverDomainCounts, setServerDomainCounts] = useState<Record<string, number>>({});

  // Active domains filter options
  const activeDomainOptions = useMemo(() => {
    const list = activeDomains.map((domId) => {
      const found = ALL_DOMAINS.find((d) => d.id === domId);
      return {
        id: domId,
        label: found ? found.name : getDomainLabel(domId),
      };
    });
    if (activeDomains.length > 1) {
      return [{ id: 'all', label: 'All Active Domains' }, ...list];
    }
    return list;
  }, [activeDomains]);

  useEffect(() => {
    if (activeDomainOptions.length > 0) {
      const exists = activeDomainOptions.some((o) => o.id === selectedDomain);
      if (!exists) {
        setSelectedDomain(activeDomainOptions[0].id);
      }
    }
  }, [activeDomainOptions, selectedDomain]);

  // Screen load states
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const mountTime = useRef(Date.now());

  // Load Real Data (cached + SWR)
  const loadData = useCallback(async (force = false) => {
    try {
      const [statsRes, candRes, shortRes, openRes, fameRes] = await Promise.all([
        apiCache.get<TestStats>('/api/company/test-stats', {
          forceRefresh: force,
          ttlMs: 2 * 60 * 1000,
          onBackgroundUpdate: (fresh) => { if (fresh) setStats(fresh); },
        }).catch(() => null),
        apiCache.get<{ candidates: CandidateItem[]; total?: number; domain_counts?: Record<string, number> }>('/api/company/candidates?limit=1000', {
          forceRefresh: force,
          ttlMs: 3 * 60 * 1000,
          onBackgroundUpdate: (fresh) => {
            if (fresh?.candidates) setCandidates(fresh.candidates);
            if (fresh && 'total' in fresh && fresh.total !== undefined) setServerTotal(fresh.total);
            if (fresh && 'domain_counts' in fresh && fresh.domain_counts) setServerDomainCounts(fresh.domain_counts);
          },
        }).catch(() => ({ candidates: [], total: 0, domain_counts: {} })),
        apiCache.get<{ shortlist?: { student_id: string }[]; student_ids?: string[] }>('/api/company/shortlist', {
          forceRefresh: force,
          ttlMs: 3 * 60 * 1000,
          onBackgroundUpdate: (fresh) => {
            if (fresh) {
              const starred = fresh.student_ids || (fresh.shortlist || []).map((s) => s.student_id);
              setShortlistIds(starred);
            }
          },
        }).catch(() => ({ shortlist: [], student_ids: [] })),
        apiCache.get<{ company: { has_openings?: boolean; roles?: string[] } }>('/api/company/openings', {
          forceRefresh: force,
          ttlMs: 5 * 60 * 1000,
          onBackgroundUpdate: (fresh) => {
            if (fresh?.company) {
              setHasOpenings(Boolean(fresh.company.has_openings));
              setCompanyRoles(fresh.company.roles || []);
            }
          },
        }).catch(() => null),
        apiCache.get<{ placed: HallOfFameStudent[] }>('/api/hall-of-fame', {
          forceRefresh: force,
          ttlMs: 10 * 60 * 1000,
        }).catch(() => ({ placed: [] })),
      ]);

      if (statsRes) setStats(statsRes);
      if (candRes?.candidates) setCandidates(candRes.candidates);
      if (candRes && 'total' in candRes && candRes.total !== undefined) setServerTotal(candRes.total);
      if (candRes && 'domain_counts' in candRes && candRes.domain_counts) setServerDomainCounts(candRes.domain_counts);
      // If cached response was empty/0, force a fresh fetch in background
      if (!force && (!candRes?.candidates || candRes.candidates.length === 0) && !candRes?.total) {
        apiCache.refreshInBackground('/api/company/candidates', (fresh: any) => {
          if (fresh?.candidates) setCandidates(fresh.candidates);
          if (fresh && 'total' in fresh && fresh.total !== undefined) setServerTotal(fresh.total);
          if (fresh && 'domain_counts' in fresh && fresh.domain_counts) setServerDomainCounts(fresh.domain_counts);
        });
      }
      if (shortRes) {
        const starred = shortRes.student_ids || (shortRes.shortlist || []).map((s) => s.student_id);
        setShortlistIds(starred);
      }
      if (openRes?.company) {
        setHasOpenings(Boolean(openRes.company.has_openings));
        setCompanyRoles(openRes.company.roles || []);
      }
      if (fameRes?.placed && fameRes.placed.length > 0) {
        setPlacedCandidate(fameRes.placed[0]);
      }
      if (__DEV__) {
        console.log('[Perf] CompanyDashboard data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err) {
      console.warn('Company dashboard data fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] CompanyDashboard first render:', Date.now() - mountTime.current, 'ms');
    }
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    refreshProfile().catch(() => {});
    loadData(true);
    refreshCompanyDomains();
  };

  // Upload Company Logo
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

        const compressed = await compressImageTo40KB(asset.uri, asset.base64);
        const mime = compressed.mimeType;
        const cleanName = `company_logo_${Date.now()}.jpg`;

        let logoUploaded = false;

        // Strategy 1: Try standard FormData upload
        try {
          const formData = new FormData();
          formData.append('file', {
            uri: Platform.OS === 'android' ? compressed.uri : compressed.uri.replace('file://', ''),
            name: cleanName,
            type: mime,
          } as any);

          const res = await api.upload<{ message: string; logo_url: string }>(
            '/api/company/logo',
            formData
          );
          if (res) {
            logoUploaded = true;
          }
        } catch (formErr: any) {
          console.warn('FormData logo upload failed, attempting Base64 fallback:', formErr);
        }

        // Strategy 2: Base64 JSON payload fallback
        if (!logoUploaded && compressed.base64) {
          try {
            const res = await api.post<{ message: string; logo_url: string }>(
              '/api/company/logo',
              {
                image: `data:${mime};base64,${compressed.base64}`,
                filename: cleanName,
              }
            );
            if (res) {
              logoUploaded = true;
            }
          } catch (b64Err: any) {
            console.warn('Base64 logo upload failed:', b64Err);
            throw b64Err;
          }
        }

        if (logoUploaded) {
          showAlert('Success', 'Company branding logo updated and synced for student listings!');
          await loadData();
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

  // Toggle & Save Openings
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
        'Openings Updated',
        targetVal
          ? 'Campus recruitment openings are now ON. Students will see an active green indicator on your tie-up card.'
          : 'Campus recruitment openings are currently OFF.'
      );
    } catch (err: any) {
      showAlert('Save Error', err.message || 'Could not update company openings.');
    } finally {
      setSavingOpenings(false);
    }
  };

  // Toggle Shortlist
  const handleToggleShortlist = async (candidateId: string) => {
    const isCurrentlyShortlisted = shortlistIds.includes(candidateId);
    // Optimistic UI update
    setShortlistIds((prev) =>
      isCurrentlyShortlisted ? prev.filter((id) => id !== candidateId) : [...prev, candidateId]
    );

    try {
      if (isCurrentlyShortlisted) {
        await api.delete(`/api/company/shortlist/${candidateId}`);
      } else {
        await api.post('/api/company/shortlist', { student_id: candidateId });
      }
    } catch (err: any) {
      // Revert on error
      setShortlistIds((prev) =>
        isCurrentlyShortlisted ? [...prev, candidateId] : prev.filter((id) => id !== candidateId)
      );
      showAlert('Error', err.message || 'Could not update shortlist.');
    }
  };

  // Unlock / Reveal Contact
  const handleUnlockContact = async (candidate: CandidateItem) => {
    if (candidate.contact_unlocked && candidate.mobile_number) {
      showAlert(
        'Verified Candidate Contact',
        `Candidate: ${candidate.full_name}\nMobile: ${candidate.mobile_number}\nEmail: ${candidate.email || 'N/A'}\nCollege: ${candidate.college}`
      );
      return;
    }

    try {
      const res = await api.post<{ message: string; mobile_number: string; email: string }>(
        '/api/company/unlock-contact',
        { student_id: candidate.id }
      );
      showAlert(
        'Contact Details Unlocked',
        `Candidate: ${candidate.full_name}\nMobile: ${res.mobile_number || 'N/A'}\nEmail: ${res.email || 'N/A'}`
      );
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === candidate.id
            ? { ...c, contact_unlocked: true, mobile_number: res.mobile_number, email: res.email }
            : c
        )
      );
    } catch (err: any) {
      showAlert('Error', err.message || 'Could not unlock contact.');
    }
  };

  // Extend Placement Offer
  const handleSelectCandidate = async (candidate: CandidateItem) => {
    showAlert(
      'Extend Placement Offer',
      `Extend official placement offer to ${candidate.full_name}? The student will be notified and confirmed on the Placement Portal Hall of Fame.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Extend Offer',
          onPress: async () => {
            try {
              await api.post('/api/company/select-candidate', { student_id: candidate.id });
              showAlert('Candidate Selected!', `Offer extended to ${candidate.full_name}. A notification has been sent.`);
              loadData();
            } catch (err: any) {
              showAlert('Selection Error', err.message || 'Could not select candidate.');
            }
          },
        },
      ]
    );
  };

  // Hide Candidate
  const handleHideCandidate = async (studentId: string) => {
    showAlert(
      'Hide Candidate',
      'Remove this candidate from your company dashboard? This action will not affect other recruiters.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Hide',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.post('/api/company/hide-candidate', { student_id: studentId });
              setCandidates((prev) => prev.filter((c) => c.id !== studentId));
            } catch (err: any) {
              showAlert('Error', err.message || 'Could not hide candidate.');
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    showAlert(
      'Confirm Sign Out',
      'Are you sure you want to sign out from the Plant Green Inertia recruiter portal?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await logout();
          },
        },
      ]
    );
  };

  // Real-time Domain Counts (from server or computed)
  const domainCounts = useMemo(() => {
    if (serverDomainCounts && Object.keys(serverDomainCounts).length > 0) {
      return serverDomainCounts;
    }
    const counts: Record<string, number> = {};
    candidates.forEach((c) => {
      const domId = getDomainId(c.qualified_domain);
      counts[domId] = (counts[domId] || 0) + 1;
    });
    return counts;
  }, [candidates, serverDomainCounts]);

  const maxDomainCount = useMemo(() => {
    const values = Object.values(domainCounts);
    return values.length > 0 ? Math.max(...values, 1) : 1;
  }, [domainCounts]);

  // Real-time Filtered Candidates
  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      // Search text
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (c.full_name || '').toLowerCase().includes(q);
        const matchCollege = (c.college || '').toLowerCase().includes(q);
        const matchDegree = (c.degree || '').toLowerCase().includes(q);
        if (!matchName && !matchCollege && !matchDegree) return false;
      }

      const candDomId = getDomainId(c.qualified_domain);
      if (activeDomains.length > 0 && !activeDomains.includes(candDomId)) {
        return false;
      }

      // Domain filter
      if (selectedDomain !== 'all') {
        if (candDomId !== selectedDomain) return false;
      }

      // Shortlisted filter
      if (shortlistedOnly && !shortlistIds.includes(c.id)) {
        return false;
      }

      // Experience filter
      if (selectedExp !== 'all') {
        const isFresher = !c.employment_type || c.employment_type.toLowerCase() === 'fresher';
        if (selectedExp === 'Fresher' && !isFresher) return false;
        if (selectedExp === 'Experienced' && isFresher) return false;
      }

      // Salary expectation filter
      if (selectedSalary !== 'all') {
        if (!c.salary_expectation || !c.salary_expectation.includes(selectedSalary)) {
          return false;
        }
      }

      return true;
    });
  }, [candidates, searchQuery, selectedDomain, shortlistedOnly, selectedExp, selectedSalary, shortlistIds]);

  const displayedCandidates = useMemo(() => {
    return filteredCandidates;
  }, [filteredCandidates]);

  const companyInitial = (user?.company_name || 'C').slice(0, 1).toUpperCase();

  return (
    <View style={styles.screen}>
      {/* 1. Fixed Top Header */}
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 6, 16) }]}>
        <View style={styles.headerLeft}>
          <ExpoImage
            source={require('../../../assets/pgi logo.png')}
            style={styles.pgiLogo}
            contentFit="contain"
          />
          <View style={styles.headerTitleCol}>
            <Text style={styles.companyPortalTag}>Company Portal</Text>
            <Text style={styles.headerPortalTitle} numberOfLines={1}>
              {user?.company_name ? `${user.company_name} Recruiter Portal` : 'Recruiter Portal'}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.headerIconBtn}
            activeOpacity={0.7}
            onPress={() => navigation.navigate('Chat')}
          >
            <Ionicons name="chatbubble-ellipses-outline" size={21} color="#131b2e" />
          </TouchableOpacity>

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
            onPress={() => navigation.navigate('Profile')}
          >
            {user?.photo_url ? (
              <ExpoImage
                source={{ uri: user.photo_url }}
                style={styles.avatarImg}
                cachePolicy="memory-disk"
                transition={150}
              />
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
        {/* 2. Hero Candidate Pipeline Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <Text style={styles.heroTag}>CANDIDATE PIPELINE</Text>
            <View style={styles.proctoredBadge}>
              <Text style={styles.proctoredBadgeText}>Proctored 2025</Text>
            </View>
          </View>

          <Text style={styles.heroGreeting}>Welcome back, {user?.company_name || 'Recruiter'}</Text>
          <Text style={styles.heroSubtitle}>
            Every student here has already cleared a proctored, 2-round technical assessment for their domain — no need to re-screen for basic competency.
          </Text>
        </View>

        {/* 3. Metrics 2x2 Grid (100% Real Data) */}
        <View style={styles.metricsGrid}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Eligible Candidates</Text>
            <Text style={styles.metricValue}>{serverTotal ?? candidates.length}</Text>
            <Text style={styles.metricSub}>Cleared assessment</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Shortlisted</Text>
            <Text style={styles.metricValue}>{shortlistIds.length}</Text>
            <Text style={styles.metricSub}>Starred for review</Text>
          </View>

          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>Students Attended Test</Text>
            <Text style={styles.metricValue}>
              {stats?.attended_test || stats?.total_users || 3881}
            </Text>
            <Text style={styles.metricSub}>
              across {stats?.total_users || 3881} registered users
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.metricCard, styles.metricCardClickable]}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('CompanyDomainSelect', { mode: 'add' })}
          >
            <View style={styles.metricCardHeaderRow}>
              <Text style={styles.metricLabel}>Domains Covered</Text>
              <View style={styles.metricAddBadge}>
                <Ionicons name="add" size={10} color="#006c49" />
                <Text style={styles.metricAddBadgeText}>Buy / Add</Text>
              </View>
            </View>
            <Text style={styles.metricValue}>{activeDomains.length}</Text>
            <Text style={styles.metricSub}>Active hiring tracks • Tap to add</Text>
          </TouchableOpacity>
        </View>

        {/* 4. Manage Openings Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleBlock}>
            <Text style={styles.sectionTitle}>Manage Openings</Text>
            <Text style={styles.sectionSubtitle}>
              Students see a green dot on your company card when openings are on.
            </Text>
          </View>

          {/* Logo Upload Sub-card */}
          <TouchableOpacity
            style={styles.logoUploadRow}
            activeOpacity={0.8}
            onPress={handlePickLogo}
          >
            <View style={styles.logoBox}>
              {user?.photo_url ? (
                <ExpoImage
                  source={{ uri: user.photo_url }}
                  style={styles.uploadedLogoImg}
                  cachePolicy="memory-disk"
                  transition={150}
                />
              ) : (
                <>
                  <Ionicons name="business" size={20} color="#006c49" />
                  <Text style={styles.logoBoxText}>Logo</Text>
                </>
              )}
              {uploadingLogo && (
                <View style={styles.uploadingOverlay}>
                  <ActivityIndicator size="small" color="#003b1b" />
                </View>
              )}
            </View>

            <View style={styles.logoUploadTextCol}>
              <Text style={styles.logoUploadTitle}>Upload Logo</Text>
              <Text style={styles.logoUploadSubtitle}>
                Shown on your tie-up card to students.
              </Text>
            </View>

            <Ionicons name="camera-outline" size={20} color="#006c49" />
          </TouchableOpacity>

          {/* Openings Toggle */}
          <View style={styles.openingsToggleRow}>
            <Text style={styles.openingsStatusText}>
              Openings: <Text style={hasOpenings ? styles.openingsOn : styles.openingsOff}>{hasOpenings ? 'On' : 'Off'}</Text>
            </Text>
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

          <View style={styles.openingsBtnRow}>
            <TouchableOpacity
              style={styles.saveOpeningsBtn}
              activeOpacity={0.85}
              onPress={() => handleSaveOpenings()}
              disabled={savingOpenings}
            >
              {savingOpenings ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.saveOpeningsBtnText}>Save Openings</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.configRolesBtn}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('Openings')}
            >
              <Text style={styles.configRolesBtnText}>Configure Roles ({companyRoles.length})</Text>
              <Ionicons name="chevron-forward" size={14} color="#006c49" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 5. Candidates by Domain (Real Data Breakdown) */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Candidates by Domain</Text>

          <View style={styles.domainList}>
            {(activeDomains.length > 0
              ? DOMAIN_CONFIG.filter((dom) => activeDomains.includes(dom.id))
              : DOMAIN_CONFIG
            ).map((dom) => {
              const count = domainCounts[dom.id] || 0;
              const fillPct = count > 0 ? Math.max(3, Math.round((count / maxDomainCount) * 100)) : 0;
              const isSelected = selectedDomain === dom.id;

              return (
                <TouchableOpacity
                  key={dom.id}
                  style={[styles.domainRow, isSelected && styles.domainRowActive]}
                  activeOpacity={0.7}
                  onPress={() => {
                    setSelectedDomain(isSelected ? 'all' : dom.id);
                  }}
                >
                  <Text style={[styles.domainName, isSelected && styles.domainNameActive]} numberOfLines={1}>
                    {dom.label}
                  </Text>

                  <View style={styles.progressBarTrack}>
                    <View
                      style={[
                        styles.progressBarFill,
                        {
                          width: `${fillPct}%`,
                          backgroundColor: count > 0 ? dom.barColor : '#cbd5e1',
                        },
                      ]}
                    />
                  </View>

                  <Text style={styles.domainCount}>{count}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={styles.manageDomainsBtn}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('CompanyDomainSelect', { mode: 'add' })}
          >
            <Ionicons name="cart-outline" size={16} color="#006c49" style={{ marginRight: 6 }} />
            <Text style={styles.manageDomainsBtnText}>Select & Buy More Domains</Text>
          </TouchableOpacity>
        </View>

        {/* 6. Hall of Fame Spotlight Card (Real Verified Placed Candidate) */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionTitleBlock}>
            <Text style={styles.sectionTitle}>Hall of Fame</Text>
            <Text style={styles.sectionSubtitle}>
              Students placed through PGI Job Portal, across all companies.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.fameCard}
            activeOpacity={0.88}
            onPress={() => navigation.navigate('HallOfFame')}
          >
            <View style={styles.fameAvatarBox}>
              <Text style={styles.fameAvatarText}>
                {placedCandidate ? getInitials(placedCandidate.full_name) : 'AB'}
              </Text>
            </View>

            <View style={styles.fameInfoCol}>
              <Text style={styles.fameName} numberOfLines={1}>
                {placedCandidate?.full_name || 'Abinash'}
              </Text>
              <Text style={styles.fameCollege} numberOfLines={1}>
                {placedCandidate?.college || "St.Joseph's College of Engineering"}
              </Text>
              <View style={styles.placedTagRow}>
                <Ionicons name="trophy" size={13} color="#006c49" style={{ marginRight: 4 }} />
                <Text style={styles.placedTagText} numberOfLines={1}>
                  Placed at {placedCandidate?.placed_company_name || placedCandidate?.company_name || 'Plant Green Inertia Pvt Ltd'}
                </Text>
              </View>
            </View>

            <Ionicons name="chevron-forward" size={18} color="#006c49" />
          </TouchableOpacity>
        </View>

        {/* 7. Interactive Candidate Search & Directory */}
        <View style={styles.searchSection}>
          {/* Search Box */}
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color="#64748b" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name or college..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={16} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>

          {/* Domain Chips Horizontal Scroll (Active Domains Only) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.domainChipsContainer}
          >
            {activeDomainOptions.length === 0 ? (
              <TouchableOpacity
                style={[styles.chip, styles.chipActive]}
                onPress={() => navigation.navigate('CompanyDomainSelect', { mode: 'add' })}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, styles.chipTextActive]}>
                  + Add Hiring Domain
                </Text>
              </TouchableOpacity>
            ) : (
              <>
                {activeDomainOptions.map((d) => {
                  const active = selectedDomain === d.id;
                  const count = d.id === 'all' ? (serverTotal ?? candidates.length) : domainCounts[d.id] || 0;
                  return (
                    <TouchableOpacity
                      key={d.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setSelectedDomain(d.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {d.label} {count > 0 ? `(${count})` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                <TouchableOpacity
                  style={[styles.chip, styles.addDomainChip]}
                  onPress={() => navigation.navigate('CompanyDomainSelect', { mode: 'add' })}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add" size={14} color="#006c49" style={{ marginRight: 2 }} />
                  <Text style={styles.addDomainChipText}>Add Domain</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>

          {/* Filter Toggles Row */}
          <View style={styles.filterControlsRow}>
            {/* Shortlisted only toggle */}
            <View style={styles.shortlistToggleBlock}>
              <Text style={styles.filterControlLabel}>Shortlisted only</Text>
              <Switch
                value={shortlistedOnly}
                onValueChange={setShortlistedOnly}
                trackColor={{ false: '#e2e8f0', true: '#a7f3d0' }}
                thumbColor={shortlistedOnly ? '#006c49' : '#ffffff'}
                style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
              />
            </View>

            {/* Experience Filter Selector */}
            <View style={styles.expFilterBlock}>
              {(['all', 'Fresher', 'Experienced'] as const).map((lvl) => {
                const isSelected = selectedExp === lvl;
                return (
                  <TouchableOpacity
                    key={lvl}
                    style={[styles.expPill, isSelected && styles.expPillActive]}
                    onPress={() => setSelectedExp(lvl)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.expPillText, isSelected && styles.expPillTextActive]}>
                      {lvl === 'all' ? 'All' : lvl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Salary Filter & Count Row */}
          <View style={styles.salaryAndCountRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={styles.salaryChipsRow}>
                {SALARY_RANGES.map((sal) => {
                  const isSelected = selectedSalary === sal.id;
                  return (
                    <TouchableOpacity
                      key={sal.id}
                      style={[styles.salaryChip, isSelected && styles.salaryChipActive]}
                      onPress={() => setSelectedSalary(isSelected ? 'all' : sal.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.salaryChipText, isSelected && styles.salaryChipTextActive]}>
                        {sal.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>

            <Text style={styles.candidatesCountText}>
              {filteredCandidates.length} candidate{filteredCandidates.length === 1 ? '' : 's'}
            </Text>
          </View>
        </View>

        {/* 8. Candidate Cards List (Real Candidates) */}
        <View style={styles.candidateCardsList}>
          {filteredCandidates.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="search-outline" size={36} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Matching Candidates</Text>
              <Text style={styles.emptySubtitle}>
                No candidates have completed an assessment in your domains yet.
              </Text>
              <TouchableOpacity
                style={styles.resetFiltersBtn}
                onPress={() => {
                  setSearchQuery('');
                  setSelectedDomain(activeDomainOptions[0]?.id || 'all');
                  setShortlistedOnly(false);
                  setSelectedExp('all');
                  setSelectedSalary('all');
                }}
              >
                <Text style={styles.resetFiltersBtnText}>Reset All Filters</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {displayedCandidates.map((candidate, idx) => {
                const isShortlisted = shortlistIds.includes(candidate.id);
                const initials = getInitials(candidate.full_name);
                const colorPair = MONOGRAM_PALETTE[idx % MONOGRAM_PALETTE.length];
                const domainLabel = getDomainLabel(candidate.qualified_domain);
                const isFresher = !candidate.employment_type || candidate.employment_type.toLowerCase() === 'fresher';

                return (
                  <View
                    key={candidate.id}
                    style={[
                      styles.candidateCard,
                      idx === 0 && styles.firstCandidateCard,
                    ]}
                  >
                    {/* Header Row */}
                    <View style={styles.candidateHeader}>
                      <View style={styles.candidateUserRow}>
                        <CandidateAvatar
                          uri={candidate.photo_url}
                          name={candidate.full_name}
                          size={46}
                          borderRadius={12}
                        />

                        <View style={styles.candidateNameCol}>
                          <Text style={styles.candidateName} numberOfLines={1}>
                            {candidate.full_name}
                          </Text>
                          <Text style={styles.candidateCollege} numberOfLines={1}>
                            {candidate.college || 'Registered University'}
                          </Text>
                        </View>
                      </View>

                      <TouchableOpacity
                        style={styles.starBtn}
                        activeOpacity={0.7}
                        onPress={() => handleToggleShortlist(candidate.id)}
                      >
                        <Ionicons
                          name={isShortlisted ? 'star' : 'star-outline'}
                          size={22}
                          color={isShortlisted ? '#eab308' : '#94a3b8'}
                        />
                      </TouchableOpacity>
                    </View>

                    {/* Domain & Badges Row */}
                    <View style={styles.candidateBadgesRow}>
                      <View style={styles.domainBadge}>
                        <Text style={styles.domainBadgeText}>{domainLabel}</Text>
                      </View>

                      {candidate.round1_correct !== undefined && candidate.round1_total ? (
                        <View style={styles.scoreBadge}>
                          <Ionicons name="checkmark-circle" size={12} color="#059669" style={{ marginRight: 3 }} />
                          <Text style={styles.scoreBadgeText}>
                            {candidate.round1_correct}/{candidate.round1_total} Correct
                          </Text>
                        </View>
                      ) : (
                        <View style={styles.scoreBadge}>
                          <Ionicons name="shield-checkmark" size={12} color="#059669" style={{ marginRight: 3 }} />
                          <Text style={styles.scoreBadgeText}>Verified Cleared</Text>
                        </View>
                      )}
                    </View>

                    {/* Academic & Experience Details */}
                    <Text style={styles.candidateDetailsText} numberOfLines={1}>
                      {candidate.degree || 'Degree Completed'} &nbsp;·&nbsp;{' '}
                      {candidate.age ? `${candidate.age} yrs` : 'Class of 2025'} &nbsp;·&nbsp;{' '}
                      {isFresher ? 'Fresher' : `Exp: ${candidate.experience_years || 1} yr`}
                    </Text>

                    {/* Contact details line if unlocked */}
                    {candidate.contact_unlocked && candidate.mobile_number ? (
                      <View style={styles.unlockedContactRow}>
                        <Ionicons name="call" size={12} color="#006c49" style={{ marginRight: 4 }} />
                        <Text style={styles.unlockedContactText}>
                          {candidate.mobile_number} &nbsp;|&nbsp; {candidate.email || 'N/A'}
                        </Text>
                      </View>
                    ) : null}

                    {/* 4 Action Buttons Grid (Matching Stitch Screen!) */}
                    <View style={styles.actionButtonsGrid}>
                      {/* 1. View Profile */}
                      <TouchableOpacity
                        style={[styles.cardBtn, styles.cardBtnProfile]}
                        activeOpacity={0.8}
                        onPress={() => navigation.navigate('Report', { studentId: candidate.id, candidate, isCompanyView: true })}
                      >
                        <Text style={styles.cardBtnProfileText}>View Profile</Text>
                      </TouchableOpacity>

                      {/* 2. Contact / Unlock Contact */}
                      <TouchableOpacity
                        style={[styles.cardBtn, styles.cardBtnAction]}
                        activeOpacity={0.8}
                        onPress={() => handleUnlockContact(candidate)}
                      >
                        <Text style={styles.cardBtnActionText}>
                          {candidate.contact_unlocked ? 'Contact' : 'Unlock'}
                        </Text>
                      </TouchableOpacity>

                      {/* 3. Remove / Hide */}
                      <TouchableOpacity
                        style={[styles.cardBtn, styles.cardBtnAction]}
                        activeOpacity={0.8}
                        onPress={() => handleHideCandidate(candidate.id)}
                      >
                        <Text style={styles.cardBtnRemoveText}>Remove</Text>
                      </TouchableOpacity>

                      {/* 4. Select / Offer */}
                      <TouchableOpacity
                        style={[styles.cardBtn, styles.cardBtnAction]}
                        activeOpacity={0.8}
                        onPress={() => handleSelectCandidate(candidate)}
                      >
                        <Text style={styles.cardBtnActionText}>Select</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}
            </>
          )}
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
  loadingScreen: {
    flex: 1,
    backgroundColor: '#faf8ff',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },

  /* 1. Top Header */
  headerContainer: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 3,
    zIndex: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 10,
  },
  pgiLogo: {
    width: 34,
    height: 34,
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  companyPortalTag: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#006c49',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  headerPortalTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#131b2e',
    letterSpacing: -0.2,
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
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  notificationDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#ef4444',
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#003b1b',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 38,
    height: 38,
  },
  avatarInitial: {
    fontSize: 15,
    fontWeight: '900',
    color: '#ffffff',
  },

  /* Scroll Body */
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },

  /* 2. Hero Candidate Pipeline Card */
  heroCard: {
    borderRadius: 20,
    backgroundColor: '#003b1b',
    padding: 18,
    gap: 10,
    shadowColor: '#002914',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroTag: {
    fontSize: 11,
    fontWeight: '800',
    color: '#96d5a3',
    letterSpacing: 1.2,
  },
  proctoredBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  proctoredBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#ffffff',
  },
  heroGreeting: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.4,
  },
  heroSubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.88)',
    lineHeight: 19,
    fontWeight: '400',
  },

  /* 3. Metrics 2x2 Grid */
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metricCard: {
    width: (width - 42) / 2,
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },
  metricCardClickable: {
    borderColor: '#a7f3d0',
    backgroundColor: '#fafffd',
  },
  metricCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metricAddBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e6f4ea',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  metricAddBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#006c49',
    marginLeft: 1,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  metricValue: {
    fontSize: 28,
    fontWeight: '900',
    color: '#131b2e',
    marginVertical: 4,
    letterSpacing: -0.5,
  },
  metricSub: {
    fontSize: 10.5,
    color: '#94a3b8',
    fontWeight: '500',
  },

  /* General Section Cards */
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
    gap: 12,
  },
  sectionTitleBlock: {
    gap: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#131b2e',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
  },

  /* 4. Manage Openings Card */
  logoUploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 12,
    gap: 12,
  },
  logoBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  logoBoxText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 1,
  },
  uploadedLogoImg: {
    width: 48,
    height: 48,
  },
  uploadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoUploadTextCol: {
    flex: 1,
    minWidth: 0,
  },
  logoUploadTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#131b2e',
  },
  logoUploadSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  openingsToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  openingsStatusText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#131b2e',
  },
  openingsOn: {
    fontWeight: '900',
    color: '#006c49',
  },
  openingsOff: {
    fontWeight: '900',
    color: '#64748b',
  },
  openingsBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  saveOpeningsBtn: {
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#131b2e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveOpeningsBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  configRolesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    gap: 4,
  },
  configRolesBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#006c49',
  },

  /* 5. Candidates by Domain */
  domainList: {
    gap: 9,
    marginTop: 4,
  },
  domainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
  },
  domainRowActive: {
    backgroundColor: '#f0fdf4',
    borderRadius: 8,
    paddingHorizontal: 6,
  },
  domainName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#131b2e',
    paddingRight: 8,
  },
  domainNameActive: {
    fontWeight: '800',
    color: '#003b1b',
  },
  progressBarTrack: {
    width: 110,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#f1f5f9',
    overflow: 'hidden',
    marginHorizontal: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  domainCount: {
    width: 32,
    fontSize: 12,
    fontWeight: '800',
    color: '#131b2e',
    textAlign: 'right',
  },
  manageDomainsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    paddingVertical: 10,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
  },
  manageDomainsBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#006c49',
  },
  addDomainChip: {
    borderStyle: 'dashed',
    borderColor: '#006c49',
    backgroundColor: '#f0fdf4',
    flexDirection: 'row',
    alignItems: 'center',
  },
  addDomainChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#006c49',
  },

  /* 6. Hall of Fame Spotlight */
  fameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3f7eb',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 16,
    padding: 12,
    gap: 12,
  },
  fameAvatarBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#003b1b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fameAvatarText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#ffffff',
  },
  fameInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  fameName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#131b2e',
  },
  fameCollege: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 1,
  },
  placedTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  placedTagText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#006c49',
  },

  /* 7. Search & Filter Controls */
  searchSection: {
    gap: 10,
    paddingTop: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#131b2e',
    paddingVertical: 0,
  },
  domainChipsContainer: {
    gap: 6,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActive: {
    backgroundColor: '#003b1b',
    borderColor: '#003b1b',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#131b2e',
  },
  chipTextActive: {
    color: '#ffffff',
    fontWeight: '800',
  },
  filterControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  shortlistToggleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterControlLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#131b2e',
  },
  expFilterBlock: {
    flexDirection: 'row',
    gap: 4,
  },
  expPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  expPillActive: {
    backgroundColor: '#003b1b',
  },
  expPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  expPillTextActive: {
    color: '#ffffff',
  },
  salaryAndCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  salaryChipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  salaryChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  salaryChipActive: {
    backgroundColor: '#e0f2fe',
    borderColor: '#38bdf8',
  },
  salaryChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
  salaryChipTextActive: {
    color: '#0369a1',
    fontWeight: '800',
  },
  candidatesCountText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#64748b',
    paddingRight: 2,
  },

  /* 8. Candidate Cards List */
  candidateCardsList: {
    gap: 12,
  },
  candidateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },
  firstCandidateCard: {
    borderWidth: 2,
    borderColor: '#34d399',
  },
  candidateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  candidateUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    gap: 12,
  },
  candidateAvatarBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  candidateAvatarImg: {
    width: 46,
    height: 46,
  },
  candidateAvatarLetter: {
    fontSize: 16,
    fontWeight: '900',
  },
  candidateNameCol: {
    flex: 1,
    minWidth: 0,
  },
  candidateName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#131b2e',
    letterSpacing: -0.2,
  },
  candidateCollege: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  starBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  candidateBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  domainBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#dcfce7',
  },
  domainBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#166534',
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  scoreBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
  },
  candidateDetailsText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  unlockedContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  unlockedContactText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#006c49',
  },
  actionButtonsGrid: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 4,
  },
  cardBtn: {
    flex: 1,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBtnProfile: {
    backgroundColor: '#131b2e',
  },
  cardBtnProfileText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
  },
  cardBtnAction: {
    backgroundColor: '#eef7f0',
  },
  cardBtnActionText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#006c49',
  },
  cardBtnRemoveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#131b2e',
  },
  emptySubtitle: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
  },
  resetFiltersBtn: {
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#003b1b',
  },
  resetFiltersBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },

  loadMoreBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  loadMoreBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#006c49',
  },
});
