import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  Share,
  Linking,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Loader } from '../../components/Loader';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { Company } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { NotificationsModal } from '../../components/NotificationsModal';
import { CandidateAvatar } from '../../components/CandidateAvatar';

type FilterType = 'all' | 'hiring' | 'open' | 'tieups' | 'eligible';

const DOMAIN_OPTIONS = [
  'All Domains (Tech, Core, Sales, Finance)',
  'Software & Cloud (Tech)',
  'CleanTech & Renewable (Core)',
  'Embedded & Industrial IoT',
  'Management, Sales & Finance',
];

// Local bundled assets for corporate partners
const LOCAL_COMPANY_LOGOS: Record<string, any> = {
  novok: require('../../../assets/companies/novok.png'),
  kalyan: require('../../../assets/companies/kalyan_jewellers.png'),
  infosys: require('../../../assets/companies/infosys_bpm.png'),
  'tata strive': require('../../../assets/companies/tata_strive.png'),
  muthoot: require('../../../assets/companies/muthoot_finance.png'),
  quess: require('../../../assets/companies/quess_corp.png'),
  'plant green': require('../../../assets/pgi logo.png'),
};

export const JobsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [selectedDomain, setSelectedDomain] = useState<string>(DOMAIN_OPTIONS[0]);
  const [showDomainPicker, setShowDomainPicker] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

  // Modals
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const mountTime = useRef(Date.now());

  const isEligible = user?.assessment_status === 'eligible';

  const loadData = useCallback(async (force = false) => {
    try {
      const compRes = await apiCache.get<{ companies: Company[] }>('/api/dashboard/companies', {
        forceRefresh: force,
        ttlMs: 5 * 60 * 1000,
        onBackgroundUpdate: (res) => {
          if (res?.companies) setCompanies(res.companies);
        },
      });
      if (compRes?.companies) {
        setCompanies(compRes.companies);
      }
      if (__DEV__) {
        console.log('[Perf] JobsScreen data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err) {
      console.warn('Companies fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] JobsScreen first render:', Date.now() - mountTime.current, 'ms');
    }
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData(true);
  };

  const activelyHiringCount = useMemo(() => {
    return companies.filter((c) => Boolean(c.has_openings)).length;
  }, [companies]);

  const eligibleCount = useMemo(() => {
    return isEligible ? activelyHiringCount : 0;
  }, [isEligible, activelyHiringCount]);

  // Filtering logic
  const filteredCompanies = useMemo(() => {
    return companies.filter((c) => {
      // 1. Text Search
      const query = searchQuery.trim().toLowerCase();
      let matchesSearch = true;
      if (query) {
        const nameMatch = c.name.toLowerCase().includes(query);
        const rolesMatch = c.roles?.some((r) => r.toLowerCase().includes(query));
        matchesSearch = Boolean(nameMatch || rolesMatch);
      }

      // 2. Filter Pills
      let matchesFilter = true;
      if (activeFilter === 'hiring' || activeFilter === 'open') {
        matchesFilter = Boolean(c.has_openings);
      } else if (activeFilter === 'eligible') {
        matchesFilter = isEligible ? Boolean(c.has_openings) : true;
      }

      // 3. Domain Filter
      let matchesDomain = true;
      if (selectedDomain !== DOMAIN_OPTIONS[0]) {
        const d = selectedDomain.toLowerCase();
        if (d.includes('software') || d.includes('tech')) {
          matchesDomain = Boolean(
            c.name.toLowerCase().includes('softech') ||
            c.name.toLowerCase().includes('infosys') ||
            c.name.toLowerCase().includes('congruent') ||
            c.roles?.some((r) => /developer|software|admin|it|programmer/i.test(r))
          );
        } else if (d.includes('cleantech') || d.includes('renewable')) {
          matchesDomain = Boolean(
            c.name.toLowerCase().includes('power') ||
            c.name.toLowerCase().includes('renew') ||
            c.name.toLowerCase().includes('plant green') ||
            c.name.toLowerCase().includes('solar') ||
            c.roles?.some((r) => /solar|energy|green|hvac/i.test(r))
          );
        } else if (d.includes('embedded') || d.includes('iot')) {
          matchesDomain = Boolean(
            c.name.toLowerCase().includes('ipcs') ||
            c.roles?.some((r) => /engineer|embedded|plc|instrumentation/i.test(r))
          );
        } else if (d.includes('sales') || d.includes('finance')) {
          matchesDomain = Boolean(
            c.roles?.some((r) => /sales|finance|tele|bde|hr|account/i.test(r))
          );
        }
      }

      return matchesSearch && matchesFilter && matchesDomain;
    });
  }, [companies, searchQuery, activeFilter, selectedDomain, isEligible]);

  const handleShareWhatsApp = async () => {
    const text = `Plant Green Inertia Placement Portal: ${companies.length} corporate partner companies are actively hiring! View participating recruiters and interview drives.`;
    const url = `whatsapp://send?text=${encodeURIComponent(text)}`;
    const canOpen = await Linking.canOpenURL(url).catch(() => false);
    if (canOpen) {
      await Linking.openURL(url);
    } else {
      await Share.share({
        title: 'PGI Corporate Placement Directory',
        message: text,
      });
    }
  };

  // Helper for company initials monogram
  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // Helper for monogram background colors
  const getMonogramColor = (name: string) => {
    const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const bgList = ['#dbeafe', '#e0e7ff', '#fef3c7', '#dcfce7', '#fae8ff', '#f3f4f6'];
    const textList = ['#1d4ed8', '#4338ca', '#b45309', '#15803d', '#86198f', '#374151'];
    const idx = hash % bgList.length;
    return { bg: bgList[idx], text: textList[idx] };
  };

  // Helper to resolve company logo (local bundle > remote Supabase URL > styled icon > monogram)
  const resolveLogo = (comp: Company) => {
    const lower = comp.name.toLowerCase();

    // 1. Local bundle mapping
    for (const [key, source] of Object.entries(LOCAL_COMPANY_LOGOS)) {
      if (lower.includes(key)) {
        return { kind: 'image' as const, source };
      }
    }

    // 2. Specific Stitch design domain icons (Tata Power Solar, Schneider Electric Bolt)
    if (lower.includes('tata power') || lower.includes('renewable')) {
      return {
        kind: 'icon' as const,
        iconName: 'sunny' as const,
        bg: '#ecfdf5',
        border: '#a7f3d0',
        color: '#065f46',
      };
    }
    if (lower.includes('schneider') || lower.includes('electric')) {
      return {
        kind: 'icon' as const,
        iconName: 'flash' as const,
        bg: '#f1f5f9',
        border: '#e2e8f0',
        color: '#059669',
      };
    }

    // 3. Remote URL from database
    if (comp.logo_url && !failedLogos[comp.id]) {
      return { kind: 'image' as const, source: { uri: comp.logo_url } };
    }

    // 4. Fallback monogram
    return { kind: 'monogram' as const };
  };

  return (
    <View style={styles.screen}>
      {/* Fixed Top App Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.brandRow}>
          <ExpoImage
            source={require('../../../assets/pgi logo.png')}
            style={styles.headerLogo}
            contentFit="contain"
          />
          <View style={styles.brandTextCol}>
            <Text style={styles.headerTitle}>Corporate Partner Directory</Text>
            <Text style={styles.headerSubtitle}>Companies</Text>
          </View>
        </View>

        <View style={styles.topActionsRow}>
          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => {
              showAlert({
                title: 'Placement Help & Support',
                message:
                  'PGI Placement Assistance Desk\n\n' +
                  '• Phone: +91 44 2827 9100\n' +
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

      <FlatList
        data={filteredCompanies}
        keyExtractor={(item) => item.id}
        initialNumToRender={8}
        windowSize={5}
        maxToRenderPerBatch={8}
        removeClippedSubviews={Platform.OS === 'android'}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom + 52, 64) },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#14532d']}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerSections}>
            {/* 1. Hero / Institutional Matrix Banner */}
            <View style={styles.heroBanner}>
              {/* Top Badge Row */}
              <View style={styles.heroTopBadges}>
                <View style={styles.matrixPill}>
                  <Text style={styles.matrixPillText}>INSTITUTIONAL DRIVE MATRIX</Text>
                </View>
                <View style={styles.activeCyclePill}>
                  <View style={styles.pulsingDot} />
                  <Text style={styles.activeCycleText}>
                    {activelyHiringCount} Companies Active This Cycle
                  </Text>
                </View>
              </View>

              {/* Title & Subtitle */}
              <Text style={styles.heroTitle}>
                Corporate Tie-ups & Campus Recruitment Drives
              </Text>
              <Text style={styles.heroSubtitle}>
                Direct placement partnerships affiliated with Plant Green Inertia. Verified match criteria mapped against candidate profiles.
              </Text>

              {/* 3-Column Stats Card */}
              <View style={styles.statsCardContainer}>
                <View style={styles.statColumn}>
                  <Text style={styles.statLabel}>TOTAL PARTNERS</Text>
                  <Text style={styles.statNumber}>{companies.length}</Text>
                  <Text style={styles.statSub}>All verified</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statColumn}>
                  <Text style={[styles.statLabel, { color: '#87e8b6' }]}>ACTIVELY HIRING</Text>
                  <Text style={[styles.statNumber, { color: '#87e8b6' }]}>{activelyHiringCount}</Text>
                  <Text style={styles.statSub}>Live roles open</Text>
                </View>

                <View style={styles.statDivider} />

                <View style={styles.statColumn}>
                  <Text style={styles.statLabel}>ELIGIBLE DRIVES</Text>
                  <Text style={styles.statNumber}>{companies.length}</Text>
                  <Text style={styles.statSub}>Based on profile</Text>
                </View>
              </View>
            </View>

            {/* 2. Notice Banner */}
            <View style={styles.noticeCard}>
              <View style={styles.noticeTopRow}>
                <View style={styles.noticeIconCircle}>
                  <Ionicons name="megaphone-outline" size={18} color="#334155" />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.noticeBadge}>
                    <Text style={styles.noticeBadgeText}>NOTICE</Text>
                  </View>
                  <Text style={styles.noticeMainText}>
                    PGI Merit Placement: Students who clear the assessment qualify for the Hall of Fame. Partner companies directly review verified candidates and select students.
                  </Text>
                </View>
              </View>

              <View style={styles.noticeButtonsRow}>
                <TouchableOpacity
                  style={styles.noticeBtnWhatsApp}
                  onPress={handleShareWhatsApp}
                  activeOpacity={0.8}
                >
                  <Ionicons name="logo-whatsapp" size={15} color="#059669" style={{ marginRight: 6 }} />
                  <Text style={styles.noticeBtnWhatsAppText}>Notify WhatsApp</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.noticeBtnHallOfFame}
                  onPress={() => navigation.navigate('HallOfFame')}
                  activeOpacity={0.8}
                >
                  <Ionicons name="trophy-outline" size={15} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.noticeBtnHallOfFameText}>Hall of Fame</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 3. Search & Filter Bar */}
            <View style={styles.filterSection}>
              {/* Search Input */}
              <View style={styles.searchBar}>
                <Ionicons name="search" size={17} color="#94a3b8" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search companies by name, role, technology (e.g. Zoho, Novok...)"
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

              {/* Domain Dropdown Selector */}
              <TouchableOpacity
                style={styles.domainSelector}
                onPress={() => setShowDomainPicker(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.domainSelectorText} numberOfLines={1}>
                  {selectedDomain}
                </Text>
                <Ionicons name="chevron-down" size={16} color="#64748b" />
              </TouchableOpacity>

              {/* Horizontal Filter Chips */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsScroll}
              >
                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    activeFilter === 'all' && styles.filterChipActive,
                  ]}
                  onPress={() => setActiveFilter('all')}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === 'all' && styles.filterChipTextActive,
                    ]}
                  >
                    All Partners ({companies.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    activeFilter === 'hiring' && styles.filterChipActive,
                  ]}
                  onPress={() => setActiveFilter('hiring')}
                >
                  <View style={styles.greenChipDot} />
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === 'hiring' && styles.filterChipTextActive,
                    ]}
                  >
                    Currently Hiring ({activelyHiringCount})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    activeFilter === 'open' && styles.filterChipActive,
                  ]}
                  onPress={() => setActiveFilter('open')}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === 'open' && styles.filterChipTextActive,
                    ]}
                  >
                    Open Drives ({activelyHiringCount})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    activeFilter === 'tieups' && styles.filterChipActive,
                  ]}
                  onPress={() => setActiveFilter('tieups')}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === 'tieups' && styles.filterChipTextActive,
                    ]}
                  >
                    All {companies.length} Tie-ups
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.filterChip,
                    activeFilter === 'eligible' && styles.filterChipActive,
                  ]}
                  onPress={() => setActiveFilter('eligible')}
                >
                  <View style={styles.greenChipDot} />
                  <Text
                    style={[
                      styles.filterChipText,
                      activeFilter === 'eligible' && styles.filterChipTextActive,
                    ]}
                  >
                    Eligible for Interview
                  </Text>
                </TouchableOpacity>
              </ScrollView>
            </View>

            {/* 4. Directory Subheader & Counters */}
            <View style={styles.directorySubheader}>
              <Text style={styles.directoryTitle}>Corporate Partner Directory</Text>
              <View style={styles.directoryBadgesRow}>
                <View style={styles.enlistedBadge}>
                  <Text style={styles.enlistedBadgeText}>
                    {filteredCompanies.length} Total Enlisted
                  </Text>
                </View>
                <View style={styles.driveStatusIndicator}>
                  <View style={[styles.statusDot, { backgroundColor: '#10b981' }]} />
                  <Text style={styles.statusDotText}>Live Hiring Drive</Text>
                </View>
                <View style={styles.driveStatusIndicator}>
                  <View style={[styles.statusDot, { backgroundColor: '#cbd5e1' }]} />
                  <Text style={[styles.statusDotText, { color: '#94a3b8' }]}>
                    Drive Scheduled
                  </Text>
                </View>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const initials = getInitials(item.name);
          const colorPair = getMonogramColor(item.name);
          const logoConfig = resolveLogo(item);

          const primaryRole =
            item.roles && item.roles.length > 0
              ? item.roles[0].replace(/^[-\s]+/, '')
              : 'Corporate Recruitment Partner';
          const roleBadgeText =
            item.roles && item.roles.length > 0
              ? primaryRole
              : 'Verified Corporate Partner';

          return (
            <View style={styles.companyCard}>
              {/* Card Top Row: Logo/Avatar + Hiring Tag (Consistently Aligned) */}
              <View style={styles.cardHeaderRow}>
                {logoConfig.kind === 'image' ? (
                  <View style={styles.logoBox}>
                    <ExpoImage
                      source={logoConfig.source}
                      style={styles.companyLogoImg}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      transition={150}
                      onError={() => {
                        setFailedLogos((prev) => ({ ...prev, [item.id]: true }));
                      }}
                    />
                  </View>
                ) : logoConfig.kind === 'icon' ? (
                  <View
                    style={[
                      styles.iconBox,
                      {
                        backgroundColor: logoConfig.bg,
                        borderColor: logoConfig.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={logoConfig.iconName}
                      size={22}
                      color={logoConfig.color}
                    />
                  </View>
                ) : (
                  <View
                    style={[
                      styles.monogramBox,
                      { backgroundColor: colorPair.bg },
                    ]}
                  >
                    <Text style={[styles.monogramText, { color: colorPair.text }]}>
                      {initials}
                    </Text>
                  </View>
                )}

                {item.has_openings ? (
                  <View style={styles.openRoleBadge}>
                    <View style={styles.greenChipDot} />
                    <Text style={styles.openRoleBadgeText}>
                      {item.roles && item.roles.length > 0
                        ? `${item.roles.length} Open Role${item.roles.length > 1 ? 's' : ''}`
                        : 'Actively Hiring'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.scheduledBadge}>
                    <View style={[styles.greenChipDot, { backgroundColor: '#94a3b8' }]} />
                    <Text style={styles.scheduledBadgeText}>Drive Scheduled</Text>
                  </View>
                )}
              </View>

              {/* Company Name & Verified Check */}
              <View style={styles.nameSection}>
                <View style={styles.nameRow}>
                  <Text style={styles.companyName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color="#3b82f6"
                    style={{ marginLeft: 4 }}
                  />
                </View>
                <Text style={styles.companySubRole} numberOfLines={1}>
                  {primaryRole}
                </Text>
              </View>

              {/* Tag / Role Chip */}
              <View style={styles.roleChipRow}>
                <View style={styles.roleTagPill}>
                  <Text style={styles.roleTagPillText} numberOfLines={1}>
                    {roleBadgeText}
                  </Text>
                </View>
              </View>

              {/* Meta Divider: Hiring Status & Placement Mode */}
              <View style={styles.cardMetaBlock}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Hiring Status:</Text>
                  <Text style={styles.metaStatusGreen}>Active Recruitment Drive</Text>
                </View>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Placement Mode:</Text>
                  <Text style={styles.metaModeDark}>
                    {item.has_openings
                      ? 'Direct Recruiter Outreach'
                      : 'Campus Shortlisting Drive'}
                  </Text>
                </View>
              </View>

              {/* Primary Action Button: View Company Details (Strictly Informational, No Apply) */}
              <TouchableOpacity
                style={styles.viewDetailsBtn}
                onPress={() => setSelectedCompany(item)}
                activeOpacity={0.88}
              >
                <Text style={styles.viewDetailsBtnText}>View Company Details</Text>
                <Ionicons name="arrow-forward" size={16} color="#ffffff" />
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={
          loading && companies.length === 0 ? (
            <View style={{ paddingVertical: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#14532d" />
              <Text style={{ marginTop: 12, fontSize: 13, color: '#64748b', fontWeight: '500' }}>
                Loading corporate partner directory...
              </Text>
            </View>
          ) : (
            <EmptyState
              icon="business-outline"
              title="No Matching Companies"
              description="Try clearing your search query or selecting a different domain filter."
            />
          )
        }
      />

      {/* Domain Selector Bottom Modal */}
      <Modal
        visible={showDomainPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDomainPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setShowDomainPicker(false)}
        >
          <View style={styles.domainPickerSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select Placement Domain</Text>
            {DOMAIN_OPTIONS.map((domain, idx) => (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.domainOptionItem,
                  selectedDomain === domain && styles.domainOptionItemActive,
                ]}
                onPress={() => {
                  setSelectedDomain(domain);
                  setShowDomainPicker(false);
                }}
              >
                <Text
                  style={[
                    styles.domainOptionText,
                    selectedDomain === domain && styles.domainOptionTextActive,
                  ]}
                >
                  {domain}
                </Text>
                {selectedDomain === domain && (
                  <Ionicons name="checkmark" size={18} color="#14532d" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Company Details Modal (View Details Only — Recruitment is Recruiter-Driven) */}
      <Modal
        visible={Boolean(selectedCompany)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedCompany(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom + 16, 24) },
            ]}
          >
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderInfo}>
                {selectedCompany && (() => {
                  const modalLogo = resolveLogo(selectedCompany);
                  if (modalLogo.kind === 'image') {
                    return (
                      <View style={styles.modalLogoBox}>
                        <ExpoImage
                          source={modalLogo.source}
                          style={styles.modalLogoImg}
                          contentFit="contain"
                          cachePolicy="memory-disk"
                          transition={150}
                        />
                      </View>
                    );
                  }
                  if (modalLogo.kind === 'icon') {
                    return (
                      <View
                        style={[
                          styles.modalLogoBox,
                          {
                            backgroundColor: modalLogo.bg,
                            borderColor: modalLogo.border,
                          },
                        ]}
                      >
                        <Ionicons
                          name={modalLogo.iconName}
                          size={24}
                          color={modalLogo.color}
                        />
                      </View>
                    );
                  }
                  return (
                    <View
                      style={[
                        styles.modalLogoBox,
                        {
                          backgroundColor: getMonogramColor(
                            selectedCompany.name
                          ).bg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.monogramText,
                          {
                            color: getMonogramColor(
                              selectedCompany.name
                            ).text,
                          },
                        ]}
                      >
                        {getInitials(selectedCompany.name)}
                      </Text>
                    </View>
                  );
                })()}

                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={styles.modalTitle} numberOfLines={1}>
                      {selectedCompany?.name}
                    </Text>
                    <Ionicons
                      name="checkmark-circle"
                      size={16}
                      color="#3b82f6"
                      style={{ marginLeft: 4 }}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', marginTop: 4 }}>
                    {selectedCompany?.has_openings ? (
                      <View style={styles.openRoleBadge}>
                        <View style={styles.greenChipDot} />
                        <Text style={styles.openRoleBadgeText}>Actively Hiring</Text>
                      </View>
                    ) : (
                      <View style={styles.scheduledBadge}>
                        <Text style={styles.scheduledBadgeText}>
                          Placement Tie-Up Partner
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedCompany(null)}
                style={styles.closeBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color="#1e293b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Placement Roles Section */}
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
                        <Text style={styles.detailRoleText}>
                          {r.replace(/^[-\s]+/, '')}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <View style={styles.detailRoleItem}>
                      <Ionicons name="checkmark-circle" size={16} color="#15803d" />
                      <Text style={styles.detailRoleText}>
                        Graduate Engineer Trainee / Technical Associate
                      </Text>
                    </View>
                  )}
                </View>
              </View>

              {/* Campus Recruitment Process Notice */}
              <View style={styles.detailSection}>
                <View style={styles.sectionTitleRow}>
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color="#14532d"
                  />
                  <Text style={styles.detailSectionTitle}>
                    Campus Recruitment & Shortlisting Process
                  </Text>
                </View>
                <View style={styles.infoCard}>
                  <Text style={styles.infoText}>
                    • <Text style={{ fontWeight: '700' }}>Direct Corporate Sourcing:</Text>{' '}
                    Recruiter teams from {selectedCompany?.name} directly review student credentials, technical assessment scores, and verified portfolios.
                  </Text>
                  <Text style={[styles.infoText, { marginTop: 8 }]}>
                    • <Text style={{ fontWeight: '700' }}>No Manual Application Needed:</Text>{' '}
                    Students only need to maintain an active, qualified score in the AI Assessment Suite. Shortlists and interview schedules are extended directly by the company.
                  </Text>
                  <Text style={[styles.infoText, { marginTop: 8 }]}>
                    • <Text style={{ fontWeight: '700' }}>Eligibility Criteria:</Text>{' '}
                    Ensure your profile summary, degree marks, and resume PDF are uploaded in the Profile tab.
                  </Text>
                  <Text style={[styles.infoText, { marginTop: 8 }]}>
                    • <Text style={{ fontWeight: '700' }}>Placement Help Desk:</Text>{' '}
                    For campus inquiries or recruiter assistance, contact +91 44 2827 9100 or placement@plantgreeninertia.com.
                  </Text>
                </View>
              </View>

              {/* Close Button */}
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setSelectedCompany(null)}
                activeOpacity={0.85}
              >
                <Text style={styles.modalCloseBtnText}>Close Company Details</Text>
              </TouchableOpacity>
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
    backgroundColor: '#f4f7f5',
  },

  /* Top Bar */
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
  },
  headerLogo: {
    width: 32,
    height: 32,
    marginRight: 10,
  },
  brandTextCol: {},
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#003b1b',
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
    gap: 10,
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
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
    backgroundColor: '#10b981',
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatarImg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: '#10b981',
  },
  avatarPlaceholder: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#003b1b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 14,
    fontWeight: '800',
    color: '#ffffff',
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },

  /* List & Header */
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },
  headerSections: {
    gap: 14,
    marginBottom: 4,
  },

  /* 1. Hero Matrix Banner */
  heroBanner: {
    backgroundColor: '#093922',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  heroTopBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  matrixPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  matrixPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: 'rgba(255,255,255,0.9)',
    letterSpacing: 0.5,
  },
  activeCyclePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulsingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34d399',
  },
  activeCycleText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#87e8b6',
  },
  heroTitle: {
    fontSize: 19.5,
    fontWeight: '800',
    color: '#ffffff',
    lineHeight: 26,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.8)',
    lineHeight: 19,
    marginBottom: 16,
  },
  statsCardContainer: {
    backgroundColor: 'rgba(6, 38, 23, 0.75)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    paddingVertical: 12,
    paddingHorizontal: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 34,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '900',
    color: '#ffffff',
    lineHeight: 26,
  },
  statSub: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 1,
  },

  /* 2. Notice Card */
  noticeCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  noticeTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  noticeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#0f172a',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    marginBottom: 4,
  },
  noticeBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.5,
  },
  noticeMainText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1e293b',
    lineHeight: 19,
  },
  noticeButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  noticeBtnWhatsApp: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBtnWhatsAppText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  noticeBtnHallOfFame: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#003b1b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBtnHallOfFameText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* 3. Search & Filter Section */
  filterSection: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    gap: 10,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    paddingVertical: 0,
  },
  domainSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 46,
  },
  domainSelectorText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  filterChipsScroll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
  },
  filterChipActive: {
    backgroundColor: '#0f172a',
  },
  filterChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#475569',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  greenChipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
    marginRight: 5,
  },

  /* 4. Directory Subheader */
  directorySubheader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  directoryTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  directoryBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  enlistedBadge: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  enlistedBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#334155',
  },
  driveStatusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusDotText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },

  /* Company Card */
  companyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  logoBox: {
    height: 44,
    minWidth: 84,
    maxWidth: 116,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  companyLogoImg: {
    width: 80,
    height: 30,
  },
  monogramBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramText: {
    fontSize: 15,
    fontWeight: '800',
  },
  openRoleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  openRoleBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065f46',
  },
  scheduledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  scheduledBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  nameSection: {},
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  companyName: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  companySubRole: {
    fontSize: 13.5,
    color: '#64748b',
    marginTop: 2,
  },
  roleChipRow: {
    flexDirection: 'row',
  },
  roleTagPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  roleTagPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  cardMetaBlock: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLabel: {
    fontSize: 13,
    color: '#64748b',
  },
  metaStatusGreen: {
    fontSize: 13,
    fontWeight: '700',
    color: '#047857',
  },
  metaModeDark: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  viewDetailsBtn: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    backgroundColor: '#003b1b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: '#003b1b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
    marginTop: 2,
  },
  viewDetailsBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* Domain Picker Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  domainPickerSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 8,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#e2e8f0',
    alignSelf: 'center',
    marginBottom: 8,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  domainOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
  },
  domainOptionItemActive: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  domainOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  domainOptionTextActive: {
    color: '#065f46',
    fontWeight: '800',
  },

  /* Company Details Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  modalHeaderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  modalLogoBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  modalLogoImg: {
    width: '100%',
    height: '100%',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  closeBtn: {
    padding: 4,
  },
  modalBody: {
    padding: 20,
  },
  detailSection: {
    marginBottom: 20,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  detailSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
  },
  detailRolesList: {
    gap: 8,
  },
  detailRoleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f8fafc',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  detailRoleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  infoCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  infoText: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  modalCloseBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: '#003b1b',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    marginBottom: 12,
  },
  modalCloseBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
});
