import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';

// Screens
import { CompanyDashboardScreen } from '../screens/company/CompanyDashboardScreen';
import { CandidatesScreen } from '../screens/company/CandidatesScreen';
import { CompanyApplicationsScreen } from '../screens/company/CompanyApplicationsScreen';
import { ShortlistScreen } from '../screens/company/ShortlistScreen';
import { CompanyProfileScreen } from '../screens/company/CompanyProfileScreen';
import { ManageOpeningsScreen } from '../screens/company/ManageOpeningsScreen';
import { CompanyDomainSelectScreen } from '../screens/company/CompanyDomainSelectScreen';
import { ChatScreen } from '../screens/shared/ChatScreen';
import { ReportScreen } from '../screens/student/ReportScreen';
import { HallOfFameScreen } from '../screens/shared/HallOfFameScreen';
import { CompanyDomainProvider, useCompanyDomains } from '../context/CompanyDomainContext';
import { useAuth } from '../context/AuthContext';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const CompanyTabs: React.FC = () => {
  return (
    <Tab.Navigator
      detachInactiveScreens={false}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        lazy: true,
        tabBarActiveTintColor: '#006c49',
        tabBarInactiveTintColor: '#64748b',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopColor: '#f1f5f9',
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'grid';
          if (route.name === 'Dashboard') {
            iconName = focused ? 'grid' : 'grid-outline';
          } else if (route.name === 'Candidates') {
            iconName = focused ? 'people' : 'people-outline';
          } else if (route.name === 'Message') {
            iconName = focused ? 'calendar' : 'calendar-outline';
          } else if (route.name === 'Shortlists') {
            iconName = focused ? 'bookmark' : 'bookmark-outline';
          } else if (route.name === 'Profile') {
            iconName = focused ? 'person' : 'person-outline';
          }
          return <Ionicons name={iconName} size={size || 22} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={CompanyDashboardScreen} />
      <Tab.Screen name="Candidates" component={CandidatesScreen} />
      <Tab.Screen name="Message" component={ChatScreen} />
      <Tab.Screen name="Shortlists" component={ShortlistScreen} />
      <Tab.Screen name="Profile" component={CompanyProfileScreen} />
    </Tab.Navigator>
  );
};

const CompanyStack: React.FC = () => {
  const { user } = useAuth();
  const { activeDomains, isLoading, hasLoaded } = useCompanyDomains();
  const [hasSeenDomainSelect, setHasSeenDomainSelect] = useState<boolean | null>(null);

  const storageKey = `@pgi_company_domain_onboarded_${user?.id || 'default'}`;

  useEffect(() => {
    AsyncStorage.getItem(storageKey)
      .then((val) => {
        const seen = val === 'true';
        setHasSeenDomainSelect(seen);
        if (!seen) {
          AsyncStorage.setItem(storageKey, 'true').catch(() => {});
        }
      })
      .catch(() => setHasSeenDomainSelect(true));
  }, [storageKey]);

  if ((isLoading && !hasLoaded) || hasSeenDomainSelect === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' }}>
        <ActivityIndicator size="large" color="#006c49" />
      </View>
    );
  }

  // Only show "Select your hiring domains" on first-time company login when no domains are active
  const initialRouteName =
    !hasSeenDomainSelect && activeDomains.length === 0 ? 'CompanyDomainSelect' : 'CompanyMain';

  return (
    <Stack.Navigator initialRouteName={initialRouteName} screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="CompanyDomainSelect" component={CompanyDomainSelectScreen} />
      <Stack.Screen name="CompanyMain" component={CompanyTabs} />
      <Stack.Screen name="Openings" component={ManageOpeningsScreen} />
      <Stack.Screen name="Report" component={ReportScreen} />
      <Stack.Screen name="HallOfFame" component={HallOfFameScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="Applications" component={CompanyApplicationsScreen} />
    </Stack.Navigator>
  );
};

export const CompanyNavigator: React.FC = () => {
  return (
    <CompanyDomainProvider>
      <CompanyStack />
    </CompanyDomainProvider>
  );
};
