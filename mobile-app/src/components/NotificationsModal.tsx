import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { AppNotification } from '../types';

interface NotificationsModalProps {
  visible: boolean;
  onClose: () => void;
  navigation?: any;
}

const STUDENT_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'st-notif-1',
    title: 'Assessment Cleared & Verified',
    message: 'Your proctored technical assessment has been evaluated. You qualified for Tier-1 corporate placement drives.',
    timestamp: '10m ago',
    type: 'assessment',
    read: false,
    actionRoute: 'Report',
  },
  {
    id: 'st-notif-2',
    title: 'Shortlisted by Corporate Partner',
    message: 'Reliance Jio Infocomm Ltd. has starred and shortlisted your profile for their upcoming engineering drive.',
    timestamp: '2h ago',
    type: 'shortlist',
    read: false,
    actionRoute: 'Chat',
  },
  {
    id: 'st-notif-3',
    title: 'Direct Interview Outreach',
    message: 'Tata Consultancy Services recruiter initiated a direct message regarding interview scheduling and Google Meet.',
    timestamp: '5h ago',
    type: 'message',
    read: true,
    actionRoute: 'Chat',
  },
  {
    id: 'st-notif-4',
    title: 'New Placement Drive Announced',
    message: 'Upcoming institutional placement drive: Cloud Architecture & DevOps (8 - 14 LPA) scheduled for next week.',
    timestamp: '1d ago',
    type: 'drive',
    read: true,
    actionRoute: 'Companies',
  },
  {
    id: 'st-notif-5',
    title: 'Hall of Fame Decile Honor',
    message: 'Congratulations! Your score placed you in the PGI Hall of Fame (Top 5% across 340+ participating colleges).',
    timestamp: '2d ago',
    type: 'system',
    read: true,
    actionRoute: 'HallOfFame',
  },
];

const COMPANY_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'co-notif-1',
    title: '90%+ Top-Decile Candidate Alert',
    message: 'Manoj Kumar (Vellore Institute of Technology) scored 94.2% in Data Science & AI. Added to candidate pool.',
    timestamp: '15m ago',
    type: 'assessment',
    read: false,
    actionRoute: 'Candidates',
  },
  {
    id: 'co-notif-2',
    title: 'Candidate Replied to Outreach',
    message: "Krithik Roshan replied: 'Thank you for the opportunity! I have confirmed my interview slot for tomorrow.'",
    timestamp: '1h ago',
    type: 'message',
    read: false,
    actionRoute: 'Chat',
  },
  {
    id: 'co-notif-3',
    title: 'Recruiter Drive Protection Active',
    message: 'Your shortlisted candidates remain reserved exclusively for your corporate drive for the next 14 days.',
    timestamp: '4h ago',
    type: 'shortlist',
    read: true,
    actionRoute: 'Shortlists',
  },
  {
    id: 'co-notif-4',
    title: 'Placement Offer Confirmed',
    message: 'Candidate Harikrishnan S has formally accepted and confirmed your corporate placement selection!',
    timestamp: '1d ago',
    type: 'selection',
    read: true,
    actionRoute: 'Candidates',
  },
];

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  visible,
  onClose,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const { role } = useAuth();

  const [notifications, setNotifications] = useState<AppNotification[]>(
    role === 'company' ? COMPANY_NOTIFICATIONS : STUDENT_NOTIFICATIONS
  );
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleNotificationPress = (item: AppNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    onClose();
    if (navigation && item.actionRoute) {
      navigation.navigate(item.actionRoute, item.actionParams);
    }
  };

  const filtered = activeTab === 'all'
    ? notifications
    : notifications.filter((n) => !n.read);

  const getNotificationIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'assessment':
        return { name: 'ribbon-outline' as const, bg: '#ecfdf5', color: '#059669', border: '#a7f3d0' };
      case 'shortlist':
        return { name: 'bookmark-outline' as const, bg: '#f0fdf4', color: '#16a34a', border: '#bbf7d0' };
      case 'message':
        return { name: 'chatbubble-ellipses-outline' as const, bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' };
      case 'selection':
        return { name: 'checkmark-circle-outline' as const, bg: '#fef3c7', color: '#d97706', border: '#fde68a' };
      case 'drive':
        return { name: 'briefcase-outline' as const, bg: '#faf5ff', color: '#9333ea', border: '#e9d5ff' };
      case 'system':
      default:
        return { name: 'trophy-outline' as const, bg: '#fff1f2', color: '#e11d48', border: '#fecdd3' };
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalSheet,
            { paddingBottom: Math.max(insets.bottom + 16, 24) },
          ]}
        >
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIconBadge}>
                <Ionicons name="notifications" size={18} color="#003b1b" />
              </View>
              <View>
                <View style={styles.titleRow}>
                  <Text style={styles.modalTitle}>Placement Notifications</Text>
                  {unreadCount > 0 && (
                    <View style={styles.unreadCountBadge}>
                      <Text style={styles.unreadCountText}>{unreadCount} new</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.modalSub}>
                  {role === 'company'
                    ? 'Candidate alerts, messages & benchmark sync'
                    : 'Assessment scores, shortlists & interview alerts'}
                </Text>
              </View>
            </View>

            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <Ionicons name="close" size={22} color="#64748b" />
            </TouchableOpacity>
          </View>

          {/* Sub Header Action Bar */}
          <View style={styles.tabBar}>
            <View style={styles.tabButtonsRow}>
              <TouchableOpacity
                style={[styles.tabButton, activeTab === 'all' && styles.tabButtonActive]}
                onPress={() => setActiveTab('all')}
              >
                <Text
                  style={[styles.tabButtonText, activeTab === 'all' && styles.tabButtonTextActive]}
                >
                  All ({notifications.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.tabButton, activeTab === 'unread' && styles.tabButtonActive]}
                onPress={() => setActiveTab('unread')}
              >
                <Text
                  style={[styles.tabButtonText, activeTab === 'unread' && styles.tabButtonTextActive]}
                >
                  Unread ({unreadCount})
                </Text>
              </TouchableOpacity>
            </View>

            {unreadCount > 0 && (
              <TouchableOpacity onPress={handleMarkAllAsRead} style={styles.markAllBtn}>
                <Ionicons name="checkmark-done" size={14} color="#006c49" style={{ marginRight: 4 }} />
                <Text style={styles.markAllText}>Mark read</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Notification List */}
          <ScrollView
            style={styles.listContainer}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {filtered.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons name="notifications-off-outline" size={42} color="#94a3b8" />
                <Text style={styles.emptyTitle}>All caught up!</Text>
                <Text style={styles.emptySub}>You have no unread placement notifications at this time.</Text>
              </View>
            ) : (
              filtered.map((item) => {
                const iconCfg = getNotificationIcon(item.type);
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.notifCard, !item.read && styles.notifCardUnread]}
                    activeOpacity={0.8}
                    onPress={() => handleNotificationPress(item)}
                  >
                    <View
                      style={[
                        styles.iconCircle,
                        {
                          backgroundColor: iconCfg.bg,
                          borderColor: iconCfg.border,
                        },
                      ]}
                    >
                      <Ionicons name={iconCfg.name} size={18} color={iconCfg.color} />
                    </View>

                    <View style={styles.notifContent}>
                      <View style={styles.cardTopRow}>
                        <Text style={styles.notifTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.notifTime}>{item.timestamp}</Text>
                      </View>

                      <Text style={styles.notifMessage} numberOfLines={3}>
                        {item.message}
                      </Text>

                      <View style={styles.actionRow}>
                        <Text style={styles.actionPrompt}>Tap to view details</Text>
                        <Ionicons name="arrow-forward" size={12} color="#006c49" />
                      </View>
                    </View>

                    {!item.read && <View style={styles.unreadDot} />}
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 20, 10, 0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 18,
    paddingHorizontal: 18,
    maxHeight: '88%',
    minHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#dcfce7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  unreadCountBadge: {
    backgroundColor: '#003b1b',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  unreadCountText: {
    color: '#ffffff',
    fontSize: 10.5,
    fontWeight: '800',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    fontWeight: '500',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  tabButtonsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
  },
  tabButtonActive: {
    backgroundColor: '#003b1b',
  },
  tabButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  tabButtonTextActive: {
    color: '#ffffff',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  markAllText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#006c49',
  },
  listContainer: {
    marginTop: 6,
  },
  listContent: {
    paddingBottom: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 45,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 6,
  },
  emptySub: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  notifCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  notifCardUnread: {
    backgroundColor: '#fcfdfd',
    borderColor: '#bbf7d0',
    borderWidth: 1.5,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  notifContent: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  notifTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0f172a',
    flex: 1,
    marginRight: 6,
  },
  notifTime: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  notifMessage: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
    fontWeight: '500',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    gap: 4,
  },
  actionPrompt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#006c49',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16a34a',
    marginLeft: 8,
    marginTop: 4,
  },
});
