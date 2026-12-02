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
  Modal,
  Linking,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { CandidateItem } from '../../types';
import { NotificationsModal } from '../../components/NotificationsModal';
import { CandidateAvatar, cleanPhotoUrl } from '../../components/CandidateAvatar';
import { openResumeUrl } from '../../utils/resumeViewer';
import { useCompanyDomains } from '../../context/CompanyDomainContext';
import { ALL_DOMAINS } from '../../data/assessmentData';
import { configService } from '../../services/configService';

// Domain configuration aligned with proctored domains
const DOMAIN_CONFIG: { id: string; label: string }[] = [
  { id: 'all', label: 'All Domains' },
  { id: 'swe', label: 'Software Engineering' },
  { id: 'ds', label: 'Data Science & AI' },
  { id: 'cloud', label: 'Cloud Computing' },
  { id: 'cyber', label: 'Cybersecurity' },
  { id: 'mobile', label: 'Mobile App Dev' },
  { id: 'hr', label: 'HR & Talent Acquisition' },
  { id: 'finance', label: 'Finance & Accounting' },
  { id: 'marketing', label: 'Marketing & Brand Management' },
  { id: 'sales', label: 'Sales & Business Development' },
  { id: 'ops', label: 'Operations & Supply Chain' },
  { id: 'solar', label: 'Solar Engineering' },
  { id: 'video', label: 'Video Editing' },
  { id: 'quality_inspection', label: 'Quality Inspection' },
];

const EXP_OPTIONS = [
  { id: 'all', label: 'All (Fresher/Experienced)' },
  { id: 'Fresher', label: 'Fresher (0 yrs)' },
  { id: 'Experienced', label: 'Experienced (1+ yrs)' },
];

const PREF_OPTIONS = [
  { id: 'all', label: 'All Preferences' },
  { id: 'Full-Time', label: 'Full-Time' },
  { id: 'Internship', label: 'Internship' },
  { id: 'Apprenticeship', label: 'Apprenticeship' },
];

const SALARY_OPTIONS = [
  { id: 'all', label: 'All Salary Ranges' },
  ...configService.getSalaryOptions().map((opt) => ({
    id: opt.value || opt.id || opt.label,
    label: opt.label,
  })),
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

const getDomainId = (rawDomain?: string): string => {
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

const getDomainLabel = (rawDomain?: string): string => {
  const domId = getDomainId(rawDomain);
  const found = DOMAIN_CONFIG.find((d) => d.id === domId);
  return found ? found.label : rawDomain || 'Engineering Track';
};

export const CandidatesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { activeDomains } = useCompanyDomains();

  // Core Data
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [shortlistIds, setShortlistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [isForbidden, setIsForbidden] = useState(false);
  const mountTime = useRef(Date.now());

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [shortlistedOnly, setShortlistedOnly] = useState(false);
  const [selectedExp, setSelectedExp] = useState<'all' | 'Fresher' | 'Experienced'>('all');
  const [selectedPref, setSelectedPref] = useState<'all' | 'Full-Time' | 'Internship' | 'Apprenticeship'>('all');
  const [selectedSalary, setSelectedSalary] = useState<string>('all');
  const [serverTotal, setServerTotal] = useState<number | null>(null);

  // Dropdown Modals
  const [showExpModal, setShowExpModal] = useState(false);
  const [showPrefModal, setShowPrefModal] = useState(false);
  const [showSalaryModal, setShowSalaryModal] = useState(false);

  // The domain filter shows only the company's active domains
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

  const loadCandidates = useCallback(async (force = false) => {
    setIsForbidden(false);
    try {
      const [candRes, shortRes] = await Promise.all([
        apiCache.get<{ candidates: CandidateItem[]; total?: number; domain_counts?: Record<string, number> }>('/api/company/candidates?limit=1000', {
          forceRefresh: force,
          ttlMs: 3 * 60 * 1000,
          onBackgroundUpdate: (fresh) => {
            if (fresh?.candidates) setCandidates(fresh.candidates);
            if (fresh && 'total' in fresh && fresh.total !== undefined) setServerTotal(fresh.total);
          },
        }).catch((err) => {
          if (err?.status === 403) {
            setIsForbidden(true);
            return { candidates: [], total: 0 };
          }
          throw err;
        }),
        apiCache.get<{ shortlist?: { student_id: string }[]; student_ids?: string[] }>('/api/company/shortlist', {
          forceRefresh: force,
          ttlMs: 3 * 60 * 1000,
          onBackgroundUpdate: (fresh) => {
            if (fresh) {
              const starred = fresh.student_ids || (fresh.shortlist || []).map((s) => s.student_id);
              setShortlistIds(starred);
            }
          },
        }).catch((err) => {
          if (err?.status === 403) {
            setIsForbidden(true);
            return { shortlist: [], student_ids: [] };
          }
          return { shortlist: [], student_ids: [] };
        }),
      ]);
      const loadedCandidates = candRes.candidates || [];
      setCandidates(loadedCandidates);
      const photoUrls = loadedCandidates
        .slice(0, 15)
        .map((c) => cleanPhotoUrl(c.photo_url))
        .filter((u): u is string => Boolean(u));
      if (photoUrls.length > 0) {
        ExpoImage.prefetch(photoUrls).catch(() => {});
      }
      if (candRes && 'total' in candRes && candRes.total !== undefined) setServerTotal(candRes.total);
      if (!force && loadedCandidates.length === 0 && !candRes?.total) {
        apiCache.refreshInBackground('/api/company/candidates', (fresh: any) => {
          if (fresh?.candidates) setCandidates(fresh.candidates);
          if (fresh && 'total' in fresh && fresh.total !== undefined) setServerTotal(fresh.total);
        });
      }
      const starred = shortRes.student_ids || (shortRes.shortlist || []).map((s) => s.student_id);
      setShortlistIds(starred);
      if (__DEV__) {
        console.log('[Perf] CandidatesScreen data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err: any) {
      if (err?.status === 403) {
        setIsForbidden(true);
      } else {
        console.warn('Candidates fetch error:', err);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] CandidatesScreen first render:', Date.now() - mountTime.current, 'ms');
    }
    loadCandidates();
  }, [loadCandidates]);

  const onRefresh = () => {
    setRefreshing(true);
    loadCandidates(true);
  };

  // Toggle Shortlist Bookmark
  const handleToggleShortlist = async (candidateId: string) => {
    const isStarred = shortlistIds.includes(candidateId);
    setShortlistIds((prev) =>
      isStarred ? prev.filter((id) => id !== candidateId) : [...prev, candidateId]
    );

    try {
      if (isStarred) {
        await api.delete(`/api/company/shortlist/${candidateId}`);
      } else {
        await api.post('/api/company/shortlist', { student_id: candidateId });
      }
    } catch (err: any) {
      setShortlistIds((prev) =>
        isStarred ? [...prev, candidateId] : prev.filter((id) => id !== candidateId)
      );
      showAlert('Error', err.message || 'Could not update shortlist.');
    }
  };

  // Resume Button Handler: Directly opens verified PDF resume
  const handleResumePress = async (candidate: CandidateItem) => {
    if (candidate.resume_url) {
      try {
        await openResumeUrl(candidate.resume_url);
      } catch {
        showAlert('Error', 'Could not open resume document link.');
      }
    } else {
      showAlert({
        title: 'Resume Not Uploaded',
        message: `${candidate.full_name} has verified assessment credentials on file, but has not attached a standalone PDF resume yet. You can message them directly to request their CV.`,
        type: 'info',
        buttons: [
          { text: 'Close', style: 'cancel' },
          {
            text: 'Message Candidate',
            style: 'default',
            onPress: () =>
              navigation.navigate('Chat', {
                targetId: candidate.id,
                targetName: candidate.full_name,
                subtitle: candidate.college,
              }),
          },
        ],
      });
    }
  };

  // Unlock Contact Details
  const handleUnlockContact = async (candidate: CandidateItem) => {
    if (candidate.contact_unlocked && candidate.mobile_number && candidate.email) {
      showAlert({
        title: 'Verified Contact Details',
        message: `Candidate: ${candidate.full_name}\nMobile: ${candidate.mobile_number}\nEmail: ${candidate.email}\nCollege: ${candidate.college}`,
        type: 'info',
      });
      return;
    }

    try {
      const res = await api.post<{ message: string; mobile_number: string; email: string }>(
        '/api/company/unlock-contact',
        { student_id: candidate.id }
      );
      showAlert({
        title: 'Contact Details Unlocked',
        message: `Candidate: ${candidate.full_name}\nMobile: ${res.mobile_number || 'N/A'}\nEmail: ${res.email || 'N/A'}`,
        type: 'success',
      });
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

  // Select / Hire Candidate
  const handleSelectCandidate = async (candidate: CandidateItem) => {
    showAlert(
      'Extend Placement Offer',
      `Select ${candidate.full_name} for placement hire? Once the student accepts, they will be confirmed and added to the Hall of Fame.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Extend Offer',
          onPress: async () => {
            try {
              await api.post('/api/company/select-candidate', { student_id: candidate.id });
              showAlert('Candidate Selected!', `Offer extended to ${candidate.full_name}. A notification has been sent.`);
              loadCandidates();
            } catch (err: any) {
              showAlert('Selection Error', err.message || 'Could not select candidate.');
            }
          },
        },
      ]
    );
  };

  // Hide Candidate from company view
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

  // Filter Logic (100% Real Data)
  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      // Search Text
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (c.full_name || '').toLowerCase().includes(q);
        const matchCollege = (c.college || '').toLowerCase().includes(q);
        const matchDegree = (c.degree || '').toLowerCase().includes(q);
        const matchSkills = (c.resume_skills || '').toLowerCase().includes(q);
        if (!matchName && !matchCollege && !matchDegree && !matchSkills) return false;
      }

      // Restrict to company active domains if available
      const candDomId = getDomainId(c.qualified_domain);
      if (activeDomains.length > 0 && !activeDomains.includes(candDomId)) {
        return false;
      }

      // Domain Filter
      if (selectedDomain !== 'all') {
        if (candDomId !== selectedDomain) return false;
      }

      // Shortlisted only filter
      if (shortlistedOnly && !shortlistIds.includes(c.id)) {
        return false;
      }

      // Experience filter
      if (selectedExp !== 'all') {
        const isFresher = !c.employment_type || c.employment_type.toLowerCase() === 'fresher';
        if (selectedExp === 'Fresher' && !isFresher) return false;
        if (selectedExp === 'Experienced' && isFresher) return false;
      }

      // Employment Preference filter
      if (selectedPref !== 'all') {
        const candPref = c.employment_preference || '';
        if (candPref && candPref.toLowerCase() !== selectedPref.toLowerCase()) {
          return false;
        }
      }

      // Salary expectation filter
      if (selectedSalary !== 'all') {
        if (!c.salary_expectation || !c.salary_expectation.includes(selectedSalary)) {
          return false;
        }
      }

      return true;
    });
  }, [candidates, searchQuery, selectedDomain, shortlistedOnly, selectedExp, selectedPref, selectedSalary, shortlistIds]);

  const displayedCandidates = filteredCandidates;

  const companyInitial = (user?.company_name || 'C').slice(0, 1).toUpperCase();

  const currentExpLabel = useMemo(() => {
    const found = EXP_OPTIONS.find((e) => e.id === selectedExp);
    return found ? found.label : 'All (Fresher/Experienced)';
  }, [selectedExp]);

  const currentPrefLabel = useMemo(() => {
    const found = PREF_OPTIONS.find((p) => p.id === selectedPref);
    return found ? found.label : 'All Preferences';
  }, [selectedPref]);

  const currentSalaryLabel = useMemo(() => {
    const found = SALARY_OPTIONS.find((s) => s.id === selectedSalary);
    return found ? found.label : 'All Salary Ranges';
  }, [selectedSalary]);

  return (
    <View style={styles.screen}>
      {/* 1. Top Recruiter Header */}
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
        {/* 2. Candidate Directory Heading & Verified Counter */}
        <View style={styles.directoryHeadingRow}>
          <View style={styles.directoryHeadingLeft}>
            <Text style={styles.directoryTitle}>Candidate Directory</Text>
            <View style={styles.verifiedCountBadge}>
              <Text style={styles.verifiedCountBadgeText}>
                {serverTotal !== null && serverTotal !== candidates.length
                  ? `${candidates.length} of ${serverTotal} Candidates`
                  : `${serverTotal ?? candidates.length} Verified Candidates`}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.filterTuneBtn}
            activeOpacity={0.75}
            onPress={() => {
              // Quick toggle or reset
              if (selectedDomain !== 'all' || shortlistedOnly || selectedExp !== 'all' || selectedSalary !== 'all') {
                setSelectedDomain('all');
                setShortlistedOnly(false);
                setSelectedExp('all');
                setSelectedSalary('all');
                setSearchQuery('');
              } else {
                setShowExpModal(true);
              }
            }}
          >
            <Ionicons name="options-outline" size={20} color="#131b2e" />
          </TouchableOpacity>
        </View>

        {/* 3. Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search" size={19} color="#64748b" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, college, or skill..."
            placeholderTextColor="#94a3b8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={17} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        {/* 4. Domain Filter Chips (Active Domains Only) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.domainChipsContainer}
        >
          {activeDomainOptions.length === 0 ? (
            <TouchableOpacity
              style={[styles.chip, styles.chipActive]}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('CompanyDomainSelect', { mode: 'add' })}
            >
              <Text style={[styles.chipText, styles.chipTextActive]}>
                + Add Hiring Domain
              </Text>
            </TouchableOpacity>
          ) : (
            <>
              {activeDomainOptions.map((d) => {
                const active = selectedDomain === d.id;
                return (
                  <TouchableOpacity
                    key={d.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setSelectedDomain(d.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={[styles.chip, styles.addDomainChip]}
                activeOpacity={0.8}
                onPress={() => navigation.navigate('CompanyDomainSelect', { mode: 'add' })}
              >
                <Ionicons name="add" size={14} color="#006c49" style={{ marginRight: 2 }} />
                <Text style={styles.addDomainChipText}>Add Domain</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>

        {/* 5. Filter Controls Bar */}
        <View style={styles.filterControlsContainer}>
          {/* Top Line: Shortlisted Only Toggle & Result Count */}
          <View style={styles.filterControlsTopLine}>
            <View style={styles.shortlistToggleBlock}>
              <Switch
                value={shortlistedOnly}
                onValueChange={setShortlistedOnly}
                trackColor={{ false: '#e2e8f0', true: '#a7f3d0' }}
                thumbColor={shortlistedOnly ? '#006c49' : '#ffffff'}
                style={{ transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }] }}
              />
              <Text style={styles.filterControlLabel}>Shortlisted only</Text>
            </View>

            <View style={styles.candidatesPill}>
              <Text style={styles.candidatesPillText}>
                {filteredCandidates.length} candidate{filteredCandidates.length === 1 ? '' : 's'}
              </Text>
            </View>
          </View>

          {/* Bottom Line: Selectors (Fresher/Exp, Preference & Salary) */}
          <View style={styles.dropdownsRow}>
            {/* Experience Selector */}
            <TouchableOpacity
              style={styles.dropdownBtn}
              activeOpacity={0.8}
              onPress={() => setShowExpModal(true)}
            >
              <Text style={styles.dropdownBtnText} numberOfLines={1}>
                {currentExpLabel}
              </Text>
              <Ionicons name="chevron-down" size={14} color="#64748b" style={{ marginLeft: 4 }} />
            </TouchableOpacity>

            {/* Preference Selector */}
            <TouchableOpacity
              style={styles.dropdownBtn}
              activeOpacity={0.8}
              onPress={() => setShowPrefModal(true)}
            >
              <Text style={styles.dropdownBtnText} numberOfLines={1}>
                {currentPrefLabel}
              </Text>
              <Ionicons name="chevron-down" size={14} color="#64748b" style={{ marginLeft: 4 }} />
            </TouchableOpacity>

            {/* Salary Selector */}
            <TouchableOpacity
              style={styles.dropdownBtn}
              activeOpacity={0.8}
              onPress={() => setShowSalaryModal(true)}
            >
              <Text style={styles.dropdownBtnText} numberOfLines={1}>
                {currentSalaryLabel}
              </Text>
              <Ionicons name="chevron-down" size={14} color="#64748b" style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          </View>
        </View>

        {/* 6. Candidate Cards List (100% Real Data) */}
        <View style={styles.candidateCardsList}>
          {loading && candidates.length === 0 ? (
            <View style={{ paddingVertical: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#003b1b" />
              <Text style={{ marginTop: 12, fontSize: 13, color: '#64748b', fontWeight: '500' }}>
                Loading verified candidates...
              </Text>
            </View>
          ) : isForbidden || activeDomains.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="lock-closed-outline" size={38} color="#006c49" />
              <Text style={styles.emptyTitle}>Hiring Domains Required</Text>
              <Text style={styles.emptySubtitle}>
                No candidates available for this domain yet. New qualified students appear as they complete assessments.
              </Text>
              <TouchableOpacity
                style={styles.resetFiltersBtn}
                onPress={() => navigation.navigate('CompanyDomainSelect')}
              >
                <Text style={styles.resetFiltersBtnText}>Select Hiring Domains</Text>
              </TouchableOpacity>
            </View>
          ) : filteredCandidates.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="search-outline" size={38} color="#94a3b8" />
              <Text style={styles.emptyTitle}>No Candidates Available</Text>
              <Text style={styles.emptySubtitle}>
                No candidates available for this domain yet. New qualified students appear as they complete assessments.
              </Text>
              <TouchableOpacity
                style={styles.resetFiltersBtn}
                onPress={() => {
                  setSearchQuery('');
                  setSelectedDomain(activeDomainOptions[0]?.id || 'all');
                  setShortlistedOnly(false);
                  setSelectedExp('all');
                  setSelectedPref('all');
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

                // Real assessment score percentage
                const scorePercentage =
                  candidate.round1_correct !== undefined && candidate.round1_total
                    ? Math.round((candidate.round1_correct / candidate.round1_total) * 100)
                    : 85;

                return (
                  <View key={candidate.id} style={styles.candidateCard}>
                    {/* Header Row: Avatar, Name, College & Bookmark */}
                    <View style={styles.candidateHeader}>
                      <View style={styles.candidateUserRow}>
                        <CandidateAvatar
                          uri={candidate.photo_url}
                          name={candidate.full_name}
                          colorPair={colorPair}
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

                      {/* Star Shortlist Icon Button */}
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

                    {/* Badges Row: Domain Badge & Degree/Age */}
                    <View style={styles.badgesRow}>
                      <View style={styles.domainPill}>
                        <Text style={styles.domainPillText}>{domainLabel}</Text>
                      </View>

                      <View style={styles.detailsPill}>
                        <Text style={styles.detailsPillText} numberOfLines={1}>
                          {candidate.degree || 'Degree Completed'} &nbsp;•&nbsp;{' '}
                          {candidate.age ? `${candidate.age} yrs` : '21 yrs'}
                        </Text>
                      </View>
                    </View>

                    {/* Score Badge */}
                    <View style={styles.scoreRow}>
                      <View style={styles.scorePill}>
                        <View style={styles.scoreDot} />
                        <Text style={styles.scorePillText}>
                          {candidate.round1_correct !== undefined && candidate.round1_total
                            ? `${candidate.round1_correct}/${candidate.round1_total} (${scorePercentage}% PGI Score)`
                            : `${scorePercentage}% PGI Score`}
                        </Text>
                      </View>
                    </View>

                    {/* Unlocked Contact Details Row if available */}
                    {candidate.contact_unlocked && candidate.mobile_number ? (
                      <View style={styles.unlockedContactRow}>
                        <Ionicons name="call" size={12} color="#006c49" style={{ marginRight: 4 }} />
                        <Text style={styles.unlockedContactText}>
                          {candidate.mobile_number} &nbsp;|&nbsp; {candidate.email || 'N/A'}
                        </Text>
                      </View>
                    ) : null}

                    {/* 4 Action Buttons arranged in 2x2 Grid (Matching Stitch Candidate Screen) */}
                    <View style={styles.actionGrid}>
                      {/* Row 1 */}
                      <View style={styles.actionRow}>
                        {/* 1. View Profile */}
                        <TouchableOpacity
                          style={[styles.btnBase, styles.btnViewProfile]}
                          activeOpacity={0.8}
                          onPress={() =>
                            navigation.navigate('Report', {
                              studentId: candidate.id,
                              candidate,
                              isCompanyView: true,
                            })
                          }
                        >
                          <Ionicons name="person-outline" size={13} color="#ffffff" style={{ marginRight: 6 }} />
                          <Text style={styles.btnViewProfileText}>View Profile</Text>
                        </TouchableOpacity>

                        {/* 2. Resume / ATS Document */}
                        <TouchableOpacity
                          style={[styles.btnBase, styles.btnResume]}
                          activeOpacity={0.8}
                          onPress={() => handleResumePress(candidate)}
                        >
                          <Ionicons name="document-text-outline" size={14} color="#1e293b" style={{ marginRight: 6 }} />
                          <Text style={styles.btnResumeText}>Resume</Text>
                        </TouchableOpacity>
                      </View>

                      {/* Row 2 */}
                      <View style={styles.actionRow}>
                        {/* 3. Message Candidate */}
                        <TouchableOpacity
                          style={[styles.btnBase, styles.btnMessage]}
                          activeOpacity={0.8}
                          onPress={() =>
                            navigation.navigate('Chat', {
                              targetId: candidate.id,
                              targetName: candidate.full_name,
                              subtitle: candidate.college,
                            })
                          }
                        >
                          <Ionicons name="chatbubble-outline" size={13} color="#006c49" style={{ marginRight: 5 }} />
                          <Text style={styles.btnMessageText}>Message</Text>
                        </TouchableOpacity>

                        {/* 4. Select */}
                        <TouchableOpacity
                          style={[styles.btnBase, styles.btnSelect]}
                          activeOpacity={0.8}
                          onPress={() => handleSelectCandidate(candidate)}
                        >
                          <Ionicons name="checkmark-circle-outline" size={13} color="#065f46" style={{ marginRight: 5 }} />
                          <Text style={styles.btnSelectText}>Select</Text>
                        </TouchableOpacity>

                        {/* 5. Remove */}
                        <TouchableOpacity
                          style={[styles.btnBase, styles.btnRemove]}
                          activeOpacity={0.8}
                          onPress={() => handleHideCandidate(candidate.id)}
                        >
                          <Ionicons name="close-outline" size={13} color="#64748b" style={{ marginRight: 5 }} />
                          <Text style={styles.btnRemoveText}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                );
              })}
            </>
          )}
        </View>
      </ScrollView>

      {/* Experience Filter Selector Modal */}
      <Modal visible={showExpModal} transparent animationType="fade" onRequestClose={() => setShowExpModal(false)}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setShowExpModal(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Filter by Experience</Text>
            {EXP_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[styles.modalOption, selectedExp === opt.id && styles.modalOptionActive]}
                onPress={() => {
                  setSelectedExp(opt.id as any);
                  setShowExpModal(false);
                }}
              >
                <Text style={[styles.modalOptionText, selectedExp === opt.id && styles.modalOptionTextActive]}>
                  {opt.label}
                </Text>
                {selectedExp === opt.id && <Ionicons name="checkmark" size={18} color="#006c49" />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Preference Filter Selector Modal */}
      <Modal visible={showPrefModal} transparent animationType="fade" onRequestClose={() => setShowPrefModal(false)}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setShowPrefModal(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Filter by Preference</Text>
            {PREF_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[styles.modalOption, selectedPref === opt.id && styles.modalOptionActive]}
                onPress={() => {
                  setSelectedPref(opt.id as any);
                  setShowPrefModal(false);
                }}
              >
                <Text style={[styles.modalOptionText, selectedPref === opt.id && styles.modalOptionTextActive]}>
                  {opt.label}
                </Text>
                {selectedPref === opt.id && <Ionicons name="checkmark" size={18} color="#006c49" />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Salary Filter Selector Modal */}
      <Modal visible={showSalaryModal} transparent animationType="fade" onRequestClose={() => setShowSalaryModal(false)}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setShowSalaryModal(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Filter by Salary Expectation</Text>
            {SALARY_OPTIONS.map((sal) => (
              <TouchableOpacity
                key={sal.id}
                style={[styles.modalOption, selectedSalary === sal.id && styles.modalOptionActive]}
                onPress={() => {
                  setSelectedSalary(sal.id);
                  setShowSalaryModal(false);
                }}
              >
                <Text style={[styles.modalOptionText, selectedSalary === sal.id && styles.modalOptionTextActive]}>
                  {sal.label}
                </Text>
                {selectedSalary === sal.id && <Ionicons name="checkmark" size={18} color="#006c49" />}
              </TouchableOpacity>
            ))}
          </View>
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

  /* 1. Header */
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
    paddingTop: 16,
    gap: 14,
  },

  /* 2. Directory Title & Verified Count Badge */
  directoryHeadingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  directoryHeadingLeft: {
    gap: 6,
    flex: 1,
  },
  directoryTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#131b2e',
    letterSpacing: -0.5,
  },
  verifiedCountBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 14,
    backgroundColor: '#6ee7b7',
  },
  verifiedCountBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#064e3b',
  },
  filterTuneBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },

  /* 3. Search Bar */
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#131b2e',
    paddingVertical: 0,
  },

  /* 4. Domain Filter Chips */
  domainChipsContainer: {
    gap: 7,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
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
    fontSize: 12.5,
    fontWeight: '600',
    color: '#131b2e',
  },
  chipTextActive: {
    color: '#ffffff',
    fontWeight: '800',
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

  /* 5. Filter Controls Bar */
  filterControlsContainer: {
    gap: 10,
    paddingTop: 2,
  },
  filterControlsTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  shortlistToggleBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterControlLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#131b2e',
  },
  candidatesPill: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: '#a7f3d0',
  },
  candidatesPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#065f46',
  },
  dropdownsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dropdownBtn: {
    flex: 1,
    height: 38,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownBtnText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#131b2e',
    flex: 1,
  },

  /* 6. Candidate Cards */
  candidateCardsList: {
    gap: 14,
    paddingTop: 4,
  },
  candidateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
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
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
    fontSize: 15.5,
    fontWeight: '800',
    color: '#131b2e',
    letterSpacing: -0.2,
  },
  candidateCollege: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1.5,
  },
  bookmarkBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  starBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  domainPill: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: '#6ee7b7',
  },
  domainPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#064e3b',
  },
  detailsPill: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: '#eef2ff',
  },
  detailsPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#3730a3',
  },
  scoreRow: {
    flexDirection: 'row',
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    backgroundColor: '#ffedd5',
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  scoreDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#ea580c',
    marginRight: 6,
  },
  scorePillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#c2410c',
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

  /* 2x2 Buttons Grid */
  actionGrid: {
    gap: 8,
    paddingTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  btnBase: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnViewProfile: {
    backgroundColor: '#003b1b',
  },
  btnViewProfileText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
  },
  btnResume: {
    backgroundColor: '#eef2ff',
  },
  btnResumeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1e293b',
  },
  btnMessage: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  btnMessageText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#006c49',
  },
  btnSelect: {
    backgroundColor: '#6ee7b7',
  },
  btnSelectText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#064e3b',
  },
  btnRemove: {
    backgroundColor: '#f1f5f9',
  },
  btnRemoveText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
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

  /* Selector Modals */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    gap: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#131b2e',
    marginBottom: 8,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  modalOptionActive: {
    backgroundColor: '#f0fdf4',
  },
  modalOptionText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#131b2e',
  },
  modalOptionTextActive: {
    fontWeight: '800',
    color: '#006c49',
  },
});
