import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Header } from '../../components/Header';
import { EmptyState } from '../../components/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { ChatMessage, Conversation, CandidateItem } from '../../types';

export const ChatScreen: React.FC<{ navigation: any; route?: any }> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { user, role } = useAuth();
  const effectiveRole = role || user?.role || (route?.params?.studentId || route?.params?.targetId ? 'company' : 'student');

  // If passed directly with a recipient
  const targetId = route?.params?.targetId || route?.params?.studentId || route?.params?.companyId;
  const targetName = route?.params?.targetName || route?.params?.studentName || route?.params?.companyName;
  const targetSubtitle = route?.params?.subtitle;

  // Active chat state
  const [activePartnerId, setActivePartnerId] = useState<string | null>(targetId || null);
  const [activePartnerName, setActivePartnerName] = useState<string | null>(targetName || null);
  const [activePartnerSubtitle, setActivePartnerSubtitle] = useState<string | null>(targetSubtitle || null);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loadingConv, setLoadingConv] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [refreshingConv, setRefreshingConv] = useState(false);
  const [refreshingMessages, setRefreshingMessages] = useState(false);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // New message modal state (for companies to pick a candidate to start chatting)
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [candidateList, setCandidateList] = useState<CandidateItem[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [candidateSearchQuery, setCandidateSearchQuery] = useState('');

  const flatListRef = useRef<FlatList>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Sync state if route params change
  useEffect(() => {
    if (targetId) {
      setActivePartnerId(targetId);
      if (targetName) setActivePartnerName(targetName);
      if (targetSubtitle) setActivePartnerSubtitle(targetSubtitle);
      setMessages([]);
      setLoadingError(null);
    }
  }, [targetId, targetName, targetSubtitle]);

  // Load conversations list for current user (cached + SWR for instant load)
  const loadConversations = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshingConv(true);
    }
    try {
      const res = await apiCache.get<{ conversations: Conversation[] }>('/api/chat/conversations', {
        forceRefresh: isRefresh,
        ttlMs: 2 * 60 * 1000,
        onBackgroundUpdate: (fresh) => {
          if (isMountedRef.current && fresh?.conversations) {
            setConversations(fresh.conversations);
          }
        },
      });
      if (isMountedRef.current) {
        setConversations(res?.conversations || []);
      }
    } catch (err) {
      console.warn('[Chat] Conversations fetch error:', err);
    } finally {
      if (isMountedRef.current) {
        setLoadingConv(false);
        setRefreshingConv(false);
      }
    }
  }, []);

  // Load messages for the active partner
  const loadMessages = useCallback(
    async (partnerId: string, isSilent = false, isRefresh = false) => {
      if (!isSilent && !isRefresh) {
        setLoadingMessages(true);
      }
      if (isRefresh) {
        setRefreshingMessages(true);
      }
      if (!isSilent) {
        setLoadingError(null);
      }

      try {
        const queryParam =
          effectiveRole === 'company'
            ? `student_id=${encodeURIComponent(partnerId)}&target_id=${encodeURIComponent(partnerId)}`
            : `company_id=${encodeURIComponent(partnerId)}&target_id=${encodeURIComponent(partnerId)}`;

        const res = await api.get<{ messages: ChatMessage[] }>(`/api/chat/messages?${queryParam}`);
        const serverMsgs: ChatMessage[] = (res.messages || []).map((m) => ({
          ...m,
          status: 'sent',
        }));

        if (isMountedRef.current) {
          setMessages((prev) => {
            // Keep optimistic messages currently being sent or failed
            const pending = prev.filter((m) => m.status === 'sending' || m.status === 'failed');
            const serverIds = new Set(serverMsgs.map((m) => m.id));
            const uniquePending = pending.filter((m) => !serverIds.has(m.id));
            return [...serverMsgs, ...uniquePending];
          });
          setLoadingError(null);
        }
      } catch (err: any) {
        console.warn('[Chat] Messages fetch error:', err);
        if (isMountedRef.current && !isSilent) {
          setLoadingError(err.message || 'Could not load messages. Please check your connection.');
        }
      } finally {
        if (isMountedRef.current) {
          if (!isSilent && !isRefresh) setLoadingMessages(false);
          if (isRefresh) setRefreshingMessages(false);
        }
      }
    },
    [effectiveRole]
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activePartnerId) return;

    loadMessages(activePartnerId, false);

    // Poll every 30 seconds silently in background to keep data fresh and bandwidth minimal
    const interval = setInterval(() => {
      loadMessages(activePartnerId, true);
    }, 30000);

    return () => clearInterval(interval);
  }, [activePartnerId, loadMessages]);

  // Load candidates for company new message modal
  const loadCandidatesForPicker = useCallback(async () => {
    setLoadingCandidates(true);
    try {
      const res = await api.get<{ candidates?: CandidateItem[] }>('/api/company/candidates');
      if (isMountedRef.current) {
        setCandidateList(res.candidates || []);
      }
    } catch (err: any) {
      console.warn('[Chat] Candidates picker fetch error:', err);
    } finally {
      if (isMountedRef.current) {
        setLoadingCandidates(false);
      }
    }
  }, []);

  const handleOpenNewChatModal = () => {
    setShowNewChatModal(true);
    if (candidateList.length === 0) {
      loadCandidatesForPicker();
    }
  };

  const handleSelectCandidate = (candidate: CandidateItem) => {
    setShowNewChatModal(false);
    setCandidateSearchQuery('');
    setActivePartnerId(candidate.id);
    setActivePartnerName(candidate.full_name);
    setActivePartnerSubtitle(candidate.college || candidate.qualified_domain || null);
    setMessages([]);
    setLoadingError(null);
  };

  const handleSendMessage = async (textToSend?: string, existingTempId?: string) => {
    const rawBody = textToSend !== undefined ? textToSend : inputText;
    if (!rawBody.trim() || !activePartnerId || sending) return;
    const body = rawBody.trim();

    if (textToSend === undefined) {
      setInputText('');
    }
    setSending(true);

    const tempId = existingTempId || `temp-${Date.now()}`;
    const optimisticMsg: ChatMessage = {
      id: tempId,
      company_id: effectiveRole === 'company' ? (user as any)?.company_id || (user as any)?.id || '' : activePartnerId,
      student_id: effectiveRole === 'company' ? activePartnerId : (user as any)?.id || '',
      sender_role: effectiveRole as any,
      body,
      created_at: new Date().toISOString(),
      status: 'sending',
    };

    if (existingTempId) {
      setMessages((prev) =>
        prev.map((m) => (m.id === existingTempId ? { ...m, status: 'sending' } : m))
      );
    } else {
      setMessages((prev) => [...prev, optimisticMsg]);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 60);
    }

    try {
      const payload =
        effectiveRole === 'company'
          ? { student_id: activePartnerId, partner_id: activePartnerId, message: body }
          : { company_id: activePartnerId, partner_id: activePartnerId, message: body };

      const res = await api.post<{ message?: ChatMessage; message_row?: ChatMessage }>('/api/chat/messages', payload);
      const confirmedMsg = res.message || res.message_row;

      if (isMountedRef.current) {
        if (confirmedMsg) {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? { ...confirmedMsg, status: 'sent' } : m))
          );
        } else {
          setMessages((prev) =>
            prev.map((m) => (m.id === tempId ? { ...m, status: 'sent' } : m))
          );
        }
      }
      // Silently refresh conversations list so the new thread appears on back
      loadConversations();
    } catch (err: any) {
      console.warn('[Chat] Send message error:', err);
      if (isMountedRef.current) {
        if (!existingTempId) {
          setInputText(body);
        }
        setMessages((prev) =>
          prev.map((m) => (m.id === tempId ? { ...m, status: 'failed' } : m))
        );
      }
      showAlert({
        title: 'Message Not Delivered',
        message:
          err.message ||
          (effectiveRole === 'student'
            ? 'The company has not initiated this conversation yet.'
            : 'Could not deliver message. Please check your network and try again.'),
        type: 'error',
      });
    } finally {
      if (isMountedRef.current) {
        setSending(false);
      }
    }
  };

  const handleRetryFailedMessage = (msg: ChatMessage) => {
    showAlert({
      title: 'Resend Message',
      message: `Would you like to retry sending this message?\n"${msg.body}"`,
      type: 'confirm',
      buttons: [
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            setMessages((prev) => prev.filter((m) => m.id !== msg.id));
          },
        },
        {
          text: 'Retry Send',
          style: 'default',
          onPress: () => {
            handleSendMessage(msg.body, msg.id);
          },
        },
      ],
    });
  };

  const formatMessageTime = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const filteredCandidates = useMemo(() => {
    if (!candidateSearchQuery.trim()) return candidateList;
    const q = candidateSearchQuery.toLowerCase();
    return candidateList.filter(
      (c) =>
        (c.full_name && c.full_name.toLowerCase().includes(q)) ||
        (c.college && c.college.toLowerCase().includes(q)) ||
        (c.qualified_domain && c.qualified_domain.toLowerCase().includes(q))
    );
  }, [candidateList, candidateSearchQuery]);

  // ACTIVE THREAD VIEW
  if (activePartnerId) {
    return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Header
          title={activePartnerName || (role === 'company' ? 'Candidate Chat' : 'Corporate Recruiter')}
          showBack
          onBack={() => {
            if (targetId) {
              navigation.goBack();
            } else {
              setActivePartnerId(null);
              setActivePartnerName(null);
              setActivePartnerSubtitle(null);
              loadConversations();
            }
          }}
          rightAction={
            <TouchableOpacity
              style={styles.headerActionBtn}
              onPress={() => loadMessages(activePartnerId, false, true)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="refresh-outline" size={20} color="#ffffff" />
            </TouchableOpacity>
          }
        />

        {/* Subheader info card */}
        <View style={styles.subHeaderCard}>
          <View style={styles.subHeaderLeft}>
            <View style={styles.partnerAvatarSmall}>
              <Text style={styles.partnerAvatarText}>
                {(activePartnerName || (role === 'company' ? 'C' : 'R')).charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.partnerDetailsCol}>
              <Text style={styles.partnerNameText} numberOfLines={1}>
                {activePartnerName || (role === 'company' ? 'Candidate' : 'Corporate Recruiter')}
              </Text>
              <Text style={styles.partnerSubtitleText} numberOfLines={1}>
                {activePartnerSubtitle || (role === 'company' ? 'Placement Candidate' : 'Verified Employer')}
              </Text>
            </View>
          </View>
          <View style={styles.statusBadge}>
            <View style={styles.statusDot} />
            <Text style={styles.statusBadgeText}>Direct Chat</Text>
          </View>
        </View>

        {/* Error retry banner */}
        {loadingError && (
          <TouchableOpacity
            style={styles.errorBanner}
            activeOpacity={0.85}
            onPress={() => loadMessages(activePartnerId, false, true)}
          >
            <Ionicons name="alert-circle" size={16} color="#b91c1c" />
            <Text style={styles.errorBannerText} numberOfLines={1}>
              {loadingError} Tap to retry.
            </Text>
            <Ionicons name="reload" size={14} color="#b91c1c" />
          </TouchableOpacity>
        )}

        <View style={styles.threadContainer}>
          {loadingMessages && messages.length === 0 && (
            <View style={styles.loadingBanner}>
              <ActivityIndicator size="small" color="#166534" />
              <Text style={styles.loadingBannerText}>Connecting to conversation...</Text>
            </View>
          )}

          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id || String(Math.random())}
            contentContainerStyle={styles.messagesList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            refreshControl={
              <RefreshControl
                refreshing={refreshingMessages}
                onRefresh={() => loadMessages(activePartnerId, false, true)}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
            ListEmptyComponent={
              loadingMessages ? undefined : (
                <View style={styles.emptyThreadWrap}>
                  <View style={styles.emptyThreadIconWrap}>
                    <Ionicons name="chatbubbles" size={32} color={colors.primary} />
                  </View>
                  <Text style={styles.emptyThreadTitle}>
                    {effectiveRole === 'company'
                      ? `Start Chat with ${activePartnerName || 'Candidate'}`
                      : 'Recruiter Direct Messages'}
                  </Text>
                  <Text style={styles.emptyThreadDesc}>
                    {effectiveRole === 'company'
                      ? `Send an interview invitation, share Google Meet or Zoom link, or coordinate technical rounds with ${
                          activePartnerName || 'this candidate'
                        }. Type your message below to connect.`
                      : 'Corporate recruiters will message you here regarding interviews, technical rounds, and placement schedules.'}
                  </Text>
                </View>
              )
            }
            renderItem={({ item }) => {
              const isMe =
                item.status === 'sending' ||
                item.status === 'failed' ||
                item.sender_role === effectiveRole ||
                (effectiveRole === 'company' && item.sender_role === 'company') ||
                (effectiveRole === 'student' && item.sender_role === 'student');

              return (
                <View style={[styles.bubbleRow, isMe ? styles.bubbleRowMe : styles.bubbleRowThem]}>
                  <TouchableOpacity
                    activeOpacity={item.status === 'failed' ? 0.7 : 1}
                    onPress={() => {
                      if (item.status === 'failed') {
                        handleRetryFailedMessage(item);
                      }
                    }}
                    style={[
                      styles.bubble,
                      isMe ? styles.bubbleMe : styles.bubbleThem,
                      item.status === 'failed' && styles.bubbleFailed,
                    ]}
                  >
                    <Text style={[styles.bubbleText, isMe ? styles.bubbleTextMe : styles.bubbleTextThem]}>
                      {item.body}
                    </Text>

                    <View style={styles.bubbleFooter}>
                      <Text style={[styles.bubbleTime, isMe ? styles.bubbleTimeMe : styles.bubbleTimeThem]}>
                        {formatMessageTime(item.created_at)}
                      </Text>

                      {isMe && (
                        <View style={styles.statusIconWrap}>
                          {item.status === 'sending' ? (
                            <View style={styles.statusSendingRow}>
                              <ActivityIndicator size="small" color="#bbf7d0" style={{ transform: [{ scale: 0.65 }] }} />
                              <Text style={styles.statusLabelSending}>Sending</Text>
                            </View>
                          ) : item.status === 'failed' ? (
                            <View style={styles.statusFailedRow}>
                              <Ionicons name="alert-circle" size={13} color="#fca5a5" />
                              <Text style={styles.statusLabelFailed}>Failed (tap to retry)</Text>
                            </View>
                          ) : (
                            <View style={styles.statusSentRow}>
                              <Ionicons name="checkmark-done" size={14} color="#bbf7d0" />
                              <Text style={styles.statusLabelSent}>Delivered</Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>
              );
            }}
          />

          {/* Input Box */}
          <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <TextInput
              style={styles.chatInput}
              placeholder="Type your message..."
              placeholderTextColor={colors.textMuted}
              value={inputText}
              onChangeText={setInputText}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!inputText.trim() || sending) && styles.sendBtnDisabled]}
              onPress={() => handleSendMessage()}
              disabled={!inputText.trim() || sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="send" size={18} color="#ffffff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // CONVERSATIONS LIST VIEW
  return (
    <View style={styles.screen}>
      <Header
        title="Placement Messages"
        showBack={Boolean(navigation?.canGoBack && navigation.canGoBack())}
        onBack={() => navigation.goBack()}
        rightAction={
          role === 'company' ? (
            <TouchableOpacity
              style={styles.headerNewBtn}
              onPress={handleOpenNewChatModal}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="create-outline" size={20} color="#ffffff" style={{ marginRight: 4 }} />
              <Text style={styles.headerNewBtnText}>New Message</Text>
            </TouchableOpacity>
          ) : null
        }
      />

      {loadingConv && conversations.length === 0 ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading conversations...</Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item, index) =>
            item.partner_id || item.company_id || item.student_id || String(index)
          }
          contentContainerStyle={[styles.convList, { paddingBottom: insets.bottom + 24 }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshingConv}
              onRefresh={() => loadConversations(true)}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyConvContainer}>
              <EmptyState
                icon="chatbubbles-outline"
                title="No Conversations Yet"
                description={
                  role === 'company'
                    ? 'Start a message thread directly with any shortlisted or qualified candidate to coordinate interviews.'
                    : 'Corporate recruiters will message you here regarding interviews, technical rounds, and placement schedules.'
                }
              />
              {role === 'company' && (
                <TouchableOpacity
                  style={styles.emptyStartChatBtn}
                  onPress={handleOpenNewChatModal}
                  activeOpacity={0.85}
                >
                  <Ionicons name="add-circle-outline" size={18} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.emptyStartChatBtnText}>Start New Conversation</Text>
                </TouchableOpacity>
              )}
            </View>
          }
          renderItem={({ item }) => {
            const partnerId = item.partner_id || item.company_id || item.student_id || '';
            const partnerName =
              item.partner_name ||
              item.company_name ||
              item.student_name ||
              (role === 'company' ? 'Candidate' : 'Company Recruiter');
            const subtitle = item.subtitle || (item.last_message_at ? formatMessageTime(item.last_message_at) : '');

            return (
              <TouchableOpacity
                style={styles.convItem}
                activeOpacity={0.7}
                onPress={() => {
                  setActivePartnerId(partnerId);
                  setActivePartnerName(partnerName);
                  setActivePartnerSubtitle(item.subtitle || null);
                  setMessages([]);
                  setLoadingError(null);
                }}
              >
                <View style={styles.convAvatar}>
                  <Text style={styles.convInitial}>{partnerName.charAt(0).toUpperCase()}</Text>
                </View>

                <View style={styles.convInfo}>
                  <View style={styles.convHeaderRow}>
                    <Text style={styles.convName} numberOfLines={1}>
                      {partnerName}
                    </Text>
                    {item.last_message_at && (
                      <Text style={styles.convDateText}>{formatMessageTime(item.last_message_at)}</Text>
                    )}
                  </View>

                  {item.subtitle ? (
                    <Text style={styles.convSubtitle} numberOfLines={1}>
                      {item.subtitle}
                    </Text>
                  ) : null}

                  <Text style={styles.convLastMsg} numberOfLines={1}>
                    {item.last_message || 'Tap to open conversation'}
                  </Text>
                </View>

                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            );
          }}
        />
      )}

      {/* Candidate Picker Modal for Starting Conversations (Company Role) */}
      <Modal
        visible={showNewChatModal}
        animationType="slide"
        onRequestClose={() => setShowNewChatModal(false)}
      >
        <View style={styles.modalScreen}>
          {/* Modal Header */}
          <View style={[styles.modalHeaderBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
            <View>
              <Text style={styles.modalTitle}>New Conversation</Text>
              <Text style={styles.modalSubtitle}>Select a candidate from your hiring domains</Text>
            </View>
            <TouchableOpacity
              onPress={() => setShowNewChatModal(false)}
              style={styles.modalCloseBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={26} color="#64748b" />
            </TouchableOpacity>
          </View>

          {/* Search Box */}
          <View style={styles.modalSearchBox}>
            <Ionicons name="search" size={18} color="#94a3b8" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.modalSearchInput}
              placeholder="Search candidate by name, college..."
              placeholderTextColor="#94a3b8"
              value={candidateSearchQuery}
              onChangeText={setCandidateSearchQuery}
              clearButtonMode="while-editing"
            />
          </View>

          {/* Candidates List */}
          {loadingCandidates ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.loadingText}>Loading candidates...</Text>
            </View>
          ) : (
            <FlatList
              data={filteredCandidates}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.candidatePickerList}
              ListEmptyComponent={
                <EmptyState
                  icon="people-outline"
                  title="No Candidates Found"
                  description={
                    candidateSearchQuery
                      ? 'No candidate matches your search query.'
                      : 'Candidates in your active hiring domains will appear here once they complete assessments.'
                  }
                />
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.candidatePickerItem}
                  activeOpacity={0.7}
                  onPress={() => handleSelectCandidate(item)}
                >
                  <View style={styles.candidatePickerAvatar}>
                    <Text style={styles.candidatePickerInitial}>
                      {(item.full_name || 'C').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.candidatePickerInfo}>
                    <Text style={styles.candidatePickerName} numberOfLines={1}>
                      {item.full_name}
                    </Text>
                    <Text style={styles.candidatePickerCollege} numberOfLines={1}>
                      {item.college || 'PGI Campus Candidate'}
                    </Text>
                    {item.qualified_domain && (
                      <View style={styles.candidatePickerDomainPill}>
                        <Text style={styles.candidatePickerDomainText}>{item.qualified_domain}</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.candidatePickerActionBtn}>
                    <Ionicons name="chatbubble-ellipses" size={16} color="#006c49" />
                    <Text style={styles.candidatePickerActionText}>Message</Text>
                  </View>
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  headerActionBtn: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  headerNewBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  subHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  subHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  partnerAvatarSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  partnerAvatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#006c49',
  },
  partnerDetailsCol: {
    flex: 1,
  },
  partnerNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  partnerSubtitleText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '500',
    marginTop: 1,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16a34a',
    marginRight: 5,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#166534',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fef2f2',
    borderBottomWidth: 1,
    borderBottomColor: '#fecaca',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    color: '#991b1b',
    fontWeight: '600',
    marginHorizontal: 8,
  },
  threadContainer: {
    flex: 1,
  },
  loadingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0fdf4',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#dcfce7',
    gap: 8,
  },
  loadingBannerText: {
    fontSize: 12,
    color: '#166534',
    fontWeight: '600',
  },
  emptyThreadWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
  },
  emptyThreadIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  emptyThreadTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptyThreadDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 320,
  },
  centerLoading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: colors.textMuted,
    fontWeight: '600',
  },
  messagesList: {
    padding: 16,
    gap: 12,
    flexGrow: 1,
  },
  bubbleRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  bubbleRowMe: {
    justifyContent: 'flex-end',
  },
  bubbleRowThem: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  bubbleMe: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleThem: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleFailed: {
    backgroundColor: '#7f1d1d',
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTextMe: {
    color: '#ffffff',
  },
  bubbleTextThem: {
    color: colors.text,
  },
  bubbleFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
    gap: 4,
  },
  bubbleTime: {
    fontSize: 10,
  },
  bubbleTimeMe: {
    color: '#bbf7d0',
  },
  bubbleTimeThem: {
    color: colors.textMuted,
  },
  statusIconWrap: {
    marginLeft: 4,
    justifyContent: 'center',
  },
  statusSendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  statusLabelSending: {
    fontSize: 9,
    color: '#bbf7d0',
    fontWeight: '600',
  },
  statusSentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  statusLabelSent: {
    fontSize: 9,
    color: '#bbf7d0',
    fontWeight: '600',
  },
  statusFailedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  statusLabelFailed: {
    fontSize: 9,
    color: '#fca5a5',
    fontWeight: '700',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 10,
  },
  chatInput: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    maxHeight: 100,
    color: colors.text,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
  convList: {
    padding: 16,
    gap: 10,
  },
  convItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  convAvatar: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  convInitial: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  convInfo: {
    flex: 1,
    marginRight: 8,
  },
  convHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  convName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    flex: 1,
    marginRight: 6,
  },
  convDateText: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
  },
  convSubtitle: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
    marginBottom: 2,
  },
  convLastMsg: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  emptyConvContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyStartChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#006c49',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 18,
  },
  emptyStartChatBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  // Candidate Picker Modal Styles
  modalScreen: {
    flex: 1,
    backgroundColor: '#f8fafc',
    paddingTop: 16,
  },
  modalHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  modalCloseBtn: {
    padding: 2,
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
  },
  candidatePickerList: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 10,
  },
  candidatePickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  candidatePickerAvatar: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  candidatePickerInitial: {
    fontSize: 16,
    fontWeight: '800',
    color: '#006c49',
  },
  candidatePickerInfo: {
    flex: 1,
    marginRight: 8,
  },
  candidatePickerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  candidatePickerCollege: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
  },
  candidatePickerDomainPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  candidatePickerDomainText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#475569',
  },
  candidatePickerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    gap: 4,
  },
  candidatePickerActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#006c49',
  },
});
