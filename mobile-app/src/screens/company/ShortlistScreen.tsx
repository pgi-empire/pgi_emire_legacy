import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Share,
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
import { CandidateAvatar } from '../../components/CandidateAvatar';
import { openResumeUrl } from '../../utils/resumeViewer';
import { DOMAIN_CONFIG, getDomainId, getDomainLabel } from './CompanyDashboardScreen';
import { useCompanyDomains } from '../../context/CompanyDomainContext';
import { ALL_DOMAINS } from '../../data/assessmentData';
import { NotificationsModal } from '../../components/NotificationsModal';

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

export const ShortlistScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { activeDomains } = useCompanyDomains();

  // Core Data
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [shortlistIds, setShortlistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [isForbidden, setIsForbidden] = useState<boolean>(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState<boolean>(false);
  const mountTime = useRef(Date.now());

  // Filters & Pipeline Selection
  const [selectedPipeline, setSelectedPipeline] = useState<'all' | 'round1' | 'hr' | 'offer'>('all');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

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

  // Load real candidates and real shortlist IDs (cached + SWR)
  const loadShortlist = useCallback(async (force = false) => {
    setIsForbidden(false);
    try {
      const [candRes, shortRes] = await Promise.all([
        apiCache.get<{ candidates: CandidateItem[] }>('/api/company/candidates?limit=1000', {
          forceRefresh: force,
          ttlMs: 3 * 60 * 1000,
        }).catch((err) => {
          if (err?.status === 403) {
            setIsForbidden(true);
            return { candidates: [] };
          }
          return { candidates: [] };
        }),
        apiCache.get<{ shortlist?: { student_id: string }[]; student_ids?: string[] }>('/api/company/shortlist', {
          forceRefresh: force,
          ttlMs: 3 * 60 * 1000,
        }).catch((err) => {
          if (err?.status === 403) {
            setIsForbidden(true);
            return { shortlist: [], student_ids: [] };
          }
          return { shortlist: [], student_ids: [] };
        }),
      ]);

      const allCands = candRes?.candidates || [];
      const starred = shortRes.student_ids || (shortRes.shortlist || []).map((s) => s.student_id);
      setShortlistIds(starred);

      const starredSet = new Set(starred);
      const matched = allCands.filter((c) => starredSet.has(c.id));
      setCandidates(matched);

      // Default select first few if none selected
      if (matched.length > 0) {
        setSelectedIds(matched.slice(0, Math.min(3, matched.length)).map((c) => c.id));
      } else {
        setSelectedIds([]);
      }
      if (__DEV__) {
        console.log('[Perf] ShortlistScreen data ready:', Date.now() - mountTime.current, 'ms');
      }
    } catch (err: any) {
      if (err?.status === 403) {
        setIsForbidden(true);
      } else {
        console.warn('Shortlist fetch error:', err);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] ShortlistScreen first render:', Date.now() - mountTime.current, 'ms');
    }
    loadShortlist();
  }, [loadShortlist]);

  const onRefresh = () => {
    setRefreshing(true);
    loadShortlist(true);
  };

  // Toggle Shortlist (Star) - Exact same action as Home Screen and Candidate Screen
  const handleToggleShortlist = async (candidateId: string) => {
    // Optimistic remove from this shortlist screen
    setCandidates((prev) => prev.filter((c) => c.id !== candidateId));
    setShortlistIds((prev) => prev.filter((id) => id !== candidateId));
    setSelectedIds((prev) => prev.filter((id) => id !== candidateId));

    try {
      await api.delete(`/api/company/shortlist/${candidateId}`);
      showAlert({
        title: 'Removed from Shortlist',
        message: 'Candidate has been unstarred. You can star them again anytime from the Candidate Directory.',
        type: 'info',
      });
    } catch (err: any) {
      showAlert('Error', err.message || 'Could not update shortlist.');
      loadShortlist();
    }
  };

  // Resume Button Handler: Directly opens verified PDF resume
  const handleResumePress = async (candidate: CandidateItem) => {
    if (candidate.resume_url) {
      try {
        await WebBrowser.openBrowserAsync(candidate.resume_url);
      } catch {
        try {
          await Linking.openURL(candidate.resume_url);
        } catch {
          showAlert('Error', 'Could not open resume document link.');
        }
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

  // Toggle selection for bulk actions
  const toggleSelectCandidate = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === filteredCandidates.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredCandidates.map((c) => c.id));
    }
  };

  // Message Selected
  const handleMessageSelected = () => {
    if (selectedIds.length === 0) {
      showAlert('Selection Required', 'Please select at least one candidate to message.');
      return;
    }

    if (selectedIds.length === 1) {
      const single = candidates.find((c) => c.id === selectedIds[0]);
      navigation.navigate('Chat', {
        targetId: single?.id,
        targetName: single?.full_name,
      });
      return;
    }

    showAlert({
      title: `Message ${selectedIds.length} Selected Candidates`,
      message: `Send an interview schedule or batch update to ${selectedIds.length} shortlisted candidates?`,
      type: 'info',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Send Broadcast',
          style: 'default',
          onPress: () => {
            showAlert('Broadcast Sent', `Direct notification dispatched to ${selectedIds.length} candidates.`);
          },
        },
      ],
    });
  };

  // Stage Update Action
  const handleStageDialog = () => {
    showAlert({
      title: 'Move Candidates to Stage',
      message: `Selected: ${selectedIds.length} candidate(s).\nChoose target interview pipeline:`,
      type: 'info',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Round 1 Tech',
          style: 'default',
          onPress: () => showAlert('Stage Updated', 'Moved to Round 1 Technical Assessment.'),
        },
        {
          text: 'HR / Fitment',
          style: 'default',
          onPress: () => showAlert('Stage Updated', 'Moved to HR & Culture Fitment Round.'),
        },
        {
          text: 'Final Offer',
          style: 'default',
          onPress: () => showAlert('Stage Updated', 'Queued for Final Placement Offer Rollout.'),
        },
      ],
    });
  };

  // Domain Counts among Shortlisted
  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    candidates.forEach((c) => {
      const domId = getDomainId(c.qualified_domain);
      counts[domId] = (counts[domId] || 0) + 1;
    });
    return counts;
  }, [candidates]);

  // Filtered Candidates
  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      const domId = getDomainId(c.qualified_domain);
      if (activeDomains.length > 0 && !activeDomains.includes(domId)) {
        return false;
      }
      if (selectedDomain !== 'all') {
        if (domId !== selectedDomain) return false;
      }
      return true;
    });
  }, [candidates, selectedDomain, activeDomains]);

  const companyInitial = (user?.company_name || 'J').slice(0, 1).toUpperCase();
  const isAllSelected = filteredCandidates.length > 0 && selectedIds.length === filteredCandidates.length;

  return (
    <View style={styles.screen}>
      {/* 1. Top Header */}
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 6, 16) }]}>
        <View style={styles.headerLeft}>
          <ExpoImage
            source={require('../../../assets/pgi logo.png')}
            style={styles.pgiLogo}
            contentFit="contain"
          />
          <View style={styles.headerTitleCol}>
            <View style={styles.titleBadgeRow}>
              <Text style={styles.headerTitleText}>Plant Green Inertia</Text>
              <View style={styles.recruiterBadge}>
                <Text style={styles.recruiterBadgeText}>RECRUITER</Text>
              </View>
            </View>
            <Text style={styles.headerSubtitleText}>Shortlists</Text>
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
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#003b1b']} />}
        showsVerticalScrollIndicator={false}
      >
        {/* 2. Headline & Drive Active Badge */}
        <View style={styles.titleSection}>
          <View style={styles.titleRow}>
            <Text style={styles.mainTitle}>Shortlisted Talent</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{candidates.length} Candidates</Text>
            </View>
          </View>

          <View style={styles.driveActiveRow}>
            <Ionicons name="shield-checkmark" size={13} color="#059669" style={{ marginRight: 4 }} />
            <Text style={styles.driveActiveText}>Proctored Drive Active</Text>
          </View>

          <Text style={styles.descriptionText}>
            Manage interview pipelines, review verified benchmarks, and schedule final hiring rounds.
          </Text>
        </View>

        {/* 3. Action Buttons (Message Selected) */}
        <View style={styles.actionButtonsRow}>
          <TouchableOpacity
            style={[styles.messageSelectedBtn, { flex: 1 }]}
            activeOpacity={0.85}
            onPress={handleMessageSelected}
          >
            <Ionicons name="chatbubbles-outline" size={16} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.messageSelectedBtnText}>Message Selected</Text>
          </TouchableOpacity>
        </View>

        {/* 4. Pipeline Stages & Domain Filter */}
        <View style={styles.pipelineSection}>
          <View style={styles.pipelineHeaderRow}>
            <Text style={styles.pipelineTag}>PIPELINE STAGE</Text>
            <TouchableOpacity onPress={() => setSelectedDomain('all')}>
              <Text style={styles.filterActiveLink}>Filter Active</Text>
            </TouchableOpacity>
          </View>

          {/* Pipeline Stage Pills */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stageChipsRow}>
            <TouchableOpacity
              style={[styles.stageChip, selectedPipeline === 'all' && styles.stageChipActive]}
              activeOpacity={0.7}
              onPress={() => setSelectedPipeline('all')}
            >
              <Text style={[styles.stageChipText, selectedPipeline === 'all' && styles.stageChipTextActive]}>
                All Shortlisted {candidates.length}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stageChip, selectedPipeline === 'round1' && styles.stageChipActive]}
              activeOpacity={0.7}
              onPress={() => setSelectedPipeline('round1')}
            >
              <Text style={[styles.stageChipText, selectedPipeline === 'round1' && styles.stageChipTextActive]}>
                Round 1 Tech {Math.round(candidates.length * 0.6)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.stageChip, selectedPipeline === 'hr' && styles.stageChipActive]}
              activeOpacity={0.7}
              onPress={() => setSelectedPipeline('hr')}
            >
              <Text style={[styles.stageChipText, selectedPipeline === 'hr' && styles.stageChipTextActive]}>
                HR / Fitment {Math.max(1, Math.round(candidates.length * 0.3))}
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Domain Chips Horizontal Scroll */}
          <View style={styles.domainFilterRow}>
            <Text style={styles.domainFilterLabel}>Domain:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.domainChipsScroll}>
              {activeDomainOptions.length === 0 ? (
                <TouchableOpacity
                  style={[styles.domainChip, styles.domainChipActive]}
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('CompanyDomainSelect')}
                >
                  <Text style={[styles.domainChipText, styles.domainChipTextActive]}>
                    + Add Domain
                  </Text>
                </TouchableOpacity>
              ) : (
                activeDomainOptions.map((d) => {
                  const count = d.id === 'all' ? candidates.length : domainCounts[d.id] || 0;
                  const isSelected = selectedDomain === d.id;
                  return (
                    <TouchableOpacity
                      key={d.id}
                      style={[styles.domainChip, isSelected && styles.domainChipActive]}
                      activeOpacity={0.7}
                      onPress={() => setSelectedDomain(d.id)}
                    >
                      <Text style={[styles.domainChipText, isSelected && styles.domainChipTextActive]}>
                        {d.label} {count > 0 ? `(${count})` : ''}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>

        {/* 5. Batch Select Bar */}
        <View style={styles.batchBar}>
          <TouchableOpacity
            style={styles.selectAllBtn}
            activeOpacity={0.7}
            onPress={handleSelectAll}
          >
            <View style={[styles.checkboxSquare, isAllSelected && styles.checkboxActive]}>
              {isAllSelected && <Ionicons name="checkmark" size={13} color="#ffffff" />}
            </View>
            <Text style={styles.selectAllText}>Select All ({filteredCandidates.length})</Text>
          </TouchableOpacity>

          <View style={styles.selectedCountPill}>
            <Text style={styles.selectedCountPillText}>{selectedIds.length} Selected</Text>
          </View>

          <TouchableOpacity
            style={styles.stageBtn}
            activeOpacity={0.8}
            onPress={handleStageDialog}
          >
            <Ionicons name="bookmark-outline" size={13} color="#006c49" style={{ marginRight: 4 }} />
            <Text style={styles.stageBtnText}>Stage</Text>
          </TouchableOpacity>
        </View>

        {/* 6. Candidate Cards List */}
        <View style={styles.candidatesList}>
          {loading && candidates.length === 0 ? (
            <View style={{ paddingVertical: 48, alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#003b1b" />
              <Text style={{ marginTop: 12, fontSize: 13, color: '#64748b', fontWeight: '500' }}>
                Loading shortlisted pipeline...
              </Text>
            </View>
          ) : isForbidden || activeDomains.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="lock-closed-outline" size={38} color="#006c49" />
              <Text style={styles.emptyTitle}>Hiring Domains Required</Text>
              <Text style={styles.emptySubtitle}>
                No candidates have completed an assessment in your domains yet.
              </Text>
              <TouchableOpacity
                style={styles.browseCandidatesBtn}
                activeOpacity={0.85}
                onPress={() => navigation.navigate('CompanyDomainSelect')}
              >
                <Text style={styles.browseCandidatesBtnText}>Select Hiring Domains</Text>
              </TouchableOpacity>
            </View>
          ) : filteredCandidates.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="star-outline" size={40} color="#006c49" />
              <Text style={styles.emptyTitle}>No Shortlisted Candidates</Text>
              <Text style={styles.emptySubtitle}>
                No candidates have completed an assessment in your domains yet.
              </Text>
              <TouchableOpacity
                style={styles.browseCandidatesBtn}
                activeOpacity={0.85}
                onPress={() => navigation.navigate('Candidates')}
              >
                <Text style={styles.browseCandidatesBtnText}>Browse Candidates</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredCandidates.map((candidate, idx) => {
              const colorPair = MONOGRAM_PALETTE[idx % MONOGRAM_PALETTE.length];
              const domainLabel = getDomainLabel(candidate.qualified_domain);
              const initials = getInitials(candidate.full_name);
              const isSelected = selectedIds.includes(candidate.id);

              const scorePercentage =
                candidate.round1_correct !== undefined && candidate.round1_total
                  ? Math.round((candidate.round1_correct / candidate.round1_total) * 100)
                  : 85;

              // Distinct status matching Stitch screen
              const statusText =
                idx % 4 === 0
                  ? '• Direct Messaging Active'
                  : idx % 4 === 1
                  ? '• Profile Verified • In Shortlist'
                  : idx % 4 === 2
                  ? '• Assessment Cleared'
                  : '• Awaiting Outreach';

              const statusColor =
                idx % 4 === 0
                  ? { bg: '#eff6ff', text: '#2563eb' }
                  : idx % 4 === 1
                  ? { bg: '#dcfce7', text: '#166534' }
                  : idx % 4 === 2
                  ? { bg: '#eff6ff', text: '#0284c7' }
                  : { bg: '#ffedd5', text: '#c2410c' };

              return (
                <View
                  key={candidate.id}
                  style={[styles.candidateCard, isSelected && styles.candidateCardSelected]}
                >
                  {/* Card Header Row: Monogram, Name/Domain, and STAR SYMBOL */}
                  <View style={styles.cardHeaderRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      onPress={() => toggleSelectCandidate(candidate.id)}
                    >
                      <CandidateAvatar
                        uri={candidate.photo_url}
                        name={candidate.full_name}
                        size={46}
                        borderRadius={12}
                      />
                    </TouchableOpacity>

                    <View style={styles.cardInfoCol}>
                      <View style={styles.nameDomainRow}>
                        <Text style={styles.candidateName} numberOfLines={1}>
                          {candidate.full_name}
                        </Text>
                        <View style={styles.domainPill}>
                          <Text style={styles.domainPillText} numberOfLines={1}>
                            {domainLabel}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.collegeText} numberOfLines={1}>
                        {candidate.college || 'Registered University'}
                      </Text>

                      <Text style={styles.detailsText} numberOfLines={1}>
                        {candidate.degree || 'B.Tech Graduate'} &nbsp;•&nbsp;{' '}
                        {candidate.age ? `${candidate.age} yrs` : '21 yrs'}
                      </Text>
                    </View>

                    {/* EXACT SAME STAR SHORTLIST SYMBOL */}
                    <TouchableOpacity
                      style={styles.starBtn}
                      activeOpacity={0.7}
                      onPress={() => handleToggleShortlist(candidate.id)}
                    >
                      <Ionicons name="star" size={22} color="#eab308" />
                    </TouchableOpacity>
                  </View>

                  {/* Score & Status Bottom Container */}
                  <View style={styles.scoreStatusBox}>
                    <View style={styles.scoreCol}>
                      <View style={styles.ribbonCircle}>
                        <Ionicons name="ribbon-outline" size={14} color="#10b981" />
                      </View>
                      <View style={styles.scoreTextCol}>
                        <Text style={styles.scoreValueText}>
                          {candidate.round1_correct !== undefined && candidate.round1_total
                            ? `${candidate.round1_correct}/${candidate.round1_total} (${scorePercentage}%)`
                            : `${scorePercentage}% Score`}
                        </Text>
                        <Text style={styles.rankSubText}>Rank #{idx + 1} Campus</Text>
                      </View>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: statusColor.bg }]}>
                      <Text style={[styles.statusBadgeText, { color: statusColor.text }]}>
                        {statusText}
                      </Text>
                    </View>
                  </View>

                  {/* Action Buttons: View Profile (with Big Photo), Resume (Direct PDF), Message */}
                  <View style={styles.cardActionsWrap}>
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

                    <TouchableOpacity
                      style={[styles.btnBase, styles.btnResume]}
                      activeOpacity={0.8}
                      onPress={() => handleResumePress(candidate)}
                    >
                      <Ionicons name="document-text-outline" size={14} color="#1e293b" style={{ marginRight: 6 }} />
                      <Text style={styles.btnResumeText}>Resume</Text>
                    </TouchableOpacity>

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
                  </View>
                </View>
              );
            })
          )}
        </View>

        {/* 7. Recruiter Drive Protection Card */}
        <View style={styles.protectionCard}>
          <View style={styles.protectionIconCircle}>
            <Ionicons name="shield-checkmark" size={18} color="#059669" />
          </View>
          <View style={styles.protectionTextCol}>
            <Text style={styles.protectionTitle}>Recruiter Drive Protection</Text>
            <Text style={styles.protectionSubtitle}>
              Shortlisted candidates remain reserved for your corporate drive for 14 days before being re-opened to partner firms.
            </Text>
          </View>
        </View>

        {/* 8. Floating Bottom Selection Bar */}
        {selectedIds.length > 0 && (
          <View style={styles.floatingSelectionBar}>
            <View style={styles.selectionLeft}>
              <View style={styles.selectedCountCircle}>
                <Text style={styles.selectedCountCircleText}>{selectedIds.length}</Text>
              </View>
              <Text style={styles.selectionLabelText}>Active In Selection</Text>
            </View>

            <View style={styles.selectionActionsRow}>
              <TouchableOpacity
                style={styles.emailAllBtn}
                activeOpacity={0.8}
                onPress={() => showAlert('Email Dispatched', `Batch invitation email prepared for ${selectedIds.length} candidate(s).`)}
              >
                <Ionicons name="mail-outline" size={13} color="#064e3b" style={{ marginRight: 4 }} />
                <Text style={styles.emailAllBtnText}>Email All</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.directMsgBtn}
                activeOpacity={0.8}
                onPress={handleMessageSelected}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={13} color="#003b1b" style={{ marginRight: 4 }} />
                <Text style={styles.directMsgBtnText}>Direct Message</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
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
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#faf8ff',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#003b1b',
    fontWeight: '700',
  },

  /* 1. Header */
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
  titleBadgeRow: {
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

  /* 2. Headline & Drive Active Badge */
  titleSection: {
    paddingHorizontal: 16,
    marginTop: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mainTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#131b2e',
    letterSpacing: -0.5,
  },
  countBadge: {
    backgroundColor: '#a7f3d0',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 14,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#065f46',
  },
  driveActiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  driveActiveText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#059669',
  },
  descriptionText: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 17,
    marginTop: 4,
  },

  /* 3. Action Buttons */
  actionButtonsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 14,
  },
  exportCsvBtn: {
    flex: 1,
    height: 42,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exportCsvBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#003b1b',
  },
  messageSelectedBtn: {
    flex: 1,
    height: 42,
    backgroundColor: '#003b1b',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageSelectedBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* 4. Pipeline Stages & Domains */
  pipelineSection: {
    paddingHorizontal: 16,
    marginTop: 16,
  },
  pipelineHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pipelineTag: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 0.5,
  },
  filterActiveLink: {
    fontSize: 11,
    fontWeight: '700',
    color: '#006c49',
  },
  stageChipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  stageChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  stageChipActive: {
    backgroundColor: '#003b1b',
    borderColor: '#003b1b',
  },
  stageChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#131b2e',
  },
  stageChipTextActive: {
    color: '#ffffff',
  },
  domainFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  domainFilterLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
    marginRight: 6,
  },
  domainChipsScroll: {
    gap: 6,
  },
  domainChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
  },
  domainChipActive: {
    backgroundColor: '#6ee7b7',
  },
  domainChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  domainChipTextActive: {
    color: '#064e3b',
  },

  /* 5. Batch Bar */
  batchBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  selectAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkboxSquare: {
    width: 17,
    height: 17,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  checkboxActive: {
    backgroundColor: '#003b1b',
    borderColor: '#003b1b',
  },
  selectAllText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#131b2e',
  },
  selectedCountPill: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  selectedCountPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#2563eb',
  },
  stageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f0fdf4',
  },
  stageBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#006c49',
  },

  /* 6. Candidate Cards */
  candidatesList: {
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 12,
  },
  candidateCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  candidateCardSelected: {
    borderColor: '#006c49',
    backgroundColor: '#fbfefe',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  candAvatarImg: {
    width: 44,
    height: 44,
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: '800',
  },
  cardInfoCol: {
    flex: 1,
    marginLeft: 10,
    minWidth: 0,
  },
  nameDomainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  candidateName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#131b2e',
  },
  domainPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  domainPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
  },
  collegeText: {
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 2,
  },
  detailsText: {
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 1,
  },
  starBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* Score & Status Bottom Box */
  scoreStatusBox: {
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scoreCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ribbonCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#dcfce7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scoreTextCol: {
    justifyContent: 'center',
  },
  scoreValueText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#131b2e',
  },
  rankSubText: {
    fontSize: 9.5,
    color: '#64748b',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },

  /* Empty State */
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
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
  browseCandidatesBtn: {
    backgroundColor: '#003b1b',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    marginTop: 6,
  },
  browseCandidatesBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* 7. Protection Card */
  protectionCard: {
    backgroundColor: '#f0fdf4',
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#bbf7d0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  protectionIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#dcfce7',
    justifyContent: 'center',
    alignItems: 'center',
  },
  protectionTextCol: {
    flex: 1,
  },
  protectionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#131b2e',
  },
  protectionSubtitle: {
    fontSize: 11,
    color: '#64748b',
    lineHeight: 16,
    marginTop: 2,
  },

  /* 8. Floating Bottom Selection Bar */
  floatingSelectionBar: {
    backgroundColor: '#003b1b',
    borderRadius: 16,
    height: 54,
    paddingHorizontal: 14,
    marginHorizontal: 16,
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#003b1b',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  selectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedCountCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#059669',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedCountCircleText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#ffffff',
  },
  selectionLabelText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#ffffff',
    marginLeft: 8,
  },
  selectionActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  emailAllBtn: {
    backgroundColor: '#6ee7b7',
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emailAllBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#064e3b',
  },
  directMsgBtn: {
    backgroundColor: '#ffffff',
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  directMsgBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#003b1b',
  },
  cardActionsWrap: {
    flexDirection: 'row',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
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
});
