import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Loader } from '../../components/Loader';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../services/api';
import { Application } from '../../types';
import { CandidateAvatar } from '../../components/CandidateAvatar';

export const CompanyApplicationsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadApps = useCallback(async () => {
    try {
      const res = await api.get<{ applications: Application[] }>('/api/company/applications');
      setApplications(res.applications || []);
    } catch (err) {
      console.warn('Company applications fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const onRefresh = () => {
    setRefreshing(true);
    loadApps();
  };

  if (loading) {
    return <Loader message="Loading received campus applications..." />;
  }

  return (
    <View style={styles.screen}>
      <Header
        title="Candidate Pipeline & Sourcing"
        showBack
        onBack={() => navigation.goBack()}
      />

      <FlatList
        data={applications}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
        ListEmptyComponent={
          <EmptyState
            icon="mail-outline"
            title="No Candidate Inquiries Yet"
            description="When qualified students are shortlisted or matched to your open placement roles, their profiles appear here."
          />
        }
        renderItem={({ item }) => (
          <Card style={styles.appCard} variant="elevated">
            <View style={styles.appHeader}>
              <CandidateAvatar
                uri={(item as any).photo_url}
                name={item.student_name}
                size={42}
                borderRadius={12}
              />
              <View style={styles.infoCol}>
                <Text style={styles.studentName} numberOfLines={1}>
                  {item.student_name || 'Student Candidate'}
                </Text>
                <Text style={styles.studentCollege} numberOfLines={1}>
                  {item.college || 'Engineering Institute'} {item.degree ? `• ${item.degree}` : ''}
                </Text>
                <Text style={styles.roleApplied}>Matched Role: {item.role || 'Graduate Trainee'}</Text>
              </View>
              <Badge label="New Submission" variant="info" size="sm" />
            </View>

            {/* Application custom question answers if any */}
            {item.answers && Object.keys(item.answers).length > 0 && (
              <View style={styles.answersBox}>
                <Text style={styles.answersHeading}>Candidate Answers:</Text>
                {Object.entries(item.answers).map(([q, a], idx) => (
                  <View key={idx} style={styles.answerItem}>
                    <Text style={styles.questionText}>Q: {q}</Text>
                    <Text style={styles.answerText}>A: {String(a)}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.footerRow}>
              <Button
                title="View Profile"
                size="sm"
                variant="outline"
                onPress={() =>
                  navigation.navigate('Report', {
                    studentId: item.student_id,
                    candidate: {
                      id: item.student_id,
                      full_name: item.student_name,
                      college: item.college,
                      degree: item.degree,
                      photo_url: (item as any).photo_url,
                      resume_url: (item as any).resume_url,
                    },
                    isCompanyView: true,
                  })
                }
                icon={<Ionicons name="person-outline" size={14} color={colors.primary} />}
              />
              <Button
                title="Message"
                size="sm"
                variant="primary"
                onPress={() =>
                  navigation.navigate('Chat', {
                    targetId: item.student_id,
                    targetName: item.student_name,
                  })
                }
                icon={<Ionicons name="chatbubble-outline" size={14} color="#ffffff" />}
              />
            </View>
          </Card>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  listContent: {
    padding: 16,
    gap: 14,
  },
  appCard: {
    padding: 16,
  },
  appHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primaryMuted,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarInitial: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.primary,
  },
  infoCol: {
    flex: 1,
  },
  studentName: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  studentCollege: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  roleApplied: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 2,
  },
  answersBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    gap: 6,
  },
  answersHeading: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  answerItem: {
    gap: 2,
  },
  questionText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.text,
  },
  answerText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    gap: 10,
  },
});
