import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  UserProfile,
  UserRole,
} from '../types';
import {
  api,
  getStoredToken,
  setStoredToken,
  setStoredRefreshToken,
  clearStoredTokens,
  setOnUnauthorized,
} from '../services/api';
import { notificationService } from '../services/notificationService';
import { configService } from '../services/configService';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  role: UserRole | null;
  isLoading: boolean;
  login: (credentials: { email: string; password: string }, role: UserRole) => Promise<void>;
  signup: (data: { full_name: string; college: string; email: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateUserProfileState: (profile: Partial<UserProfile>) => void;
  forgotPassword: (email: string) => Promise<{ message: string }>;
  resetPassword: (data: { email: string; otp: string; new_password: string }) => Promise<{ message: string }>;
  requestCompanyAccess: (data: {
    company_name: string;
    email: string;
    website: string;
    contact_number: string;
    location: string;
    hr_name?: string;
    roles_hiring?: string;
  }) => Promise<{ message: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Setup auto-logout on permanent 401
  useEffect(() => {
    setOnUnauthorized(() => {
      logout();
    });
  }, []);

  const fetchProfileForRole = async (userRole: UserRole): Promise<UserProfile | null> => {
    try {
      if (userRole === 'student') {
        const res = await api.get<{ profile: UserProfile }>('/api/student/me');
        return res.profile;
      } else {
        const res = await api.get<{ profile: UserProfile }>('/api/company/me');
        return res.profile;
      }
    } catch (err) {
      console.warn('Failed to load profile:', err);
      return null;
    }
  };

  // Start fresh from the login screen on app launch & prefetch config
  useEffect(() => {
    const bootstrap = async () => {
      try {
        await clearStoredTokens();
        setToken(null);
        setUser(null);
        setRole(null);
        configService.fetchConfig().catch(() => {});
      } catch (err) {
        console.warn('Bootstrap error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    bootstrap();
  }, []);

  const login = async (credentials: { email: string; password: string }, selectedRole: UserRole) => {
    const endpoint =
      selectedRole === 'student' ? '/api/auth/student/login' : '/api/auth/company/login';
    const data = await api.post<{
      access_token: string;
      refresh_token?: string;
      role: UserRole;
      profile: UserProfile;
    }>(endpoint, credentials, { skipAuth: true });

    await setStoredToken(data.access_token);
    if (data.refresh_token) {
      await setStoredRefreshToken(data.refresh_token);
    }

    setToken(data.access_token);
    setUser(data.profile);
    setRole(data.role);
    notificationService.registerForPushNotificationsAsync().catch(() => {});
  };

  const signup = async (data: { full_name: string; college: string; email: string; password: string }) => {
    await api.post('/api/auth/student/signup', data, { skipAuth: true });
    // After signup, log them in directly
    await login({ email: data.email, password: data.password }, 'student');
  };

  const logout = async () => {
    await clearStoredTokens();
    setToken(null);
    setUser(null);
    setRole(null);
  };

  const refreshProfile = async () => {
    if (!role) return;
    const updated = await fetchProfileForRole(role);
    if (updated) {
      setUser(updated);
    }
  };

  const updateUserProfileState = (updatedFields: Partial<UserProfile>) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : null));
  };

  const forgotPassword = async (email: string) => {
    return api.post<{ message: string }>('/api/auth/forgot-password', { email }, { skipAuth: true });
  };

  const resetPassword = async (data: { email: string; otp: string; new_password: string }) => {
    return api.post<{ message: string }>('/api/auth/reset-password', data, { skipAuth: true });
  };

  const requestCompanyAccess = async (data: {
    company_name: string;
    email: string;
    website: string;
    contact_number: string;
    location: string;
    hr_name?: string;
    roles_hiring?: string;
  }) => {
    return api.post<{ message: string }>('/api/company/request-access', data, { skipAuth: true });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        role,
        isLoading,
        login,
        signup,
        logout,
        refreshProfile,
        updateUserProfileState,
        forgotPassword,
        resetPassword,
        requestCompanyAccess,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
