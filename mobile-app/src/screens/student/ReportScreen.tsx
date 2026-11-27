import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Share,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { Loader } from '../../components/Loader';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { apiCache } from '../../services/apiCache';
import { cleanPhotoUrl, getInitials } from '../../components/CandidateAvatar';

const DEFAULT_LMS_LINK = 'https://plantgreeninertia.com/lms';

export const ReportScreen: React.FC<{ navigation: any; route?: any }> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { user, role } = useAuth();

  const paramStudentId = route?.params?.studentId;
  const paramCandidate = route?.params?.candidate;
  const isCompanyView = Boolean(route?.params?.isCompanyView || paramStudentId || role === 'company');
  const studentId = paramStudentId || paramCandidate?.id || (!isCompanyView ? user?.id : null);

  const [reportData, setReportData] = useState<any>(
    paramCandidate ? { student: paramCandidate, passed: true } : null
  );
  const [loading, setLoading] = useState(!paramCandidate);
  const [photoError, setPhotoError] = useState(false);
  const [unlockingContact, setUnlockingContact] = useState(false);
  const [contactInfo, setContactInfo] = useState<{ mobile_number?: string; email?: string } | null>(
    paramCandidate?.mobile_number
      ? { mobile_number: paramCandidate.mobile_number, email: paramCandidate.email }
      : null
  );

  const mountTime = useRef(Date.now());

  useEffect(() => {
    if (__DEV__) {
      console.log('[Perf] ReportScreen first render:', Date.now() - mountTime.current, 'ms');
    }

    const fetchReport = async () => {
      try {
        const endpoint = isCompanyView
          ? `/api/company/student-report/${encodeURIComponent(studentId || '')}`
          : '/api/student/assessment/report';
        const res = await apiCache.get<any>(endpoint, {
          ttlMs: 5 * 60 * 1000,
          onBackgroundUpdate: (fresh) => {
            if (fresh) {
              setReportData(fresh);
              if (fresh.student?.mobile_number || fresh.student?.email) {
                setContactInfo({
                  mobile_number: fresh.student.mobile_number,
                  email: fresh.student.email,
                });
              }
            }
          },
        });
        if (res) {
          setReportData(res);
          if (res.student?.mobile_number || res.student?.email) {
            setContactInfo({
              mobile_number: res.student.mobile_number,
              email: res.student.email,
            });
          }
        }
        if (__DEV__) {
          console.log('[Perf] ReportScreen data ready:', Date.now() - mountTime.current, 'ms');
        }
      } catch (err: any) {
        console.warn('Report fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    if (studentId) {
      fetchReport();
    } else {
      setLoading(false);
    }
  }, [studentId, isCompanyView]);

  // Unified Student / Candidate Metadata
  const candidate = reportData?.student || paramCandidate || user || {};
  const candidateName = candidate.name || candidate.full_name || 'Verified Candidate';
  const candidateCollege = candidate.college || 'Registered University';
  const candidateDegree = candidate.degree || 'Degree Completed';
  const candidateAge = candidate.age ? `${candidate.age} yrs` : '';
  const photoUrl = candidate.photo_url || paramCandidate?.photo_url;
  const cleanedPhotoUrl = cleanPhotoUrl(photoUrl);

  useEffect(() => {
    setPhotoError(false);
  }, [cleanedPhotoUrl]);

  const resumeUrl = candidate.resume_url || paramCandidate?.resume_url;
  const domainName =
    reportData?.domain ||
    candidate.qualified_domain ||
    paramCandidate?.qualified_domain ||
    user?.qualified_domain ||
    'Software Engineering';

  const isEligible = Boolean(
    candidate.assessment_status === 'eligible' ||
    reportData?.passed ||
    reportData?.overall_passed
  );

  const r1Correct =
    reportData?.round1?.correct ??
    candidate.round1_correct ??
    (!isCompanyView ? user?.round1_correct : undefined);
  const r1Total =
    reportData?.round1?.total ??
    candidate.round1_total ??
    (!isCompanyView ? user?.round1_total : undefined);
  const hasR1 = typeof r1Correct === 'number' && typeof r1Total === 'number' && r1Total > 0;
  const r1Pct = hasR1 ? Math.round((r1Correct / r1Total) * 100) : null;

  const hasR2 = reportData?.round2 !== undefined || candidate.round2_correct !== undefined;
  const r2Passed = reportData?.round2?.passed ?? (candidate.round2_correct !== undefined ? candidate.round2_correct > 0 : false);

  // Handler: Open Real ATS Resume Document
  const handleOpenResume = async () => {
    if (resumeUrl) {
      try {
        await WebBrowser.openBrowserAsync(resumeUrl);
      } catch {
        try {
          await Linking.openURL(resumeUrl);
        } catch {
          showAlert('Error', 'Could not open resume document link.');
        }
      }
    } else {
      showAlert({
        title: 'Resume Not Uploaded',
        message: `${candidateName} has completed verified placement assessments on file, but has not attached a standalone PDF document yet. You can message them directly to request their resume.`,
        type: 'info',
        buttons: [
          { text: 'Close', style: 'cancel' },
          {
            text: 'Message Candidate',
            style: 'default',
            onPress: () =>
              navigation.navigate('Chat', {
                targetId: studentId,
                targetName: candidateName,
                subtitle: candidateCollege,
              }),
          },
        ],
      });
    }
  };

  // Handler: Unlock / View Contact
  const handleContactPress = async () => {
    if (contactInfo?.mobile_number) {
      showAlert({
        title: 'Verified Contact Details',
        message: `Candidate: ${candidateName}\nMobile: ${contactInfo.mobile_number}\nEmail: ${contactInfo.email || 'N/A'}\nCollege: ${candidateCollege}`,
        type: 'info',
      });
      return;
    }

    setUnlockingContact(true);
    try {
      const res = await api.post<{ message: string; mobile_number: string; email: string }>(
        '/api/company/unlock-contact',
        { student_id: studentId }
      );
      setContactInfo({ mobile_number: res.mobile_number, email: res.email });
      showAlert({
        title: 'Contact Details Unlocked',
        message: `Candidate: ${candidateName}\nMobile: ${res.mobile_number || 'N/A'}\nEmail: ${res.email || 'N/A'}`,
        type: 'success',
      });
    } catch (err: any) {
      showAlert('Error', err.message || 'Could not unlock contact details.');
    } finally {
      setUnlockingContact(false);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Candidate Profile - Plant Green Inertia Placement Portal\nCandidate: ${candidateName}\nCollege: ${candidateCollege}\nDomain: ${domainName}\nScore: ${r1Correct}/${r1Total} (${r1Pct}%)`,
      });
    } catch (err) {
      console.warn('Share error:', err);
    }
  };

  const handleOpenLms = async () => {
    try {
      await WebBrowser.openBrowserAsync(DEFAULT_LMS_LINK);
    } catch (err) {
      showAlert('Error', 'Could not open LMS portal.');
    }
  };

  // Parse skill tags
  const skillsList: string[] = (candidate.resume_skills || '')
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean);

  return (
    <View style={styles.screen}>
      <Header
        title={isCompanyView ? 'Candidate Profile' : 'Assessment Report'}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          <TouchableOpacity onPress={handleShare} style={styles.shareBtn}>
            <Ionicons name="share-outline" size={20} color="#ffffff" />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}>
        {/* 1. Hero Candidate Profile Card with BIG PHOTO */}
        <Card style={styles.heroCard} variant="elevated">
          <View style={styles.heroTopRow}>
            {/* Big Prominent Profile Photo */}
            <View style={styles.bigPhotoContainer}>
              <View style={styles.bigPhotoFallback}>
                <Text style={styles.bigPhotoInitial}>
                  {getInitials(candidateName)}
                </Text>
              </View>
              {cleanedPhotoUrl && !photoError ? (
                <ExpoImage
                  source={{ uri: cleanedPhotoUrl }}
                  style={[StyleSheet.absoluteFill, styles.bigPhoto]}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={150}
                  onError={() => setPhotoError(true)}
                />
              ) : null}
              {/* Verified Shield Badge Overlay */}
              <View style={styles.verifiedBadgeWrap}>
                <Ionicons name="checkmark-circle" size={26} color="#10b981" />
              </View>
            </View>

            {/* Candidate Identity Header */}
            <View style={styles.identityCol}>
              <View style={styles.domainBadge}>
                <Text style={styles.domainBadgeText}>{domainName}</Text>
              </View>

              <Text style={styles.candidateName} numberOfLines={2}>
                {candidateName}
              </Text>

              <View style={styles.collegeRow}>
                <Ionicons name="school-outline" size={14} color="#bbf7d0" style={{ marginRight: 5 }} />
                <Text style={styles.collegeText} numberOfLines={1}>
                  {candidateCollege}
                </Text>
              </View>

              <Text style={styles.degreeText}>
                {candidateDegree} {candidateAge ? `• ${candidateAge}` : ''}
              </Text>
            </View>
          </View>

          {/* Quick Stats Grid */}
          <View style={styles.scoreGrid}>
            <View style={styles.scoreItem}>
              <Text style={styles.scoreBig}>{hasR1 ? `${r1Pct}%` : '--'}</Text>
              <Text style={styles.scoreLabel}>Round 1 MCQ</Text>
            </View>

            <View style={styles.scoreItem}>
              <Text style={styles.scoreBig}>
                {hasR1 ? `${r1Correct} / ${r1Total}` : '--'}
              </Text>
              <Text style={styles.scoreLabel}>Score Cleared</Text>
            </View>

            <View style={styles.scoreItem}>
              <Text style={styles.scoreBig}>
                {hasR2 ? (r2Passed ? 'Cleared' : 'Pending') : (isEligible ? 'Cleared' : '--')}
              </Text>
              <Text style={styles.scoreLabel}>Round 2 Practical</Text>
            </View>
          </View>
        </Card>

        {/* 2. Primary Recruiter Action Buttons Bar */}
        {isCompanyView && (
          <View style={styles.actionsBar}>
            {/* Direct Open ATS Resume Button */}
            <TouchableOpacity
              style={[styles.actionBtn, styles.actionBtnResume]}
              activeOpacity={0.8}
              onPress={handleOpenResume}
            >
              <Ionicons name="document-text" size={17} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnResumeText}>View Resume (PDF)</Text>
            </TouchableOpacity>

            {/* Direct Message Candidate Button */}
            <TouchableOpacity
              style={[styles.actionBtn, styles.actionBtnMessage]}
              activeOpacity={0.8}
              onPress={() =>
                navigation.navigate('Chat', {
                  targetId: studentId,
                  targetName: candidateName,
                  subtitle: candidateCollege,
                })
              }
            >
              <Ionicons name="chatbubble-ellipses" size={17} color="#006c49" style={{ marginRight: 6 }} />
              <Text style={styles.actionBtnMessageText}>Message</Text>
            </TouchableOpacity>

            {/* Unlock / View Contact Button */}
            <TouchableOpacity
              style={[styles.actionBtn, styles.actionBtnContact]}
              activeOpacity={0.8}
              onPress={handleContactPress}
              disabled={unlockingContact}
            >
              {unlockingContact ? (
                <ActivityIndicator size="small" color="#1e293b" />
              ) : (
                <>
                  <Ionicons
                    name={contactInfo?.mobile_number ? 'call' : 'lock-open-outline'}
                    size={16}
                    color="#1e293b"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.actionBtnContactText}>
                    {contactInfo?.mobile_number ? 'Contact' : 'Unlock'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}

        {/* 3. Status Verification Banner */}
        <View style={[styles.statusBanner, isEligible ? styles.statusEligible : styles.statusReview]}>
          <Ionicons
            name={isEligible ? 'shield-checkmark' : 'alert-circle'}
            size={22}
            color={isEligible ? '#15803d' : '#854d0e'}
          />
          <View style={styles.statusTextCol}>
            <Text style={[styles.statusTitle, isEligible ? { color: '#15803d' } : { color: '#854d0e' }]}>
              {isEligible ? 'Corporate Placement Verified' : 'Practice Recommended'}
            </Text>
            <Text style={styles.statusDesc}>
              {isEligible
                ? `${candidateName} has satisfied all proctored technical benchmarks and is pre-screened for corporate hiring drives.`
                : 'Review the areas below to prepare for the technical retake.'}
            </Text>
          </View>
        </View>

        {/* 4. Professional Summary / Bio Card */}
        {candidate.resume_summary ? (
          <Card style={styles.detailCard}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="person-circle-outline" size={18} color="#006c49" style={{ marginRight: 6 }} />
              <Text style={styles.cardHeading}>Professional Summary</Text>
            </View>
            <Text style={styles.bioText}>{candidate.resume_summary}</Text>
          </Card>
        ) : null}

        {/* 5. Key Technical Skills */}
        {skillsList.length > 0 && (
          <Card style={styles.detailCard}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="code-slash-outline" size={18} color="#006c49" style={{ marginRight: 6 }} />
              <Text style={styles.cardHeading}>Verified Technical Competencies</Text>
            </View>
            <View style={styles.skillsChipsWrap}>
              {skillsList.map((skill: string, index: number) => (
                <View key={index} style={styles.skillChip}>
                  <Text style={styles.skillChipText}>{skill}</Text>
                </View>
              ))}
            </View>
          </Card>
        )}

        {/* 6. Academic & Professional Details Card */}
        <Card style={styles.detailCard}>
          <View style={styles.cardHeaderRow}>
            <Ionicons name="briefcase-outline" size={18} color="#006c49" style={{ marginRight: 6 }} />
            <Text style={styles.cardHeading}>Career & Academic Profile</Text>
          </View>

          <View style={styles.profileDetailsGrid}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Registered Institution</Text>
              <Text style={styles.detailValue}>{candidateCollege}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Degree Completed</Text>
              <Text style={styles.detailValue}>{candidateDegree}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Industry Experience</Text>
              <Text style={styles.detailValue}>
                {candidate.experience_years ? `${candidate.experience_years} years` : 'Fresher (0 years)'}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Employment Availability</Text>
              <Text style={styles.detailValue}>{candidate.employment_type || 'Full-Time (Immediate)'}</Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Compensation Expectation</Text>
              <Text style={styles.detailValue}>
                {candidate.salary_expectation || 'Standard Placement Package'}
              </Text>
            </View>
          </View>
        </Card>

        {/* 7. Domain Competency Breakdown (Only displayed if API provides breakdown data) */}
        {reportData?.breakdown && Array.isArray(reportData.breakdown) && reportData.breakdown.length > 0 ? (
          <Card style={styles.breakdownCard}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="bar-chart-outline" size={18} color="#006c49" style={{ marginRight: 6 }} />
              <Text style={styles.cardHeading}>Assessment Score Breakdown</Text>
            </View>
            <Text style={styles.cardSub}>Performance verified across proctored examination sections:</Text>

            <View style={styles.skillsList}>
              {reportData.breakdown.map((item: any, idx: number) => (
                <View key={idx} style={styles.skillRow}>
                  <View style={styles.skillInfo}>
                    <Text style={styles.skillName}>{item.name || item.topic || `Section ${idx + 1}`}</Text>
                    <Text style={styles.skillPercent}>{item.score ?? item.percentage ?? '--'}%</Text>
                  </View>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, item.percentage ?? item.score ?? 0))}%` }]} />
                  </View>
                </View>
              ))}
            </View>
          </Card>
        ) : null}

        {/* 8. Resume Footer Action Card */}
        <Card style={styles.resumeFooterCard}>
          <View style={styles.resumeFooterIconCircle}>
            <Ionicons name="document-attach" size={24} color="#006c49" />
          </View>
          <View style={styles.resumeFooterTextCol}>
            <Text style={styles.resumeFooterTitle}>Verified ATS Resume PDF</Text>
            <Text style={styles.resumeFooterDesc}>
              {resumeUrl
                ? 'Official 1-page placement resume verified against academic and assessment credentials.'
                : 'No standalone resume attached yet. Tap below to coordinate with the candidate.'}
            </Text>
          </View>
          <Button
            title={resumeUrl ? 'Open Resume' : 'Request Resume'}
            size="sm"
            variant="primary"
            onPress={handleOpenResume}
            icon={<Ionicons name="open-outline" size={16} color="#ffffff" />}
          />
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  shareBtn: {
    padding: 6,
  },
  content: {
    padding: 16,
    gap: 16,
  },

  /* 1. Hero Card & Big Photo */
  heroCard: {
    backgroundColor: '#003b1b',
    padding: 20,
    borderRadius: 20,
    borderWidth: 0,
    shadowColor: '#003b1b',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
  },
  bigPhotoContainer: {
    position: 'relative',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: '#4ade80',
    backgroundColor: '#ffffff',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  bigPhoto: {
    width: '100%',
    height: '100%',
    borderRadius: 45,
  },
  bigPhotoFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 45,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigPhotoInitial: {
    fontSize: 38,
    fontWeight: '900',
    color: '#006c49',
  },
  verifiedBadgeWrap: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 1,
  },
  identityCol: {
    flex: 1,
  },
  domainBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 6,
  },
  domainBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#bbf7d0',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  candidateName: {
    fontSize: 20,
    fontWeight: '900',
    color: '#ffffff',
    marginBottom: 4,
    lineHeight: 26,
  },
  collegeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  collegeText: {
    fontSize: 13,
    color: '#e2e8f0',
    fontWeight: '600',
    flex: 1,
  },
  degreeText: {
    fontSize: 12,
    color: '#94a3b8',
    fontWeight: '500',
  },

  /* Score Grid */
  scoreGrid: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    padding: 12,
    justifyContent: 'space-between',
  },
  scoreItem: {
    flex: 1,
    alignItems: 'center',
  },
  scoreBig: {
    fontSize: 18,
    fontWeight: '900',
    color: '#ffffff',
    marginBottom: 2,
  },
  scoreLabel: {
    fontSize: 10.5,
    color: '#bbf7d0',
    fontWeight: '600',
  },

  /* 2. Actions Bar */
  actionsBar: {
    flexDirection: 'row',
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  actionBtnResume: {
    backgroundColor: '#006c49',
    flex: 1.3,
    shadowColor: '#006c49',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  actionBtnResumeText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#ffffff',
  },
  actionBtnMessage: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1.5,
    borderColor: '#a7f3d0',
  },
  actionBtnMessageText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#006c49',
  },
  actionBtnContact: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  actionBtnContactText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },

  /* 3. Status Banner */
  statusBanner: {
    flexDirection: 'row',
    padding: 14,
    borderRadius: 14,
    alignItems: 'center',
    gap: 12,
  },
  statusEligible: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  statusReview: {
    backgroundColor: '#fefce8',
    borderWidth: 1,
    borderColor: '#fef08a',
  },
  statusTextCol: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 2,
  },
  statusDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 16,
  },

  /* 4, 5, 6. Detail Cards */
  detailCard: {
    backgroundColor: '#ffffff',
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  bioText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#334155',
  },
  skillsChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  skillChip: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
  },
  skillChipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#065f46',
  },
  profileDetailsGrid: {
    gap: 10,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  detailLabel: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '700',
    textAlign: 'right',
    flex: 1,
    marginLeft: 12,
  },

  /* Breakdown Card */
  breakdownCard: {
    backgroundColor: '#ffffff',
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardSub: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: 14,
  },
  skillsList: {
    gap: 12,
  },
  skillRow: {
    gap: 4,
  },
  skillInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  skillName: {
    fontSize: 13,
    color: colors.text,
    fontWeight: '600',
  },
  skillPercent: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  progressBar: {
    height: 7,
    backgroundColor: '#e2e8f0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#006c49',
    borderRadius: 4,
  },

  /* Resume Footer Card */
  resumeFooterCard: {
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  resumeFooterIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeFooterTextCol: {
    flex: 1,
  },
  resumeFooterTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    marginBottom: 2,
  },
  resumeFooterDesc: {
    fontSize: 11.5,
    color: colors.textSecondary,
    lineHeight: 15,
  },
});
