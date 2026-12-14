import React, { useState } from 'react';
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
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { showAlert } from '../../context/AlertContext';
import { UserRole } from '../../types';

export const LoginScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { login, signup, forgotPassword, resetPassword, requestCompanyAccess } = useAuth();

  // Role: student or company
  const [role, setRole] = useState<UserRole>('student');
  // Mode: login, signup (student only), forgot, reset, requestAccess (company)
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot' | 'reset' | 'requestAccess'>('login');

  // Form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [college, setCollege] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [degree, setDegree] = useState('');
  const [languagesKnown, setLanguagesKnown] = useState('');
  const [district, setDistrict] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [trustDevice, setTrustDevice] = useState(true);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  // Forgot / Reset fields
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  // Company request access fields
  const [companyName, setCompanyName] = useState('');
  const [hrName, setHrName] = useState('');
  const [website, setWebsite] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [location, setLocation] = useState('');
  const [rolesHiring, setRolesHiring] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const clearMessages = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleRoleChange = (newRole: UserRole) => {
    clearMessages();
    setRole(newRole);
    if (mode === 'signup' && newRole === 'company') {
      setMode('login');
    }
  };

  const handleLogin = async () => {
    clearMessages();
    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter your email and password.');
      return;
    }
    setLoading(true);
    try {
      await login({ email: email.trim(), password }, role);
    } catch (err: any) {
      const rawMsg = err.message || '';
      const isNetworkError =
        err.status === 0 ||
        err.status === 408 ||
        rawMsg.toLowerCase().includes('no internet') ||
        rawMsg.toLowerCase().includes('network') ||
        rawMsg.toLowerCase().includes('unknownhost') ||
        rawMsg.toLowerCase().includes('timed out');

      if (isNetworkError) {
        const netMsg = 'No internet connection. Please turn on your mobile data or Wi-Fi and try again.';
        setErrorMessage(netMsg);
        showAlert({
          title: 'No Internet Connection',
          message: netMsg,
          type: 'warning',
        });
        return;
      }

      let displayError = 'Login failed. Please check your credentials and try again.';
      if (
        rawMsg.toLowerCase().includes('invalid') ||
        rawMsg.toLowerCase().includes('password') ||
        rawMsg.toLowerCase().includes('credential') ||
        rawMsg.includes('401')
      ) {
        displayError = 'Incorrect password or email. Please check your credentials and try again.';
      } else if (
        rawMsg.toLowerCase().includes('no student account') ||
        rawMsg.toLowerCase().includes('no company account')
      ) {
        displayError = rawMsg;
      } else if (rawMsg) {
        displayError = rawMsg;
      }

      setErrorMessage(displayError);
      showAlert({
        title: 'Authentication Failed',
        message: displayError,
        type: 'error',
      });
      // Clear password field for retry while preserving the entered email
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenTerms = () => {
    showAlert({
      title: 'Terms of Service',
      message:
        'Plant Green Inertia (PGI) Placement Portal Terms:\n\n' +
        '1. Account Integrity: All registration details, academic transcripts, and personal contact records must be authentic.\n' +
        '2. Assessment Conduct: Proctored assessments must be completed independently without third-party assistance or unauthorized tab-switching.\n' +
        '3. Direct Recruitment: Students qualified for direct drives agree to honor interview commitments and institutional recruitment guidelines.\n' +
        '4. Code of Ethics: Mutual respect and professional conduct are strictly maintained during all corporate recruiter communications.',
      type: 'info',
      buttons: [
        { text: 'Close', style: 'cancel' },
        {
          text: 'View Full Terms Online',
          style: 'default',
          onPress: () => {
            WebBrowser.openBrowserAsync('https://pgi-empire.github.io/pgi_emire_legacy/terms.html').catch(() => {});
          },
        },
      ],
    });
  };

  const handleOpenPrivacy = () => {
    showAlert({
      title: 'Privacy Policy',
      message:
        'PGI Candidate Data Protection Policy:\n\n' +
        '1. Institutional Encryption: Student records, test scores, and contact information are encrypted (AES-256).\n' +
        '2. Verified Recruiter Access: Candidate profiles are made visible exclusively to verified, proctored corporate partners.\n' +
        '3. ATS Resume Vault: Resumes uploaded are securely stored and protected from unauthorized public downloads.\n' +
        '4. Zero Commercial Resale: PGI never sells, leases, or trades student personal data to third-party ad networks.',
      type: 'info',
      buttons: [
        { text: 'Close', style: 'cancel' },
        {
          text: 'View Full Policy Online',
          style: 'default',
          onPress: () => {
            WebBrowser.openBrowserAsync('https://pgi-empire.github.io/pgi_emire_legacy/privacy-policy.html').catch(() => {});
          },
        },
      ],
    });
  };

  const handleSignup = async () => {
    clearMessages();
    if (
      !fullName.trim() ||
      !college.trim() ||
      !mobileNumber.trim() ||
      !degree.trim() ||
      !languagesKnown.trim() ||
      !district.trim() ||
      !email.trim() ||
      !password.trim()
    ) {
      setErrorMessage('Please fill in all fields.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (!agreedToTerms) {
      setErrorMessage('Please accept the Terms of Service and Privacy Policy to create your student account.');
      return;
    }
    setLoading(true);
    try {
      await signup({
        full_name: fullName.trim(),
        college: college.trim(),
        mobile_number: mobileNumber.trim(),
        degree: degree.trim(),
        languages_known: languagesKnown.trim(),
        district: district.trim(),
        email: email.trim(),
        password,
      });
    } catch (err: any) {
      const msg = err.message || 'Sign up failed. Please try again.';
      setErrorMessage(msg);
      showAlert({
        title: 'Registration Error',
        message: msg,
        type: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    clearMessages();
    if (!email.trim()) {
      setErrorMessage('Please enter your registered email.');
      return;
    }
    setLoading(true);
    try {
      const res = await forgotPassword(email.trim());
      setSuccessMessage(res.message || 'Verification code sent to your email.');
      setMode('reset');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    clearMessages();
    if (!otp.trim() || !newPassword.trim()) {
      setErrorMessage('Please enter the OTP and new password.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMessage('New password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    try {
      const res = await resetPassword({ email: email.trim(), otp: otp.trim(), new_password: newPassword });
      showAlert('Password Reset', res.message || 'Password has been updated. You can now log in.');
      setMode('login');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestAccess = async () => {
    clearMessages();
    if (!companyName.trim() || !email.trim() || !contactNumber.trim() || !location.trim()) {
      setErrorMessage('Please fill in company name, email, contact number, and location.');
      return;
    }
    setLoading(true);
    try {
      const res = await requestCompanyAccess({
        company_name: companyName.trim(),
        hr_name: hrName.trim(),
        email: email.trim(),
        website: website.trim(),
        contact_number: contactNumber.trim(),
        location: location.trim(),
        roles_hiring: rolesHiring.trim(),
      });
      showAlert('Access Requested', res.message || 'Your request has been received. Our team will contact you shortly.');
      setMode('login');
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to submit request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top + 16, 32),
            paddingBottom: Math.max(insets.bottom + 24, 32),
          },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Circular Brand Logo with Mint Active Dot */}
        <View style={styles.logoWrapper}>
          <View style={styles.logoCircle}>
            <Image
              source={require('../../../assets/pgi logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
            <View style={styles.activeDot} />
          </View>
        </View>

        {/* Live Cohort Status Pill */}
        <View style={styles.cohortPill}>
          <View style={styles.cohortDot} />
          <Text style={styles.cohortText}>PLACEMENT COHORT 2025–2026 LIVE</Text>
        </View>

        {/* Brand Heading */}
        <Text style={styles.brandTitle}>Plant Green Inertia</Text>
        <Text style={styles.brandSubtitle}>
          Official Campus-to-Corporate Placement Portal
        </Text>

        {/* Dual Role Switcher Tabs */}
        <View style={styles.roleSwitcherContainer}>
          <TouchableOpacity
            style={[styles.roleTab, role === 'student' && styles.roleTabActive]}
            onPress={() => handleRoleChange('student')}
            activeOpacity={0.85}
          >
            <Ionicons
              name={role === 'student' ? 'school' : 'school-outline'}
              size={18}
              color={role === 'student' ? '#ffffff' : '#475569'}
              style={styles.roleTabIcon}
            />
            <Text style={[styles.roleTabText, role === 'student' && styles.roleTabTextActive]}>
              Student Candidate
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.roleTab, role === 'company' && styles.roleTabActive]}
            onPress={() => handleRoleChange('company')}
            activeOpacity={0.85}
          >
            <Ionicons
              name={role === 'company' ? 'business' : 'business-outline'}
              size={18}
              color={role === 'company' ? '#ffffff' : '#475569'}
              style={styles.roleTabIcon}
            />
            <Text style={[styles.roleTabText, role === 'company' && styles.roleTabTextActive]}>
              Corporate Recruiter
            </Text>
          </TouchableOpacity>
        </View>

        {/* Primary Interactive Auth Card */}
        <View style={styles.authCard}>
          {/* Card Header Row */}
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardHeaderTextCol}>
              <Text style={styles.cardTitle}>
                {mode === 'login'
                  ? role === 'student'
                    ? 'Candidate Portal Login'
                    : 'Recruiter Portal Login'
                  : mode === 'signup'
                  ? 'Create Student Account'
                  : mode === 'forgot'
                  ? 'Reset Your Password'
                  : mode === 'reset'
                  ? 'Enter Verification Code'
                  : 'Request Recruiter Access'}
              </Text>
              <Text style={styles.cardSubtitle}>
                {mode === 'login'
                  ? 'Enter registered institutional credentials'
                  : mode === 'signup'
                  ? 'Join the campus placement cohort'
                  : mode === 'forgot'
                  ? 'We will send a 6-digit OTP to your email'
                  : mode === 'reset'
                  ? `Enter code sent to ${email}`
                  : 'Partner with PGI for campus recruitment'}
              </Text>
            </View>
            <View style={styles.cardBadgeBox}>
              <Ionicons
                name={role === 'student' ? 'id-card-outline' : 'briefcase-outline'}
                size={22}
                color="#059669"
              />
            </View>
          </View>

          {/* Feedback Messages */}
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color="#dc2626" />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {successMessage ? (
            <View style={styles.successBox}>
              <Ionicons name="checkmark-circle" size={18} color="#16a34a" />
              <Text style={styles.successText}>{successMessage}</Text>
            </View>
          ) : null}

          {/* ================= MODE: LOGIN ================= */}
          {mode === 'login' && (
            <View style={styles.formContainer}>
              {/* Email Input */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>
                  {role === 'student' ? 'Student Registered Email' : 'Official Corporate Email'}
                </Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="at" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder={
                      role === 'student'
                        ? 'e.g. rahul.sharma@gmail.com'
                        : 'e.g. hr@company.com'
                    }
                    placeholderTextColor="#94a3b8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
                <Text style={styles.fieldHelper}>
                  Use your registered student or campus email address
                </Text>
              </View>

              {/* Password Input */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelWithActionRow}>
                  <Text style={styles.fieldLabel}>Password</Text>
                  <TouchableOpacity
                    onPress={() => {
                      clearMessages();
                      setMode('forgot');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Text style={styles.forgotActionText}>Forgot? (OTP Recovery)</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.inputContainer}>
                  <Ionicons name="key-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Enter account password"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeBtn}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#64748b"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Trust Device Checkbox */}
              <TouchableOpacity
                style={styles.trustDeviceRow}
                onPress={() => setTrustDevice(!trustDevice)}
                activeOpacity={0.8}
              >
                <View style={[styles.checkboxBox, trustDevice && styles.checkboxBoxActive]}>
                  {trustDevice ? (
                    <Ionicons name="checkmark" size={13} color="#ffffff" />
                  ) : null}
                </View>
                <Text style={styles.trustDeviceText}>
                  Trust this campus terminal for 30 days
                </Text>
              </TouchableOpacity>

              {/* Primary Submit Button */}
              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <View style={styles.buttonContentRow}>
                    <Text style={styles.primaryButtonText}>
                      {role === 'student'
                        ? 'Sign In to Student Portal'
                        : 'Sign In to Recruiter Portal'}
                    </Text>
                    <Ionicons name="arrow-forward" size={18} color="#ffffff" style={styles.btnArrow} />
                  </View>
                )}
              </TouchableOpacity>

              {/* Secondary Navigation Link */}
              {role === 'student' ? (
                <TouchableOpacity
                  style={styles.switchLinkRow}
                  onPress={() => {
                    clearMessages();
                    setMode('signup');
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="person-add-outline" size={16} color="#15803d" />
                  <Text style={styles.switchLinkText}>
                    New Student? Register with College Credentials
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.switchLinkRow}
                  onPress={() => {
                    clearMessages();
                    setMode('requestAccess');
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons name="document-text-outline" size={16} color="#15803d" />
                  <Text style={styles.switchLinkText}>
                    New Hiring Partner? Request Recruiter Access
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* ================= MODE: SIGNUP (Student Only) ================= */}
          {mode === 'signup' && (
            <View style={styles.formContainer}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Full Name</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="person-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Rahul Sharma"
                    placeholderTextColor="#94a3b8"
                    value={fullName}
                    onChangeText={setFullName}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>College / University Name</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="school-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Vellore Institute of Technology"
                    placeholderTextColor="#94a3b8"
                    value={college}
                    onChangeText={setCollege}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Mobile Number</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="call-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. 9876543210"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    value={mobileNumber}
                    onChangeText={setMobileNumber}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Degree</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="ribbon-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. B.E. CSE / B.Tech / MBA"
                    placeholderTextColor="#94a3b8"
                    value={degree}
                    onChangeText={setDegree}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Languages Known</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="language-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. English, Tamil, Hindi"
                    placeholderTextColor="#94a3b8"
                    value={languagesKnown}
                    onChangeText={setLanguagesKnown}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>District (Location)</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="location-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Chennai, Coimbatore"
                    placeholderTextColor="#94a3b8"
                    value={district}
                    onChangeText={setDistrict}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Email Address</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="at" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. rahul.sharma@gmail.com"
                    placeholderTextColor="#94a3b8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Create Password</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Minimum 6 characters"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeBtn}
                  >
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#64748b"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Terms of Service & Privacy Policy Checkbox */}
              <View style={styles.termsRow}>
                <TouchableOpacity
                  style={[styles.termsCheckbox, agreedToTerms && styles.termsCheckboxActive]}
                  onPress={() => setAgreedToTerms(!agreedToTerms)}
                  activeOpacity={0.8}
                >
                  {agreedToTerms && <Ionicons name="checkmark" size={13} color="#ffffff" />}
                </TouchableOpacity>

                <View style={styles.termsTextWrap}>
                  <Text style={styles.termsText}>
                    I agree to the{' '}
                    <Text style={styles.termsLink} onPress={handleOpenTerms}>
                      Terms of Service
                    </Text>
                    {' '}and{' '}
                    <Text style={styles.termsLink} onPress={handleOpenPrivacy}>
                      Privacy Policy
                    </Text>
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={handleSignup}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <View style={styles.buttonContentRow}>
                    <Text style={styles.primaryButtonText}>Create Student Account</Text>
                    <Ionicons name="arrow-forward" size={18} color="#ffffff" style={styles.btnArrow} />
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.switchLinkRow}
                onPress={() => {
                  clearMessages();
                  setMode('login');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.switchLinkText}>
                  Already have an account? <Text style={styles.boldUnderline}>Sign In</Text>
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ================= MODE: FORGOT PASSWORD ================= */}
          {mode === 'forgot' && (
            <View style={styles.formContainer}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Registered Email Address</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="at" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. rahul.sharma@gmail.com"
                    placeholderTextColor="#94a3b8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
                <Text style={styles.fieldHelper}>
                  We will send a 6-digit OTP code to this email
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={handleForgotPassword}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <View style={styles.buttonContentRow}>
                    <Text style={styles.primaryButtonText}>Send Verification Code</Text>
                    <Ionicons name="mail-outline" size={18} color="#ffffff" style={styles.btnArrow} />
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.switchLinkRow}
                onPress={() => {
                  clearMessages();
                  setMode('login');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.switchLinkText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ================= MODE: RESET PASSWORD ================= */}
          {mode === 'reset' && (
            <View style={styles.formContainer}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Verification Code (OTP)</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="keypad-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Enter 6-digit code"
                    placeholderTextColor="#94a3b8"
                    keyboardType="number-pad"
                    value={otp}
                    onChangeText={setOtp}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>New Password</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="lock-closed-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="Minimum 6 characters"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry={!showNewPassword}
                    value={newPassword}
                    onChangeText={setNewPassword}
                  />
                  <TouchableOpacity
                    onPress={() => setShowNewPassword(!showNewPassword)}
                    style={styles.eyeBtn}
                  >
                    <Ionicons
                      name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#64748b"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={handleResetPassword}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <View style={styles.buttonContentRow}>
                    <Text style={styles.primaryButtonText}>Update Password & Sign In</Text>
                    <Ionicons name="checkmark-done" size={18} color="#ffffff" style={styles.btnArrow} />
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.switchLinkRow}
                onPress={() => {
                  clearMessages();
                  setMode('login');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.switchLinkText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ================= MODE: REQUEST ACCESS (Corporate) ================= */}
          {mode === 'requestAccess' && (
            <View style={styles.formContainer}>
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Company Name</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="business-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Infac India Pvt Ltd"
                    placeholderTextColor="#94a3b8"
                    value={companyName}
                    onChangeText={setCompanyName}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>HR / Contact Person Name</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="person-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Priya Sharma"
                    placeholderTextColor="#94a3b8"
                    value={hrName}
                    onChangeText={setHrName}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Official Corporate Email</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="mail-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="hr@company.com"
                    placeholderTextColor="#94a3b8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Company Website</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="globe-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="https://company.com"
                    placeholderTextColor="#94a3b8"
                    autoCapitalize="none"
                    value={website}
                    onChangeText={setWebsite}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Contact Phone Number</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="call-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="+91 98765 43210"
                    placeholderTextColor="#94a3b8"
                    keyboardType="phone-pad"
                    value={contactNumber}
                    onChangeText={setContactNumber}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Corporate Headquarters / Location</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="location-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Chennai, Tamil Nadu"
                    placeholderTextColor="#94a3b8"
                    value={location}
                    onChangeText={setLocation}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Roles Hiring</Text>
                <View style={styles.inputContainer}>
                  <Ionicons name="briefcase-outline" size={18} color="#64748b" style={styles.inputIcon} />
                  <TextInput
                    style={styles.textInput}
                    placeholder="e.g. Frontend Engineer, Data Analyst"
                    placeholderTextColor="#94a3b8"
                    value={rolesHiring}
                    onChangeText={setRolesHiring}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, loading && styles.buttonDisabled]}
                onPress={handleRequestAccess}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <View style={styles.buttonContentRow}>
                    <Text style={styles.primaryButtonText}>Request Hiring Access</Text>
                    <Ionicons name="send" size={18} color="#ffffff" style={styles.btnArrow} />
                  </View>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.switchLinkRow}
                onPress={() => {
                  clearMessages();
                  setMode('login');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.switchLinkText}>Back to Corporate Sign In</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Bottom Sourcing Card: Looking to Hire Verified Talent? */}
        <View style={styles.recruiterBottomCard}>
          <View style={styles.recruiterHeaderRow}>
            <View style={styles.recruiterIconBox}>
              <Ionicons name="business" size={20} color="#0f766e" />
            </View>
            <View style={styles.recruiterTextCol}>
              <Text style={styles.recruiterTitle}>Looking to Hire Verified Talent?</Text>
              <Text style={styles.recruiterSub}>
                Dedicated portal for corporate HR leaders and recruiters
              </Text>
            </View>
          </View>

          <View style={styles.recruiterBtnRow}>
            <TouchableOpacity
              style={styles.recruiterDomainBtn}
              onPress={() => {
                clearMessages();
                setRole('company');
                setMode('login');
              }}
              activeOpacity={0.85}
            >
              <Ionicons name="log-in-outline" size={16} color="#0f172a" style={{ marginRight: 6 }} />
              <Text style={styles.recruiterDomainBtnText}>Corporate Login</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.recruiterMouBtn}
              onPress={() => {
                clearMessages();
                setRole('company');
                setMode('requestAccess');
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.recruiterMouBtnText}>Request Access</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    paddingHorizontal: 20,
    alignItems: 'center',
  },

  /* Top Logo Section */
  logoWrapper: {
    alignItems: 'center',
    marginBottom: 14,
  },
  logoCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    position: 'relative',
  },
  logoImage: {
    width: 58,
    height: 58,
  },
  activeDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#22c55e',
    borderWidth: 3,
    borderColor: '#ffffff',
  },

  /* Cohort Pill */
  cohortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eef2ff',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e0e7ff',
  },
  cohortDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4f46e5',
    marginRight: 6,
  },
  cohortText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4338ca',
    letterSpacing: 0.4,
  },

  /* Headings */
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  brandSubtitle: {
    fontSize: 13.5,
    color: '#64748b',
    fontWeight: '500',
    marginBottom: 20,
    textAlign: 'center',
  },

  /* Segmented Role Switcher */
  roleSwitcherContainer: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 14,
    padding: 4,
    width: '100%',
    marginBottom: 20,
  },
  roleTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 11,
  },
  roleTabActive: {
    backgroundColor: '#14532d',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  roleTabIcon: {
    marginRight: 6,
  },
  roleTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  roleTabTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },

  /* Main Elevated Auth Card */
  authCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 22,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 18,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  cardHeaderTextCol: {
    flex: 1,
    paddingRight: 10,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 3,
  },
  cardBadgeBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#ecfdf5',
    borderWidth: 1,
    borderColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Error and Success Feedback */
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
    gap: 8,
  },
  errorText: {
    fontSize: 13,
    color: '#b91c1c',
    flex: 1,
    fontWeight: '500',
  },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
    gap: 8,
  },
  successText: {
    fontSize: 13,
    color: '#15803d',
    flex: 1,
    fontWeight: '500',
  },

  /* Form Elements */
  formContainer: {
    width: '100%',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 6,
  },
  labelWithActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  forgotActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#15803d',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
  },
  inputIcon: {
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#0f172a',
  },
  eyeBtn: {
    padding: 4,
  },
  fieldHelper: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 4,
  },

  /* Trust Device Checkbox */
  trustDeviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    marginTop: 2,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  checkboxBoxActive: {
    backgroundColor: '#14532d',
    borderColor: '#14532d',
  },
  trustDeviceText: {
    fontSize: 13.5,
    color: '#334155',
    fontWeight: '500',
  },

  /* Primary Button */
  primaryButton: {
    backgroundColor: '#14532d',
    borderRadius: 12,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#14532d',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 16,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#ffffff',
    marginRight: 6,
  },
  btnArrow: {
    marginLeft: 2,
  },

  /* Secondary Switch Link */
  switchLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    gap: 6,
  },
  switchLinkText: {
    fontSize: 13.5,
    color: '#15803d',
    fontWeight: '600',
  },
  boldUnderline: {
    fontWeight: '800',
    textDecorationLine: 'underline',
  },

  /* Terms & Privacy Policy Checkbox */
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    gap: 10,
    paddingHorizontal: 2,
  },
  termsCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#94a3b8',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  termsCheckboxActive: {
    backgroundColor: '#003b1b',
    borderColor: '#003b1b',
  },
  termsTextWrap: {
    flex: 1,
  },
  termsText: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  termsLink: {
    color: '#006c49',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },

  /* Bottom Recruiter Card */
  recruiterBottomCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  recruiterHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  recruiterIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#ccfbf1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  recruiterTextCol: {
    flex: 1,
  },
  recruiterTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  recruiterSub: {
    fontSize: 12.5,
    color: '#64748b',
    marginTop: 1,
  },
  recruiterBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  recruiterDomainBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  recruiterDomainBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  recruiterMouBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6ee7b7',
    borderRadius: 10,
    paddingVertical: 10,
  },
  recruiterMouBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#064e3b',
  },
});
