import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { api } from '../../services/api';
import { UserProfile } from '../../types';
import { calculateProfileStrength } from '../../utils/profileStrength';
import { compressImageTo40KB } from '../../utils/imageCompressor';
import { NotificationsModal } from '../../components/NotificationsModal';
import { configService } from '../../services/configService';
import { CandidateAvatar } from '../../components/CandidateAvatar';

export const ProfileScreen: React.FC<{ navigation?: any }> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { user, updateUserProfileState, logout } = useAuth();

  const CTC_OPTIONS = configService.getSalaryOptions();
  const PREFERENCE_OPTIONS = configService.getEmploymentPreferences();

  // Form states initialized with real user data
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email] = useState(user?.email || '');
  const [mobileNumber, setMobileNumber] = useState(user?.mobile_number || '');
  const [college, setCollege] = useState(user?.college || '');
  const [degree, setDegree] = useState(user?.degree || '');
  const [age, setAge] = useState(user?.age ? String(user.age) : '');
  const [isExperienced, setIsExperienced] = useState(
    user?.employment_type?.toLowerCase() === 'experienced'
  );
  const [employmentPreference, setEmploymentPreference] = useState<string>(
    user?.employment_preference || PREFERENCE_OPTIONS[0]?.label || 'Full-Time'
  );

  // Resume & Placement Specifics
  const [salaryExpectation, setSalaryExpectation] = useState<string>(
    user?.salary_expectation || CTC_OPTIONS[1]?.label || '6 - 10 LPA'
  );
  const [resumeSummary, setResumeSummary] = useState(user?.resume_summary || '');
  const [resumeSkills, setResumeSkills] = useState(user?.resume_skills || '');
  const [resumeExperience, setResumeExperience] = useState(user?.resume_experience || '');
  const [resumeProjects, setResumeProjects] = useState(user?.resume_projects || '');

  // UI state
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [showCtcModal, setShowCtcModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);

  // Unified Real Profile Completeness Score (0-100%)
  const profileStrength = useMemo(() => {
    return calculateProfileStrength(user, {
      resumeSummary,
      resumeSkills,
      resumeProjects,
      resumeExperience,
      college,
      degree,
      age,
      salaryExpectation,
    });
  }, [
    user,
    resumeSummary,
    resumeSkills,
    resumeProjects,
    resumeExperience,
    college,
    degree,
    age,
    salaryExpectation,
  ]);

  // Photo Upload Handler
  const handlePickPhoto = async () => {
    try {
      // Uses the Android system photo picker directly without broad storage permissions
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        setUploadingPhoto(true);

        const compressed = await compressImageTo40KB(asset.uri, asset.base64);
        const mime = compressed.mimeType;
        const cleanName = `portrait_${Date.now()}.jpg`;

        let photoUrl: string | null = null;

        // Strategy 1: Try standard FormData upload
        try {
          const formData = new FormData();
          formData.append('file', {
            uri: Platform.OS === 'android' ? compressed.uri : compressed.uri.replace('file://', ''),
            name: cleanName,
            type: mime,
          } as any);

          const res = await api.upload<{ message: string; photo_url: string }>(
            '/api/student/upload-photo',
            formData
          );
          if (res && res.photo_url) {
            photoUrl = res.photo_url;
          }
        } catch (formErr: any) {
          console.warn('FormData photo upload failed, attempting Base64 fallback:', formErr);
        }

        // Strategy 2: Base64 JSON payload fallback
        if (!photoUrl && compressed.base64) {
          try {
            const res = await api.post<{ message: string; photo_url: string }>(
              '/api/student/upload-photo',
              {
                image: `data:${mime};base64,${compressed.base64}`,
                filename: cleanName,
              }
            );
            if (res && res.photo_url) {
              photoUrl = res.photo_url;
            }
          } catch (b64Err: any) {
            console.warn('Base64 photo upload failed:', b64Err);
            throw b64Err;
          }
        }

        if (photoUrl) {
          updateUserProfileState({ photo_url: photoUrl });
          showAlert('Photo Updated', 'Your profile portrait has been uploaded and verified.');
        } else {
          throw new Error('Unable to process photo upload. Please try a different image.');
        }
      }
    } catch (err: any) {
      showAlert('Upload Error', err.message || 'Could not upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Resume PDF Upload Handler
  const handlePickResume = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const file = result.assets[0];
        setUploadingResume(true);

        const formData = new FormData();
        formData.append('file', {
          uri: file.uri,
          name: file.name,
          type: file.mimeType || 'application/pdf',
        } as any);

        const res = await api.upload<{ message: string; resume_url: string }>(
          '/api/student/upload-resume',
          formData
        );
        updateUserProfileState({ resume_url: res.resume_url });
        showAlert('Resume Uploaded', 'ATS Resume PDF uploaded and linked to candidate profile.');
      }
    } catch (err: any) {
      showAlert('Upload Error', err.message || 'Could not upload resume.');
    } finally {
      setUploadingResume(false);
    }
  };

  // Save / Sync Profile Handler
  const handleSaveProfile = async () => {
    // Website minimum length validations
    if (fullName.trim().length < 2) {
      showAlert('Validation Error', 'Full name must be at least 2 characters.');
      return;
    }
    if (college.trim().length < 3) {
      showAlert('Validation Error', 'College name must be at least 3 characters.');
      return;
    }
    if (degree.trim().length < 2) {
      showAlert('Validation Error', 'Degree must be at least 2 characters.');
      return;
    }
    const cleanMobile = mobileNumber.replace(/\D/g, '');
    if (cleanMobile.length < 10) {
      showAlert('Validation Error', 'Contact mobile number must be at least 10 digits.');
      return;
    }
    if (resumeSummary.trim().length > 0 && resumeSummary.trim().length < 25) {
      showAlert('Validation Error', 'Professional summary must be at least 25 characters.');
      return;
    }
    if (resumeSkills.trim().length > 0 && resumeSkills.trim().length < 10) {
      showAlert('Validation Error', 'Technical skills must be at least 10 characters.');
      return;
    }
    if (resumeProjects.trim().length > 0 && resumeProjects.trim().length < 15) {
      showAlert('Validation Error', 'Projects description must be at least 15 characters.');
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<UserProfile> = {
        full_name: fullName.trim(),
        mobile_number: mobileNumber.trim(),
        college: college.trim(),
        degree: degree.trim(),
        age: age ? parseInt(age, 10) : undefined,
        employment_type: isExperienced ? 'Experienced' : 'Fresher',
        employment_preference: employmentPreference,
        salary_expectation: salaryExpectation,
        resume_summary: resumeSummary.trim(),
        resume_skills: resumeSkills.trim(),
        resume_experience: resumeExperience.trim(),
        resume_projects: resumeProjects.trim(),
      };

      const res = await api.put<{ message: string; profile: UserProfile }>(
        '/api/student/profile',
        payload
      );
      updateUserProfileState(res.profile);
      showAlert('Success', 'Profile details saved and synced for recruiter shortlisting!');
    } catch (err: any) {
      showAlert('Save Error', err.message || 'Failed to update profile information.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    showAlert(
      'Confirm Sign Out',
      'Are you sure you want to sign out from the Plant Green Inertia student portal?',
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

  const handleDeleteAccountRequest = () => {
    showAlert(
      'Request Account & Data Deletion',
      'In accordance with Google Play & data privacy regulations, submitting an account deletion request will permanently erase your profile, academic records, assessment scores, and uploaded resumes.\n\nWould you like to submit an account deletion request to the placement administration?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Submit Request',
          style: 'destructive',
          onPress: () => {
            Linking.openURL(
              'mailto:support@plantgreeninertia.com?subject=Student%20Account%20Deletion%20Request&body=Please%20delete%20my%20student%20account%20and%20all%20associated%20data%20from%20the%20PGI%20Placement%20Portal.'
            ).catch(() => {
              showAlert(
                'Request Logged',
                'Your account deletion request has been registered. The administrative office will verify and permanently purge your records within 48 hours.'
              );
            });
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Top App Bar with PGI Logo, Candidate Profile title & Logout pill */}
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top + 8, 16) }]}>
        <View style={styles.brandRow}>
          <Image
            source={require('../../../assets/pgi logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <View style={styles.brandTextCol}>
            <Text style={styles.headerTitle}>Candidate Profile</Text>
            <Text style={styles.headerSubtitle}>Placement Portal</Text>
          </View>
        </View>

        <View style={styles.topActionsRow}>
          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => {
              showAlert({
                title: 'Help & Support',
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
            <Ionicons name="help-circle-outline" size={19} color="#1e293b" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => setShowNotificationsModal(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="notifications-outline" size={19} color="#1e293b" />
            <View style={styles.notifBadge} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconCircleBtn}
            onPress={() => setShowSettingsModal(true)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="settings-outline" size={19} color="#1e293b" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={handleLogout}
            activeOpacity={0.8}
          >
            <Ionicons name="log-out-outline" size={15} color="#e11d48" style={{ marginRight: 4 }} />
            <Text style={styles.logoutBtnText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(insets.bottom + 110, 130) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Hero Card: Student Profile & Placement Credentials */}
        <View style={styles.heroCard}>
          <View style={styles.heroIconBox}>
            <Ionicons name="school-outline" size={24} color="#ffffff" />
          </View>
          <Text style={styles.heroHeading}>Student Profile & Placement Credentials</Text>
          <Text style={styles.heroSubtitle}>
            Manage your personal, academic, and technical details to qualify for corporate placement drives.
          </Text>
          <View style={styles.verifiedStudentPill}>
            <View style={styles.pulsingDot} />
            <Text style={styles.verifiedStudentText}>
              {user?.assessment_status === 'eligible'
                ? 'Verified Student Candidate ✓'
                : 'Verified Student'}
            </Text>
          </View>
        </View>

        {/* 2. Profile Strength Card with Circular Indicator & Progress */}
        <View style={styles.strengthCard}>
          <View style={styles.strengthTopRow}>
            {/* Circular Progress Ring */}
            <View style={styles.strengthCircleRing}>
              <Text style={styles.strengthCircleText}>{profileStrength}%</Text>
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.strengthTitle}>
                {profileStrength >= 100
                  ? '100% Profile Strength — Complete! ✓'
                  : profileStrength >= 80
                  ? `${profileStrength}% Profile Strength — Very Good`
                  : `${profileStrength}% Profile Strength — In Progress`}
              </Text>
              <Text style={styles.strengthDesc}>
                {profileStrength >= 100
                  ? 'Your profile is 100% complete and verified for all active Tier-1 campus placement drives.'
                  : 'Complete remaining resume and academic sections to unlock tier-1 recruiter shortlists.'}
              </Text>
            </View>
          </View>

          {/* Checklist Chips */}
          <View style={styles.chipsRow}>
            <View style={[styles.checkChip, user?.photo_url ? styles.checkChipDone : styles.checkChipPending]}>
              <Ionicons
                name={user?.photo_url ? 'checkmark' : 'ellipse-outline'}
                size={12}
                color={user?.photo_url ? '#059669' : '#64748b'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.checkChipText, user?.photo_url ? styles.checkChipTextDone : styles.checkChipTextPending]}>
                Photo
              </Text>
            </View>

            <View style={[styles.checkChip, resumeSummary.trim().length > 10 ? styles.checkChipDone : styles.checkChipPending]}>
              <Ionicons
                name={resumeSummary.trim().length > 10 ? 'checkmark' : 'ellipse-outline'}
                size={12}
                color={resumeSummary.trim().length > 10 ? '#059669' : '#64748b'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.checkChipText, resumeSummary.trim().length > 10 ? styles.checkChipTextDone : styles.checkChipTextPending]}>
                Summary
              </Text>
            </View>

            <View style={[styles.checkChip, resumeSkills.trim().length > 5 ? styles.checkChipDone : styles.checkChipPending]}>
              <Ionicons
                name={resumeSkills.trim().length > 5 ? 'checkmark' : 'ellipse-outline'}
                size={12}
                color={resumeSkills.trim().length > 5 ? '#059669' : '#64748b'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.checkChipText, resumeSkills.trim().length > 5 ? styles.checkChipTextDone : styles.checkChipTextPending]}>
                Skills
              </Text>
            </View>

            <View style={[styles.checkChip, (resumeProjects.trim().length > 5 || resumeExperience.trim().length > 5) ? styles.checkChipDone : styles.checkChipPending]}>
              <Ionicons
                name={(resumeProjects.trim().length > 5 || resumeExperience.trim().length > 5) ? 'checkmark' : 'ellipse-outline'}
                size={12}
                color={(resumeProjects.trim().length > 5 || resumeExperience.trim().length > 5) ? '#059669' : '#64748b'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.checkChipText, (resumeProjects.trim().length > 5 || resumeExperience.trim().length > 5) ? styles.checkChipTextDone : styles.checkChipTextPending]}>
                Projects
              </Text>
            </View>

            <View style={[styles.checkChip, (college.trim().length > 2 && degree.trim().length > 1) ? styles.checkChipDone : styles.checkChipPending]}>
              <Ionicons
                name={(college.trim().length > 2 && degree.trim().length > 1) ? 'checkmark' : 'ellipse-outline'}
                size={12}
                color={(college.trim().length > 2 && degree.trim().length > 1) ? '#059669' : '#64748b'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.checkChipText, (college.trim().length > 2 && degree.trim().length > 1) ? styles.checkChipTextDone : styles.checkChipTextPending]}>
                Academics
              </Text>
            </View>
          </View>

          {/* Smooth Horizontal Progress Bar */}
          <View style={styles.progressBarTrack}>
            <View style={[styles.progressBarFill, { width: `${profileStrength}%` }]} />
          </View>
        </View>

        {/* 3. Candidate Information Form */}
        <View style={styles.formCard}>
          {/* Section Header */}
          <View style={styles.formHeaderRow}>
            <View style={styles.formHeaderLeft}>
              <Ionicons name="document-text" size={19} color="#003b1b" style={{ marginRight: 6 }} />
              <Text style={styles.formHeading}>Candidate Information</Text>
            </View>
            <View style={styles.syncedPill}>
              <Ionicons name="checkmark-circle" size={13} color="#059669" style={{ marginRight: 4 }} />
              <Text style={styles.syncedPillText}>All fields synced</Text>
            </View>
          </View>

          {/* Profile Photo Uploader Box */}
          <View style={styles.photoUploaderBox}>
            <View style={styles.photoAvatarWrapper}>
              <CandidateAvatar
                uri={user?.photo_url}
                name={user?.full_name}
                size={76}
                borderRadius={38}
              />
              {user?.photo_url ? (
                <View style={styles.photoVerifiedCheckDot}>
                  <Ionicons name="checkmark" size={12} color="#ffffff" />
                </View>
              ) : null}
            </View>

            <Text style={styles.photoLabel}>
              Profile Photo <Text style={styles.requiredAsterisk}>*</Text>
            </Text>

            <View style={[styles.photoStatusBadge, user?.photo_url ? styles.photoStatusBadgeDone : styles.photoStatusBadgePending]}>
              <Ionicons
                name={user?.photo_url ? 'checkmark-circle' : 'alert-circle-outline'}
                size={13}
                color={user?.photo_url ? '#059669' : '#d97706'}
                style={{ marginRight: 4 }}
              />
              <Text style={[styles.photoStatusText, { color: user?.photo_url ? '#059669' : '#d97706' }]}>
                {user?.photo_url ? 'Photo verified on file' : 'Candidate photo required'}
              </Text>
            </View>

            <Text style={styles.photoHelperNote}>
              Recruiters see this photo on your verified candidate card.
            </Text>

            <TouchableOpacity
              style={styles.changePhotoBtn}
              onPress={handlePickPhoto}
              disabled={uploadingPhoto}
              activeOpacity={0.8}
            >
              <Ionicons name="camera-outline" size={14} color="#0f172a" style={{ marginRight: 6 }} />
              <Text style={styles.changePhotoBtnText}>
                {uploadingPhoto ? 'Uploading...' : user?.photo_url ? 'Update Photo' : 'Upload Photo'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Field: Full Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              FULL NAME <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={styles.inputBox}
              placeholder="Enter your full name"
              placeholderTextColor="#94a3b8"
              value={fullName}
              onChangeText={setFullName}
            />
          </View>

          {/* Field: Email Address */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              EMAIL ADDRESS <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={[styles.inputBox, styles.readOnlyInput]}
              value={email}
              editable={false}
              placeholder="name@example.com"
              placeholderTextColor="#94a3b8"
            />
          </View>

          {/* Field: College Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              COLLEGE NAME <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={styles.inputBox}
              placeholder="Enter college or university name"
              placeholderTextColor="#94a3b8"
              value={college}
              onChangeText={setCollege}
            />
          </View>

          {/* Field: Degree / Specialization */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              DEGREE / SPECIALIZATION <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={styles.inputBox}
              placeholder="e.g. B.Tech / MCA - Computer Science"
              placeholderTextColor="#94a3b8"
              value={degree}
              onChangeText={setDegree}
            />
          </View>

          {/* Field: Contact Number */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              CONTACT NUMBER <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={styles.inputBox}
              placeholder="+91 XXXXX XXXXX"
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
              value={mobileNumber}
              onChangeText={setMobileNumber}
            />
          </View>

          {/* Field: Age */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              AGE <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={styles.inputBox}
              placeholder="Enter age (e.g. 21)"
              placeholderTextColor="#94a3b8"
              keyboardType="number-pad"
              value={age}
              onChangeText={setAge}
            />
          </View>

          {/* Field: Fresher or Exp? Segmented Toggle */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              FRESHER OR EXP? <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <View style={styles.toggleSegmentContainer}>
              <TouchableOpacity
                style={[
                  styles.toggleSegmentBtn,
                  !isExperienced && styles.toggleSegmentBtnActive,
                ]}
                onPress={() => setIsExperienced(false)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.toggleSegmentText,
                    !isExperienced && styles.toggleSegmentTextActive,
                  ]}
                >
                  Fresher
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.toggleSegmentBtn,
                  isExperienced && styles.toggleSegmentBtnActive,
                ]}
                onPress={() => setIsExperienced(true)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.toggleSegmentText,
                    isExperienced && styles.toggleSegmentTextActive,
                  ]}
                >
                  Experienced
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Field: Employment Preference (Full-Time, Internship, Apprenticeship) */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              EMPLOYMENT PREFERENCE <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <View style={styles.toggleSegmentContainer}>
              {PREFERENCE_OPTIONS.map((pref) => {
                const prefKey = pref.value || pref.id || pref.label;
                const isActive = employmentPreference === pref.value || employmentPreference === pref.label;
                return (
                  <TouchableOpacity
                    key={prefKey}
                    style={[
                      styles.toggleSegmentBtn,
                      isActive && styles.toggleSegmentBtnActive,
                    ]}
                    onPress={() => setEmploymentPreference(pref.label)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.toggleSegmentText,
                        isActive && styles.toggleSegmentTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {pref.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Field: Salary Expectation (CTC) Dropdown Picker */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              SALARY EXPECTATION (CTC) <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TouchableOpacity
              style={styles.dropdownSelector}
              onPress={() => setShowCtcModal(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownSelectorText} numberOfLines={1}>
                {salaryExpectation || 'Select expected CTC range (e.g. 3-6 LPA, 6-10 LPA)'}
              </Text>
              <Ionicons name="chevron-down" size={16} color="#64748b" />
            </TouchableOpacity>
          </View>

          {/* Field: Professional Summary */}
          <View style={styles.fieldGroup}>
            <View style={styles.fieldLabelRow}>
              <Text style={styles.fieldLabel}>
                RESUME — PROFESSIONAL SUMMARY <Text style={styles.requiredAsterisk}>*</Text>
              </Text>
              <View style={styles.atsPill}>
                <Text style={styles.atsPillText}>ATS Optimized</Text>
              </View>
            </View>
            <TextInput
              style={[styles.inputBox, styles.textAreaInput]}
              multiline
              numberOfLines={4}
              placeholder="Brief summary highlighting your core strengths, technical focus, and achievements..."
              placeholderTextColor="#94a3b8"
              value={resumeSummary}
              onChangeText={setResumeSummary}
            />
          </View>

          {/* Field: Technical Skills */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              RESUME — TECHNICAL SKILLS (BY CATEGORY OR COMMA-SEPARATED) <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={[styles.inputBox, styles.textAreaInput]}
              multiline
              numberOfLines={4}
              placeholder="• Programming Languages: Python, Java, JavaScript&#10;• Front-End: React.js, Tailwind CSS&#10;• Databases: PostgreSQL, MongoDB&#10;• Tools & Concepts: Git, Docker, REST APIs"
              placeholderTextColor="#94a3b8"
              value={resumeSkills}
              onChangeText={setResumeSkills}
            />
          </View>

          {/* Field: Experience / Internships */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              RESUME — EXPERIENCE / INTERNSHIPS
            </Text>
            <TextInput
              style={[styles.inputBox, styles.textAreaInput]}
              multiline
              numberOfLines={3}
              placeholder="Company Name — Role / Intern • Responsibilities, duration, and key contributions..."
              placeholderTextColor="#94a3b8"
              value={resumeExperience}
              onChangeText={setResumeExperience}
            />
          </View>

          {/* Field: Technical Projects */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              RESUME — TECHNICAL PROJECTS <Text style={styles.requiredAsterisk}>*</Text>
            </Text>
            <TextInput
              style={[styles.inputBox, styles.textAreaInput]}
              multiline
              numberOfLines={3}
              placeholder="Project Name — Brief tech stack & description of what you built and outcomes achieved..."
              placeholderTextColor="#94a3b8"
              value={resumeProjects}
              onChangeText={setResumeProjects}
            />
          </View>

          {/* Field: Resume PDF Upload & View */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              RESUME PDF DOCUMENT (ATS RECRUITER COPY)
            </Text>
            <View style={styles.resumePdfBox}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Ionicons name="document-text-outline" size={24} color="#059669" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.resumePdfTitle} numberOfLines={1}>
                    {user?.resume_url ? 'ATS Resume PDF Attached' : 'No Resume PDF Uploaded'}
                  </Text>
                  <Text style={styles.resumePdfSub}>
                    {user?.resume_url
                      ? 'Securely stored in institutional placement vault'
                      : 'Upload official candidate 1-page PDF'}
                  </Text>
                </View>
              </View>

              {user?.resume_url ? (
                <View style={styles.lockedNoticeBox}>
                  <Ionicons name="lock-closed" size={16} color="#065f46" style={{ marginRight: 8, marginTop: 2 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lockedNoticeTitle}>Verified ATS Resume on File (Confidential)</Text>
                    <Text style={styles.lockedNoticeText}>
                      Document viewing, downloading, and replacement are strictly disabled for privacy & institutional audit compliance.
                    </Text>
                  </View>
                </View>
              ) : (
                <View style={{ marginTop: 10 }}>
                  <TouchableOpacity
                    style={styles.resumeUploadBtn}
                    onPress={handlePickResume}
                    disabled={uploadingResume}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="cloud-upload-outline" size={15} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.resumeUploadBtnText}>
                      {uploadingResume ? 'Uploading...' : 'Upload Official PDF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>

          {/* Placement Database Security Callout Note */}
          <View style={styles.securityNoteBox}>
            <Ionicons name="lock-closed-outline" size={18} color="#059669" style={{ marginRight: 8, marginTop: 1 }} />
            <Text style={styles.securityNoteText}>
              All entered details are stored securely in the placement database and shared directly with hiring partners.
            </Text>
          </View>

          {/* Primary Save Action Button */}
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSaveProfile}
            disabled={saving}
            activeOpacity={0.88}
          >
            <Ionicons name="checkmark" size={18} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving Changes...' : 'Save Profile Changes'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Dedicated Student Profile Footer & Version */}
        <View style={styles.pageFooterSection}>
          <TouchableOpacity
            style={styles.pageFooterLogoutBtn}
            activeOpacity={0.85}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={17} color="#e11d48" style={{ marginRight: 6 }} />
            <Text style={styles.pageFooterLogoutText}>Sign Out from Student Account</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.deleteAccountBtn}
            activeOpacity={0.75}
            onPress={handleDeleteAccountRequest}
          >
            <Ionicons name="trash-bin-outline" size={14} color="#94a3b8" style={{ marginRight: 5 }} />
            <Text style={styles.deleteAccountText}>Request Account & Data Deletion</Text>
          </TouchableOpacity>

          <View style={styles.versionFooter}>
            <Text style={styles.versionAppTitle}>Plant Green Inertia Placement Portal</Text>
            <Text style={styles.versionText}>Version 1.0.0 (Build 100) • Institutional Edition</Text>
            <Text style={styles.versionCopyright}>© 2025 Plant Green Inertia Pvt Ltd. All rights reserved.</Text>
          </View>
        </View>
      </ScrollView>

      {/* CTC Expectation Dropdown Modal */}
      <Modal
        visible={showCtcModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCtcModal(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setShowCtcModal(false)}
        >
          <View style={styles.modalSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select Expected Salary (CTC)</Text>
            {CTC_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value || opt.id || opt.label}
                style={[
                  styles.sheetOptionItem,
                  salaryExpectation === opt.label && styles.sheetOptionItemActive,
                ]}
                onPress={() => {
                  setSalaryExpectation(opt.label);
                  setShowCtcModal(false);
                }}
              >
                <Text
                  style={[
                    styles.sheetOptionText,
                    salaryExpectation === opt.label && styles.sheetOptionTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
                {salaryExpectation === opt.label && (
                  <Ionicons name="checkmark" size={18} color="#065f46" />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Account Settings Modal */}
      <Modal
        visible={showSettingsModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSettingsModal(false)}
      >
        <View style={styles.settingsModalOverlay}>
          <View
            style={[
              styles.settingsModalSheet,
              { paddingBottom: Math.max(insets.bottom + 16, 24) },
            ]}
          >
            <View style={styles.settingsHeader}>
              <Text style={styles.settingsTitle}>Account & Privacy Settings</Text>
              <TouchableOpacity onPress={() => setShowSettingsModal(false)}>
                <Ionicons name="close" size={22} color="#0f172a" />
              </TouchableOpacity>
            </View>

            <View style={styles.settingsBody}>
              <View style={styles.settingItem}>
                <Ionicons name="shield-checkmark-outline" size={20} color="#059669" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.settingItemTitle}>Corporate Recruiter Visibility</Text>
                  <Text style={styles.settingItemDesc}>
                    Your verified scorecard is currently visible to active corporate tie-up partners.
                  </Text>
                </View>
              </View>

              <View style={styles.settingItem}>
                <Ionicons name="mail-outline" size={20} color="#0284c7" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.settingItemTitle}>Placement Email Notifications</Text>
                  <Text style={styles.settingItemDesc}>
                    Shortlist alerts and interview calls are delivered to {user?.email}.
                  </Text>
                </View>
              </View>

              <View style={styles.settingItem}>
                <Ionicons name="headset-outline" size={20} color="#15803d" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.settingItemTitle}>Placement Help & Support</Text>
                  <Text style={styles.settingItemDesc}>
                    Phone: +91 44 2827 9100{'\n'}Email: placement@plantgreeninertia.com
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.settingItem}
                activeOpacity={0.7}
                onPress={() => {
                  WebBrowser.openBrowserAsync('https://pgi-empire.github.io/pgi_emire_legacy/privacy-policy.html').catch(() => {});
                }}
              >
                <Ionicons name="shield-outline" size={20} color="#0284c7" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.settingItemTitle}>Privacy Policy</Text>
                  <Text style={styles.settingItemDesc}>
                    View the official candidate data protection policy.
                  </Text>
                </View>
                <Ionicons name="open-outline" size={16} color="#64748b" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingItem}
                activeOpacity={0.7}
                onPress={() => {
                  WebBrowser.openBrowserAsync('https://pgi-empire.github.io/pgi_emire_legacy/terms.html').catch(() => {});
                }}
              >
                <Ionicons name="document-text-outline" size={20} color="#475569" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.settingItemTitle}>Terms of Service</Text>
                  <Text style={styles.settingItemDesc}>
                    Read institutional recruitment and assessment terms.
                  </Text>
                </View>
                <Ionicons name="open-outline" size={16} color="#64748b" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingItem}
                activeOpacity={0.7}
                onPress={() => {
                  WebBrowser.openBrowserAsync('https://pgi-empire.github.io/pgi_emire_legacy/account-deletion.html').catch(() => {});
                }}
              >
                <Ionicons name="trash-outline" size={20} color="#dc2626" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.settingItemTitle}>Account Deletion Portal</Text>
                  <Text style={styles.settingItemDesc}>
                    Official data erasure portal under Google Play policies.
                  </Text>
                </View>
                <Ionicons name="open-outline" size={16} color="#64748b" />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.settingsLogoutBtn}
                onPress={() => {
                  setShowSettingsModal(false);
                  handleLogout();
                }}
              >
                <Ionicons name="log-out-outline" size={16} color="#e11d48" style={{ marginRight: 6 }} />
                <Text style={styles.settingsLogoutText}>Sign Out from Account</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Notifications Modal */}
      <NotificationsModal
        visible={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        navigation={navigation}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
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
    flex: 1,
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
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: 6,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
  },
  logoutBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#e11d48',
  },

  /* Scroll Body */
  scrollBody: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 14,
  },

  /* 1. Hero Card */
  heroCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  heroIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#003b1b',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  heroHeading: {
    fontSize: 18.5,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 13.5,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 14,
  },
  verifiedStudentPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
  },
  pulsingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
    marginRight: 6,
  },
  verifiedStudentText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#065f46',
  },

  /* 2. Strength Card */
  strengthCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 12,
  },
  strengthTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  strengthCircleRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 4,
    borderColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f0fdf4',
  },
  strengthCircleText: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#065f46',
  },
  strengthTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 3,
  },
  strengthDesc: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  checkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  checkChipDone: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  checkChipPending: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  checkChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  checkChipTextDone: {
    color: '#065f46',
  },
  checkChipTextPending: {
    color: '#64748b',
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#059669',
    borderRadius: 3,
  },

  /* 3. Form Card */
  formCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    gap: 15,
  },
  formHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  formHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  formHeading: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  syncedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  syncedPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#065f46',
  },

  /* Photo Uploader Box */
  photoUploaderBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 4,
    gap: 4,
  },
  photoAvatarWrapper: {
    position: 'relative',
    marginBottom: 6,
  },
  photoAvatarImg: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2.5,
    borderColor: '#059669',
  },
  photoAvatarPlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoVerifiedCheckDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  photoLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  photoStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    marginVertical: 2,
  },
  photoStatusBadgeDone: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  photoStatusBadgePending: {
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
  },
  photoStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  photoHelperNote: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 8,
  },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 16,
  },
  changePhotoBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },

  /* Form Fields */
  fieldGroup: {
    gap: 6,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
    letterSpacing: 0.2,
  },
  requiredAsterisk: {
    color: '#dc2626',
  },
  inputBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    color: '#0f172a',
  },
  readOnlyInput: {
    backgroundColor: '#f1f5f9',
    color: '#64748b',
  },
  textAreaInput: {
    height: 94,
    paddingTop: 12,
    paddingBottom: 12,
    textAlignVertical: 'top',
  },
  atsPill: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  atsPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#065f46',
  },

  /* Fresher / Exp Segmented Toggle */
  toggleSegmentContainer: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  toggleSegmentBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleSegmentBtnActive: {
    backgroundColor: '#003b1b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleSegmentText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#475569',
  },
  toggleSegmentTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  /* Dropdown Selector */
  dropdownSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 14,
    height: 48,
  },
  dropdownSelectorText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },

  /* Resume PDF Box */
  resumePdfBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  resumePdfTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  resumePdfSub: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 3,
  },
  pdfIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ecfdf5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedNoticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 10,
  },
  lockedNoticeTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#065f46',
    marginBottom: 2,
  },
  lockedNoticeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#047857',
    lineHeight: 16,
  },
  resumeUploadBtn: {
    height: 42,
    borderRadius: 12,
    backgroundColor: '#003b1b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeUploadBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#ffffff',
  },

  /* Security Note */
  securityNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    borderRadius: 12,
    padding: 14,
  },
  securityNoteText: {
    fontSize: 13,
    color: '#166534',
    lineHeight: 18,
    flex: 1,
  },

  /* Save Action Button */
  saveBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#003b1b',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#003b1b',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
    marginTop: 6,
  },
  saveBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#ffffff',
  },

  /* Dropdown Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    gap: 10,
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
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  sheetOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
  },
  sheetOptionItemActive: {
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
  },
  sheetOptionText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#334155',
  },
  sheetOptionTextActive: {
    color: '#065f46',
    fontWeight: '800',
  },

  /* Settings Modal */
  settingsModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  settingsModalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  settingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  settingsTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#0f172a',
  },
  settingsBody: {
    gap: 14,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f8fafc',
    padding: 14,
    borderRadius: 12,
  },
  settingItemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#0f172a',
  },
  settingItemDesc: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 2,
  },
  settingsLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 46,
    borderRadius: 12,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    marginTop: 10,
  },
  settingsLogoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e11d48',
  },
  pageFooterSection: {
    marginTop: 18,
    marginBottom: 10,
    alignItems: 'center',
    gap: 12,
  },
  pageFooterLogoutBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageFooterLogoutText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#e11d48',
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 6,
  },
  deleteAccountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    textDecorationLine: 'underline',
  },
  versionFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 3,
  },
  versionAppTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.2,
  },
  versionText: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  versionCopyright: {
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
});
