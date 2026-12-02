import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Share,
  Modal,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Loader } from '../../components/Loader';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { HallOfFameStudent } from '../../types';
import { CandidateAvatar } from '../../components/CandidateAvatar';

type CategoryFilter = 'all' | 'tech' | 'management';

const CATEGORIES: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All Placed' },
  { id: 'tech', label: 'Tech & AI' },
  { id: 'management', label: 'Sales, HR & Finance' },
];

const DOMAIN_MAP: Record<string, string> = {
  swe: 'Software Engineering',
  ds: 'Data Science & AI',
  core: 'Core Engineering',
  embedded: 'Embedded & IoT',
  finance: 'Finance & Accounts',
  marketing: 'Marketing',
  hr: 'Human Resources',
  sales: 'Sales & Business Dev',
  operations: 'Operations & Logistics',
};

export const HallOfFameScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [placedStudents, setPlacedStudents] = useState<HallOfFameStudent[]>([]);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(25);
  const [showJourneyModal, setShowJourneyModal] = useState(false);
  const mountTime = useRef(Date.now());

  // Fetch real placed students ONLY from backend (cached + SWR)
  const loadData = useCallback(async (force = false) => {
    try {
      const res = await apiCache.get<{
        placed?: HallOfFameStudent[];
        hall_of_fame?: HallOfFameStudent[];
      }>('/api/hall-of-fame', {
        forceRefresh: force,
        ttlMs: 10 * 60 * 1000,
        onBackgroundUpdate: (fresh) => {
          const raw = fresh?.placed || fresh?.hall_of_fame || [];
          const list = raw
            .filter((s) => Boolean(s.is_placed))
            .map((s) => ({ ...s, is_placed: true }));
          setPlacedStudents(list);
        },
      });

      const rawPlaced = res?.placed || res?.hall_of_fame || [];

      // Ensure all placed items are explicitly marked is_placed = true
      const placedList: HallOfFameStudent[] = rawPlaced
        .filter((s) => Boolean(s.is_placed))
        .map((s) => ({
          ...s,
          is_placed: true,
        }));

      setPlacedStudents(placedList);
      if (__DEV__) {
        console.log('[Perf] HallOfFame data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err) {
      console.warn('Hall of fame fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] HallOfFame first render:', Date.now() - mountTime.current, 'ms');
    }
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData(true);
  };

  // Helper for initials monogram
  const getInitials = (name?: string) => {
    if (!name) return 'PG';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const getMonogramColor = (name?: string) => {
    const hash = (name || 'A').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const bgList = ['#dbeafe', '#e0e7ff', '#fef3c7', '#dcfce7', '#fae8ff', '#f1f5f9'];
    const textList = ['#1d4ed8', '#4338ca', '#b45309', '#15803d', '#86198f', '#334155'];
    const idx = hash % bgList.length;
    return { bg: bgList[idx], text: textList[idx] };
  };

  const handleShare = async (student: HallOfFameStudent, rank?: number, pkg?: string) => {
    try {
      const company = student.company_name || student.placed_company_name || 'Plant Green Inertia Partner';
      const offerText = pkg ? ` with offer ${pkg}` : '';
      await Share.share({
        title: `${student.full_name} in PGI Hall of Fame!`,
        message: `Congratulations to ${student.full_name} from ${student.college || 'PGI Campus'}${offerText} through Plant Green Inertia Placement Portal!`,
      });
    } catch (err) {
      console.warn('Share error:', err);
    }
  };

  // Filtered leaderboard (ONLY placed students)
  const filteredLeaderboard = useMemo(() => {
    let list: HallOfFameStudent[] = [...placedStudents];

    if (activeCategory === 'tech') {
      list = list.filter((s) => {
        const d = (s.qualified_domain || '').toLowerCase();
        return (
          d === 'swe' ||
          d === 'ds' ||
          d === 'core' ||
          d === 'embedded' ||
          d === 'cloud' ||
          d === 'cyber' ||
          d === 'mobile' ||
          d.includes('software') ||
          d.includes('engineering')
        );
      });
    } else if (activeCategory === 'management') {
      list = list.filter((s) => {
        const d = (s.qualified_domain || '').toLowerCase();
        return (
          d === 'sales' ||
          d === 'marketing' ||
          d === 'finance' ||
          d === 'hr' ||
          d === 'operations' ||
          d === 'ops'
        );
      });
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((s) => {
        const nameMatch = s.full_name?.toLowerCase().includes(q);
        const colMatch = s.college?.toLowerCase().includes(q);
        const domMatch = s.qualified_domain?.toLowerCase().includes(q);
        const compMatch = s.company_name?.toLowerCase().includes(q);
        return Boolean(nameMatch || colMatch || domMatch || compMatch);
      });
    }

    return list;
  }, [placedStudents, activeCategory, searchQuery]);

  const visibleLeaderboard = useMemo(() => {
    return filteredLeaderboard.slice(0, visibleCount);
  }, [filteredLeaderboard, visibleCount]);

  const primaryPlacedStudent = placedStudents[0];

  return (
    <View style={styles.screen}>
      {/* Top App Bar with PGI Logo, Title, and Trophy */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.brandRow}>
          {navigation?.canGoBack && navigation.canGoBack() ? (
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={{ marginRight: 10, padding: 4 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="arrow-back" size={22} color="#003b1b" />
            </TouchableOpacity>
          ) : null}
          <ExpoImage
            source={require('../../../assets/pgi logo.png')}
            style={styles.headerLogo}
            contentFit="contain"
          />
          <View style={styles.brandTextCol}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={styles.headerTitle}>Hall of Fame</Text>
              <Ionicons
                name="checkmark-circle"
                size={16}
                color="#059669"
                style={{ marginLeft: 5 }}
              />
            </View>
            <Text style={styles.headerSubtitle} numberOfLines={1} adjustsFontSizeToFit>
              Verified Placement Records & Merit Roster
            </Text>
          </View>
        </View>

        <View style={styles.topActionsRow}>
          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => navigation.navigate('Chat')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="notifications-outline" size={19} color="#1e293b" />
          </TouchableOpacity>

          <View style={styles.trophyBtn}>
            <Ionicons name="trophy" size={18} color="#92400e" />
          </View>
        </View>
      </View>

      <FlatList
        data={visibleLeaderboard}
        keyExtractor={(item, index) => item.id || `achiever-${index}`}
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
            colors={['#003b1b']}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlocks}>
            {/* Filter Pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterPillsRow}
            >
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryPill,
                    activeCategory === cat.id && styles.categoryPillActive,
                  ]}
                  onPress={() => setActiveCategory(cat.id)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.categoryPillText,
                      activeCategory === cat.id && styles.categoryPillTextActive,
                    ]}
                  >
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Real Placed Student Spotlight Card (Only for verified placed candidates) */}
            {primaryPlacedStudent ? (
              <View style={styles.spotlightCard}>
                <View style={styles.spotlightHeaderRow}>
                  <View style={styles.spotlightTrophyBadge}>
                    <Ionicons name="trophy" size={15} color="#ffffff" style={{ marginRight: 5 }} />
                    <Text style={styles.spotlightTrophyText}>Campus Placement Achiever</Text>
                  </View>
                  <View style={styles.spotlightStatusBadge}>
                    <Ionicons name="checkmark-circle" size={13} color="#065f46" style={{ marginRight: 4 }} />
                    <Text style={styles.spotlightStatusText}>Verified Offer</Text>
                  </View>
                </View>

                <View style={styles.spotlightBodyRow}>
                  <View style={styles.spotlightAvatarBox}>
                    <CandidateAvatar
                      uri={primaryPlacedStudent.photo_url}
                      name={primaryPlacedStudent.full_name}
                      size={64}
                      borderRadius={20}
                    />
                    <View style={styles.spotlightCheckDot}>
                      <Ionicons name="checkmark" size={11} color="#ffffff" />
                    </View>
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.spotlightName} numberOfLines={1}>
                      {primaryPlacedStudent.full_name}
                    </Text>
                    <Text style={styles.spotlightCollege} numberOfLines={1}>
                      {primaryPlacedStudent.college || "St.Joseph's College of Engineering"}
                    </Text>
                    <Text style={styles.spotlightDegree} numberOfLines={1}>
                      {primaryPlacedStudent.degree || 'Engineering Graduate'}
                    </Text>

                    <View style={styles.spotlightCompanyRow}>
                      <Ionicons name="business-outline" size={13} color="#059669" style={{ marginRight: 4 }} />
                      <Text style={styles.spotlightCompanyText} numberOfLines={1}>
                        {primaryPlacedStudent.company_name || 'Plant Green Inertia Partner'}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Offer CTC / Package Info Bar */}
                <View style={styles.spotlightFooterRow}>
                  <View style={styles.spotlightPkgCol}>
                    <Text style={styles.spotlightPkgLabel}>PLACEMENT OFFER</Text>
                    <Text style={styles.spotlightPkgVal}>
                      {primaryPlacedStudent.package_lpa ||
                        primaryPlacedStudent.salary_expectation ||
                        'Corporate Offer'}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TouchableOpacity
                      style={styles.spotlightJourneyBtn}
                      onPress={() => setShowJourneyModal(true)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.spotlightJourneyBtnText}>Read Journey</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.spotlightShareBtn}
                      onPress={() =>
                        handleShare(
                          primaryPlacedStudent,
                          1,
                          primaryPlacedStudent.package_lpa ||
                            primaryPlacedStudent.salary_expectation ||
                            'Campus'
                        )
                      }
                      activeOpacity={0.8}
                    >
                      <Ionicons name="share-social-outline" size={15} color="#003b1b" style={{ marginRight: 4 }} />
                      <Text style={styles.spotlightShareBtnText}>Celebrate</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ) : null}

            {/* Testimonial Quote */}
            {primaryPlacedStudent ? (
              <View style={styles.quoteCard}>
                <Ionicons
                  name="chatbubble-ellipses"
                  size={20}
                  color="#059669"
                  style={{ marginTop: 2, marginRight: 10 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.quoteText}>
                    “The PGI proctored domain assessment validated my qualifications directly. Corporate hiring partners reviewed my scorecard on the Hall of Fame and reached out directly.”
                  </Text>
                  <Text style={styles.quoteAuthor}>
                    — {primaryPlacedStudent.full_name} ({primaryPlacedStudent.degree || 'Class of 2025'})
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Confirmed Placed Achievers Header */}
            <View style={styles.leaderboardSectionHeader}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.leaderboardTitle}>Confirmed Placed Achievers</Text>
                <Text style={styles.leaderboardSubtitle}>
                  Candidates who accepted official corporate placement offers ({filteredLeaderboard.length})
                </Text>
              </View>
              <View style={[styles.liveFeedBadge, { flexShrink: 0 }]}>
                <View style={styles.liveFeedDot} />
                <Text style={styles.liveFeedBadgeText}>Verified Placed</Text>
              </View>
            </View>

            {/* Interactive Search Bar */}
            <View style={styles.searchBar}>
              <Ionicons name="search" size={17} color="#94a3b8" style={{ marginRight: 8 }} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search placed candidate, domain or college..."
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
          </View>
        }
        renderItem={({ item, index }) => {
          const rank = index + 1;
          const initials = getInitials(item.full_name);
          const colorPair = getMonogramColor(item.full_name);

          // Domain display
          const rawDomain = (item.qualified_domain || '').toLowerCase();
          const domainLabel = DOMAIN_MAP[rawDomain] || item.qualified_domain || 'General Track';

          // Real Score Display
          const hasScore = item.round1_correct !== null && item.round1_correct !== undefined && item.round1_total;
          const scoreText = hasScore
            ? `${Math.round(((item.round1_correct || 0) / (item.round1_total || 1)) * 100)}% (${item.round1_correct}/${item.round1_total})`
            : 'Assessment Cleared ✓';

          return (
            <View style={styles.achieverCard}>
              {/* Top Row: Rank + Avatar + Name/College + Status */}
              <View style={styles.cardTopRow}>
                <View style={styles.cardLeftCol}>
                  <View style={styles.rankNumBadge}>
                    <Text style={styles.rankNumText}>#{rank}</Text>
                  </View>

                  <View style={styles.achieverAvatarWrapper}>
                    <CandidateAvatar
                      uri={item.photo_url}
                      name={item.full_name}
                      colorPair={colorPair}
                      size={42}
                      borderRadius={14}
                    />
                  </View>

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.achieverName} numberOfLines={1}>
                      {item.full_name}
                    </Text>
                    <Text style={styles.achieverCollege} numberOfLines={1}>
                      {item.college || 'Registered College'}
                    </Text>
                    <Text style={styles.achieverDegree} numberOfLines={1}>
                      Placed at {item.company_name || item.placed_company_name || 'Plant Green Inertia Partner'}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardRightCol}>
                  <View style={styles.placedBadge}>
                    <Ionicons name="trophy" size={11} color="#ffffff" style={{ marginRight: 3 }} />
                    <Text style={styles.placedBadgeText}>Placed</Text>
                  </View>
                </View>
              </View>

              {/* Bottom Row: Score + Domain Track + Cheer & Share */}
              <View style={styles.cardBottomRow}>
                <View style={styles.cardBadgesGroup}>
                  <View style={styles.scorePill}>
                    <Ionicons name="ribbon-outline" size={12} color="#059669" style={{ marginRight: 3 }} />
                    <Text style={styles.scorePillText} numberOfLines={1}>
                      {item.is_placed ? 'Offer Accepted ✓' : scoreText}
                    </Text>
                  </View>

                  <View style={styles.trackPill}>
                    <Text style={styles.trackPillText} numberOfLines={1}>
                      {item.is_placed && item.company_name
                        ? item.company_name
                        : domainLabel}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardActionsGroup}>
                  <TouchableOpacity
                    style={styles.shareBtn}
                    onPress={() => handleShare(item, rank)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="share-social-outline" size={15} color="#475569" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
        ListFooterComponent={
          filteredLeaderboard.length > visibleCount ? (
            <TouchableOpacity
              style={styles.loadMoreBtn}
              onPress={() => setVisibleCount((prev) => prev + 25)}
              activeOpacity={0.8}
            >
              <Text style={styles.loadMoreText}>Load Next 25 Candidates</Text>
              <Ionicons name="chevron-down" size={16} color="#0f172a" style={{ marginLeft: 4 }} />
            </TouchableOpacity>
          ) : undefined
        }
        ListEmptyComponent={
          loading && placedStudents.length === 0 ? (
            <View style={{ paddingVertical: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#003b1b" />
              <Text style={{ marginTop: 12, fontSize: 13, color: '#64748b', fontWeight: '500' }}>
                Loading verified placement records...
              </Text>
            </View>
          ) : (
            <EmptyState
              icon="trophy-outline"
              title="No placements yet — check back soon!"
              description={
                searchQuery
                  ? 'No placed candidates matched your search criteria.'
                  : 'Candidates will appear in the Hall of Fame as soon as they receive and confirm official corporate placement offers.'
              }
            />
          )
        }
      />

      {/* Read Journey Modal */}
      {primaryPlacedStudent ? (
        <Modal
          visible={showJourneyModal}
          animationType="slide"
          transparent
          onRequestClose={() => setShowJourneyModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View
              style={[
                styles.modalSheet,
                { paddingBottom: Math.max(insets.bottom + 16, 24) },
              ]}
            >
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>Candidate Placement Roadmap</Text>
                  <Text style={styles.headerSubtitle}>
                    {primaryPlacedStudent.full_name} • {primaryPlacedStudent.college}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowJourneyModal(false)}
                  style={styles.closeBtn}
                >
                  <Ionicons name="close" size={22} color="#1e293b" />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
                <View style={styles.journeyStep}>
                  <Text style={styles.stepTitle}>1. Proctored Assessment Clearance</Text>
                  <Text style={styles.stepText}>
                    Completed the proctored PGI domain evaluation with identity verification and anti-cheat compliance on desktop.
                  </Text>
                </View>

                <View style={styles.journeyStep}>
                  <Text style={styles.stepTitle}>2. Hall of Fame Roster Feature</Text>
                  <Text style={styles.stepText}>
                    Achieving qualified status published verified academic credentials and test scores directly onto the Hall of Fame merit roster.
                  </Text>
                </View>

                <View style={styles.journeyStep}>
                  <Text style={styles.stepTitle}>3. Direct Corporate Partner Selection</Text>
                  <Text style={styles.stepText}>
                    Corporate recruiting partners reviewed the verified candidate portfolio on the portal and confirmed placement without manual third-party applications.
                  </Text>
                </View>

                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setShowJourneyModal(false)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.modalCloseBtnText}>Close</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#faf8ff',
  },

  /* Fixed Top Bar */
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
    color: '#003b1b',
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
    gap: 8,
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
  },
  trophyBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#fef3c7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* List & Header */
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
  },
  headerBlocks: {
    gap: 14,
    marginBottom: 6,
  },

  /* Filter Pills */
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  categoryPillActive: {
    backgroundColor: '#003b1b',
    borderColor: '#003b1b',
  },
  categoryPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  categoryPillTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  /* Real Placed Spotlight Card */
  spotlightCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#fef08a',
    backgroundColor: '#fffbeb',
    shadowColor: '#d97706',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
    gap: 12,
  },
  spotlightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spotlightTrophyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#b45309',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  spotlightTrophyText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: 0.2,
  },
  spotlightStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  spotlightStatusText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#15803d',
  },
  spotlightBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  spotlightAvatarBox: {
    position: 'relative',
  },
  spotlightAvatarImg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: '#f59e0b',
  },
  spotlightAvatarPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#fde68a',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#f59e0b',
  },
  spotlightAvatarLetter: {
    fontSize: 22,
    fontWeight: '900',
    color: '#92400e',
  },
  spotlightCheckDot: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#16a34a',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  spotlightName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  spotlightCollege: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1,
  },
  spotlightDegree: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 1,
  },
  spotlightCompanyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  spotlightCompanyText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#059669',
  },
  spotlightFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#fef3c7',
    paddingTop: 10,
  },
  spotlightPkgCol: {
    gap: 1,
  },
  spotlightPkgLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400e',
    letterSpacing: 0.5,
  },
  spotlightPkgVal: {
    fontSize: 16,
    fontWeight: '900',
    color: '#b45309',
  },
  spotlightJourneyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fde68a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotlightJourneyBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400e',
  },
  spotlightShareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  spotlightShareBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#003b1b',
  },

  /* Testimonial Quote Card */
  quoteCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  quoteText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
    fontStyle: 'italic',
  },
  quoteAuthor: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
    marginTop: 6,
  },

  /* Leaderboard Header */
  leaderboardSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  leaderboardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  leaderboardSubtitle: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 2,
  },
  liveFeedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  liveFeedDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
    marginRight: 5,
  },
  liveFeedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065f46',
  },

  /* Search Bar */
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#0f172a',
  },

  /* Achiever Card */
  achieverCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLeftCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  rankNumBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
  },
  achieverAvatarWrapper: {
    position: 'relative',
  },
  achieverAvatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  achieverAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achieverAvatarLetter: {
    fontSize: 15,
    fontWeight: '800',
  },
  achieverName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  achieverCollege: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  achieverDegree: {
    fontSize: 11.5,
    color: '#94a3b8',
    marginTop: 1,
  },
  cardRightCol: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  placedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#b45309',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  placedBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  eligibleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  eligibleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#065f46',
  },

  /* Card Bottom Row */
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 8,
  },
  cardBadgesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  scorePillText: {
    fontSize: 11.5,
    color: '#059669',
    fontWeight: '700',
  },
  trackPill: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    maxWidth: 130,
  },
  trackPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
  },
  cardActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cheerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff1f2',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  cheerCount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#e11d48',
  },
  shareBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },

  /* Load More */
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
    marginTop: 8,
  },
  loadMoreText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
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
  journeyStep: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  stepText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  modalCloseBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#003b1b',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  modalCloseBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
});
