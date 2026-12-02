import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useCompanyDomains } from '../../context/CompanyDomainContext';
import { showAlert } from '../../context/AlertContext';
import { TECH_DOMAINS, NONTECH_DOMAINS } from '../../data/assessmentData';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { companyDomainService } from '../../services/companyDomainService';
import { api } from '../../services/api';
import { configService } from '../../services/configService';
import { AssessmentDomain } from '../../types';
import { usePayment } from '../../hooks/usePayment';

export const CompanyDomainSelectScreen: React.FC<{ navigation: any; route: any }> = ({
  navigation,
  route,
}) => {
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { isProcessing: isPaymentProcessing, startPayment } = usePayment();

  const configDomains = configService.getDomains();
  const knownIds = new Set([...TECH_DOMAINS, ...NONTECH_DOMAINS].map((d) => d.id));
  const extraTech: AssessmentDomain[] = configDomains
    .filter((d) => !knownIds.has(d.key) && d.track === 'technical')
    .map((d) => ({
      id: d.key,
      name: d.name,
      type: 'code',
      icon: d.icon || d.name.slice(0, 2).toUpperCase(),
      desc: d.desc || `${d.name} technical assessment track.`,
      areas: d.areas || [],
    }));
  const extraNonTech: AssessmentDomain[] = configDomains
    .filter((d) => !knownIds.has(d.key) && d.track !== 'technical')
    .map((d) => ({
      id: d.key,
      name: d.name,
      type: 'scenario',
      icon: d.icon || d.name.slice(0, 2).toUpperCase(),
      desc: d.desc || `${d.name} assessment track.`,
      areas: d.areas || [],
    }));

  const techDomains = [...TECH_DOMAINS, ...extraTech];
  const nonTechDomains = [...NONTECH_DOMAINS, ...extraNonTech];
  const {
    activeDomains,
    maxDomains,
    price,
    refreshDomains,
    isDomainActive,
    canAddMore,
    remainingSlots,
    isNextDomainFree,
    freeSlotsRemaining,
    isLoading: domainsLoading,
  } = useCompanyDomains();

  // Payment State
  const [processingDomainId, setProcessingDomainId] = useState<string | null>(null);

  // Request New Domain Form State
  const [requestDomainName, setRequestDomainName] = useState('');
  const [requestDescription, setRequestDescription] = useState('');
  const [requestRoles, setRequestRoles] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [showRequestForm, setShowRequestForm] = useState(false);

  const isAddMode = route?.params?.mode === 'add' || activeDomains.length > 0;

  // Handle Domain Subscription (Paid via Razorpay, Max 2)
  const handleActivateDomain = async (domain: AssessmentDomain) => {
    if (isDomainActive(domain.id)) {
      showAlert({
        title: 'Domain Already Active',
        message: `${domain.name} is already active for your company account.`,
        type: 'info',
      });
      return;
    }

    if (activeDomains.length >= maxDomains) {
      showAlert({
        title: 'All Tracks Active',
        message: 'All available hiring domains are already active for your company account.',
        type: 'info',
      });
      return;
    }

    if (isNextDomainFree) {
      showAlert({
        title: `Activate ${domain.name} (Free)?`,
        message: `You have ${freeSlotsRemaining} free domain slot${freeSlotsRemaining === 1 ? '' : 's'} remaining. Activate ${domain.name} now at no cost?`,
        type: 'confirm',
        buttons: [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Activate Free',
            onPress: async () => {
              setProcessingDomainId(domain.id);
              try {
                try {
                  await api.post('/api/company/domains/activate-free', { domain: domain.id });
                } catch (postErr: any) {
                  if (postErr?.status === 404 || postErr?.status === 405) {
                    const updated = Array.from(new Set([...activeDomains, domain.id]));
                    await AsyncStorage.setItem('@company_active_domains', JSON.stringify(updated));
                  } else {
                    throw postErr;
                  }
                }
                await refreshDomains();
                showAlert({
                  title: 'Domain Activated',
                  message: `${domain.name} is now active for your company account.`,
                  type: 'success',
                });
              } catch (err: any) {
                showAlert('Activation Error', err.message || 'Could not activate free domain.');
              } finally {
                setProcessingDomainId(null);
              }
            },
          },
        ],
      });
      return;
    }

    showAlert({
      title: `Subscribe to ${domain.name}?`,
      message: `Activating ${domain.name} requires a subscription fee of ₹${price}.\n\nDo you want to proceed to payment?`,
      type: 'confirm',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Pay ₹${price}`,
          onPress: () => {
            setTimeout(() => {
              startPaidActivation(domain);
            }, 220);
          },
        },
      ],
    });
  };

  const startPaidActivation = async (domain: AssessmentDomain) => {
    setProcessingDomainId(domain.id);
    try {
      await startPayment(
        'company_domain',
        {
          domain: domain.id,
          domainName: domain.name,
          amount: price,
        },
        {
          onSuccess: async () => {
            await refreshDomains();
            showAlert({
              title: 'Domain Subscribed',
              message: `${domain.name} is now active for your company account.`,
              type: 'success',
              buttons: [
                {
                  text: 'Go to Candidates',
                  onPress: () => {
                    navigation.navigate('CompanyMain');
                  },
                },
                { text: 'Done', style: 'cancel' },
              ],
            });
          },
        }
      );
    } finally {
      setProcessingDomainId(null);
    }
  };

  // Submit Domain Request Form (name, description, roles)
  const handleSubmitDomainRequest = async () => {
    const trimmedName = requestDomainName.trim();
    if (!trimmedName) {
      showAlert({
        title: 'Domain Name Required',
        message: 'Please enter the domain or skill track name.',
        type: 'info',
      });
      return;
    }

    setSubmittingRequest(true);
    try {
      await companyDomainService.requestDomain({
        name: trimmedName,
        description: requestDescription.trim(),
        roles: requestRoles.trim(),
      });

      showAlert({
        title: 'Domain Request Submitted',
        message: 'Your domain suggestion has been sent to the placement cell administration.',
        type: 'success',
      });

      setRequestDomainName('');
      setRequestDescription('');
      setRequestRoles('');
      setShowRequestForm(false);
    } catch (err: any) {
      console.warn('Domain request error:', err);
      showAlert({
        title: 'Request Failed',
        message: err.message || 'Could not submit domain request. Please try again.',
        type: 'error',
      });
    } finally {
      setSubmittingRequest(false);
    }
  };

  const renderDomainCard = (domain: AssessmentDomain, trackCategory: 'tech' | 'nontech') => {
    const active = isDomainActive(domain.id);
    const isProcessing = processingDomainId === domain.id || isPaymentProcessing;
    const isOpen = true;

    return (
      <View
        key={domain.id}
        style={[
          styles.domainCard,
          active && styles.domainCardActive,
          !isOpen && styles.domainCardDisabled,
        ]}
      >
        <View style={styles.domainHeaderRow}>
          <View
            style={[
              styles.domainIconBadge,
              trackCategory === 'tech' ? styles.techBadge : styles.nontechBadge,
              active && styles.activeIconBadge,
            ]}
          >
            <Text
              style={[
                styles.domainIconText,
                trackCategory === 'tech' ? styles.techBadgeText : styles.nontechBadgeText,
                active && styles.activeBadgeText,
              ]}
            >
              {domain.icon || domain.id.slice(0, 2).toUpperCase()}
            </Text>
          </View>

          <View style={styles.domainTitleCol}>
            <Text style={styles.domainNameText}>{domain.name}</Text>
            <Text style={styles.trackLabelText}>
              {trackCategory === 'tech' ? 'Technical Track' : 'Non-Technical Track'}
            </Text>
          </View>

          {active ? (
            <View style={styles.activePill}>
              <Ionicons name="checkmark-circle" size={14} color="#006c49" style={{ marginRight: 4 }} />
              <Text style={styles.activePillText}>Active</Text>
            </View>
          ) : !isOpen ? (
            <View style={[styles.activePill, { backgroundColor: '#f1f5f9', borderColor: '#e2e8f0' }]}>
              <Ionicons name="lock-closed" size={12} color="#64748b" style={{ marginRight: 4 }} />
              <Text style={[styles.activePillText, { color: '#64748b' }]}>Closed</Text>
            </View>
          ) : (
            <View style={[styles.activePill, { backgroundColor: '#e0f2fe', borderColor: '#bae6fd' }]}>
              <Ionicons name="card-outline" size={12} color="#0369a1" style={{ marginRight: 4 }} />
              <Text style={[styles.activePillText, { color: '#0369a1' }]}>₹{price}</Text>
            </View>
          )}
        </View>

        <Text style={styles.domainDescText}>{domain.desc}</Text>

        {domain.areas && domain.areas.length > 0 && (
          <View style={styles.areasContainer}>
            {domain.areas.slice(0, 3).map((area, idx) => (
              <View key={idx} style={styles.areaChip}>
                <Text style={styles.areaChipText}>{area}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.cardFooterRow}>
          {active ? (
            <View style={styles.activatedStatusBox}>
              <Ionicons name="checkmark-circle" size={16} color="#059669" style={{ marginRight: 6 }} />
              <Text style={styles.activatedStatusText}>Subscribed and Active</Text>
            </View>
          ) : !isOpen ? (
            <View style={styles.disabledStatusBox}>
              <Text style={styles.disabledStatusText}>Hiring Closed</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.activateBtn}
              activeOpacity={0.85}
              disabled={isProcessing}
              onPress={() => handleActivateDomain(domain)}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Ionicons
                    name={isNextDomainFree ? 'checkmark-circle-outline' : 'card-outline'}
                    size={16}
                    color="#ffffff"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.activateBtnText}>
                    {isNextDomainFree ? 'Activate Free' : `Subscribe (₹${price})`}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {/* Top Header */}
      <View style={[styles.headerContainer, { paddingTop: Math.max(insets.top + 6, 16) }]}>
        <View style={styles.headerLeftRow}>
          {isAddMode ? (
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.7}
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('CompanyMain');
                }
              }}
            >
              <Ionicons name="arrow-back" size={22} color="#003b1b" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.7}
              onPress={() => {
                showAlert({
                  title: 'Sign Out',
                  message: 'Do you want to return to the login screen?',
                  type: 'info',
                  buttons: [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Back to Login', style: 'destructive', onPress: logout },
                  ],
                });
              }}
            >
              <Ionicons name="arrow-back" size={22} color="#003b1b" />
            </TouchableOpacity>
          )}
          <Image
            source={require('../../../assets/pgi logo.png')}
            style={styles.pgiLogo}
            resizeMode="contain"
          />
          <View style={styles.headerTitleCol}>
            <Text style={styles.headerTitle} numberOfLines={1}>Select your hiring domains</Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>Plant Green Inertia Recruitment</Text>
          </View>
        </View>

        <View style={styles.headerRightActions}>
          {activeDomains.length > 0 && !isAddMode && (
            <TouchableOpacity
              style={styles.doneHeaderBtn}
              activeOpacity={0.8}
              onPress={() => navigation.navigate('CompanyMain')}
            >
              <Text style={styles.doneHeaderBtnText}>Continue</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.logoutHeaderBtn}
            activeOpacity={0.7}
            onPress={() => {
              showAlert({
                title: 'Sign Out',
                message: 'Do you want to sign out and return to the login screen?',
                type: 'info',
                buttons: [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign Out', style: 'destructive', onPress: logout },
                ],
              });
            }}
          >
            <Ionicons name="log-out-outline" size={16} color="#b91c1c" />
            <Text style={styles.logoutHeaderBtnText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner: Rules & Limit */}
        <View style={styles.infoBanner}>
          <View style={styles.infoBannerTop}>
            <View style={styles.slotCounterBadge}>
              <Text style={styles.slotCounterText}>
                Active: {activeDomains.length} Subscribed
              </Text>
            </View>
            <Text style={styles.slotsRemainingText}>
              {remainingSlots > 0 ? `${remainingSlots} track(s) available` : 'All tracks active'}
            </Text>
          </View>

          <Text style={styles.bannerMessageText}>
            Subscribe to hiring domains to view and recruit verified candidates. Each domain subscription is ₹{price}. You can subscribe to as many hiring tracks as your company needs.
          </Text>
        </View>

        {domainsLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#006c49" />
            <Text style={styles.loadingText}>Loading domain configuration...</Text>
          </View>
        ) : (
          <>
            {/* Group 1: Technical Track Domains */}
            <View style={styles.groupSection}>
              <View style={styles.groupHeaderRow}>
                <Ionicons name="code-slash" size={18} color="#006c49" style={{ marginRight: 8 }} />
                <Text style={styles.groupHeaderTitle}>Technical Track Domains</Text>
                <View style={styles.groupCountPill}>
                  <Text style={styles.groupCountText}>{techDomains.length}</Text>
                </View>
              </View>
              <Text style={styles.groupSubtitle}>
                Engineering, data science, mobile, cloud, and solar assessment tracks
              </Text>

              {techDomains.map((domain) => renderDomainCard(domain, 'tech'))}
            </View>

            {/* Group 2: Non-Technical Track Domains */}
            <View style={styles.groupSection}>
              <View style={styles.groupHeaderRow}>
                <Ionicons name="briefcase-outline" size={18} color="#0284c7" style={{ marginRight: 8 }} />
                <Text style={styles.groupHeaderTitle}>Non-Technical Track Domains</Text>
                <View style={[styles.groupCountPill, { backgroundColor: '#e0f2fe' }]}>
                  <Text style={[styles.groupCountText, { color: '#0369a1' }]}>
                    {nonTechDomains.length}
                  </Text>
                </View>
              </View>
              <Text style={styles.groupSubtitle}>
                Management, business development, HR, marketing, quality, finance, and video editing tracks
              </Text>

              {nonTechDomains.map((domain) => renderDomainCard(domain, 'nontech'))}
            </View>

            {/* Request a New Domain Form Section */}
            <View style={styles.requestSectionCard}>
              <TouchableOpacity
                style={styles.requestHeaderToggle}
                activeOpacity={0.8}
                onPress={() => setShowRequestForm((prev) => !prev)}
              >
                <View style={styles.requestHeaderLeft}>
                  <Ionicons name="add-circle-outline" size={20} color="#006c49" style={{ marginRight: 8 }} />
                  <View>
                    <Text style={styles.requestSectionTitle}>Request a new domain</Text>
                    <Text style={styles.requestSectionSubtitle}>
                      Require a custom domain or niche assessment track?
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name={showRequestForm ? 'chevron-up' : 'chevron-down'}
                  size={20}
                  color="#64748b"
                />
              </TouchableOpacity>

              {showRequestForm && (
                <View style={styles.requestFormContent}>
                  <Text style={styles.inputLabel}>Domain Name</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Embedded Systems, Robotics, Bio-Tech"
                    placeholderTextColor="#94a3b8"
                    value={requestDomainName}
                    onChangeText={setRequestDomainName}
                  />

                  <Text style={[styles.inputLabel, { marginTop: 12 }]}>Description / Required Skills</Text>
                  <TextInput
                    style={[styles.textInput, styles.textArea]}
                    placeholder="Specify required skills, evaluation syllabus, or track focus"
                    placeholderTextColor="#94a3b8"
                    multiline
                    numberOfLines={3}
                    value={requestDescription}
                    onChangeText={setRequestDescription}
                  />

                  <Text style={[styles.inputLabel, { marginTop: 12 }]}>Roles Hiring For</Text>
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Firmware Engineer, Robotics Developer"
                    placeholderTextColor="#94a3b8"
                    value={requestRoles}
                    onChangeText={setRequestRoles}
                  />

                  <TouchableOpacity
                    style={styles.submitRequestBtn}
                    activeOpacity={0.85}
                    disabled={submittingRequest}
                    onPress={handleSubmitDomainRequest}
                  >
                    {submittingRequest ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <Ionicons
                          name="send-outline"
                          size={16}
                          color="#ffffff"
                          style={{ marginRight: 6 }}
                        />
                        <Text style={styles.submitRequestBtnText}>Submit Domain Request</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Sticky Bottom Bar when at least 1 domain is active */}
      {activeDomains.length > 0 && (
        <View style={[styles.bottomActionBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={styles.bottomBarTextCol}>
            <Text style={styles.bottomBarActiveText}>
              {activeDomains.length} of {maxDomains} Domains Active
            </Text>
            <Text style={styles.bottomBarSubText}>Ready to explore qualified candidates</Text>
          </View>
          <TouchableOpacity
            style={styles.continueBtn}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('CompanyMain')}
          >
            <Text style={styles.continueBtnText}>Open Candidates</Text>
            <Ionicons name="arrow-forward" size={16} color="#ffffff" style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  headerContainer: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  pgiLogo: {
    width: 32,
    height: 32,
    marginRight: 10,
  },
  headerTitleCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  doneHeaderBtn: {
    backgroundColor: '#006c49',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  doneHeaderBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  logoutHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fee2e2',
  },
  logoutHeaderBtnText: {
    color: '#b91c1c',
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  scrollContent: {
    padding: 16,
  },

  /* Info Banner */
  infoBanner: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
      android: { elevation: 2 },
    }),
  },
  infoBannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  slotCounterBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  slotCounterText: {
    color: '#15803d',
    fontSize: 13,
    fontWeight: '700',
  },
  slotsRemainingText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  bannerMessageText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 19,
  },
  limitNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 10,
    borderRadius: 8,
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  limitNoticeText: {
    fontSize: 12,
    color: '#065f46',
    fontWeight: '600',
    flex: 1,
  },

  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748b',
  },

  /* Groups */
  groupSection: {
    marginBottom: 24,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  groupHeaderTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  groupCountPill: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  groupCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  groupSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 12,
  },

  /* Domain Card */
  domainCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
      android: { elevation: 1 },
    }),
  },
  domainCardActive: {
    borderColor: '#059669',
    backgroundColor: '#f0fdf4',
  },
  domainCardDisabled: {
    opacity: 0.75,
  },
  domainHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  domainIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  techBadge: {
    backgroundColor: '#dcfce7',
  },
  nontechBadge: {
    backgroundColor: '#e0f2fe',
  },
  activeIconBadge: {
    backgroundColor: '#006c49',
  },
  domainIconText: {
    fontSize: 13,
    fontWeight: '800',
  },
  techBadgeText: {
    color: '#15803d',
  },
  nontechBadgeText: {
    color: '#0369a1',
  },
  activeBadgeText: {
    color: '#ffffff',
  },
  domainTitleCol: {
    flex: 1,
  },
  domainNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  trackLabelText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  activePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dcfce7',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  activePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#15803d',
  },
  domainDescText: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 10,
  },
  areasContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  areaChip: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  areaChipText: {
    fontSize: 10,
    color: '#475569',
    fontWeight: '500',
  },
  cardFooterRow: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 10,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  activatedStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  activatedStatusText: {
    fontSize: 13,
    color: '#059669',
    fontWeight: '700',
  },
  disabledStatusBox: {
    paddingVertical: 6,
  },
  disabledStatusText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
  },
  activateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#006c49',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  activateBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Request Section */
  requestSectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    marginBottom: 20,
  },
  requestHeaderToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  requestHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  requestSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  requestSectionSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  requestFormContent: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 4,
  },
  textInput: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0f172a',
  },
  textArea: {
    height: 70,
    textAlignVertical: 'top',
  },
  submitRequestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#006c49',
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 14,
  },
  submitRequestBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },

  /* Sticky Bottom Action Bar */
  bottomActionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingHorizontal: 16,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: -4 } },
      android: { elevation: 8 },
    }),
  },
  bottomBarTextCol: {
    flex: 1,
  },
  bottomBarActiveText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  bottomBarSubText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  continueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#006c49',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  continueBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
});
