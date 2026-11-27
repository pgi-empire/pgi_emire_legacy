import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  Keyboard,
} from 'react-native';
import {
  createBottomTabNavigator,
  BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Screens
import { StudentDashboardScreen } from '../screens/student/StudentDashboardScreen';
import { AssessmentScreen } from '../screens/student/AssessmentScreen';
import { JobsScreen } from '../screens/student/JobsScreen';
import { HallOfFameScreen } from '../screens/shared/HallOfFameScreen';
import { ProfileScreen } from '../screens/student/ProfileScreen';
import { ApplicationsScreen } from '../screens/student/ApplicationsScreen';
import { ReportScreen } from '../screens/student/ReportScreen';
import { ChatScreen } from '../screens/shared/ChatScreen';
import { ResourcesScreen } from '../screens/shared/ResourcesScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

/**
 * Custom Floating Pill Bottom Tab Bar matching Stitch design exactly.
 * Uses uniform, fixed dimensions for all tabs so switching tabs never collapses or shifts the layout.
 */
const CustomTabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  const insets = useSafeAreaInsets();
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const onShow = () => setKeyboardVisible(true);
    const onHide = () => setKeyboardVisible(false);

    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      onShow
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      onHide
    );
    const showSub2 = Platform.OS === 'ios' ? Keyboard.addListener('keyboardDidShow', onShow) : null;
    const hideSub2 = Platform.OS === 'ios' ? Keyboard.addListener('keyboardDidHide', onHide) : null;

    return () => {
      showSub.remove();
      hideSub.remove();
      showSub2?.remove();
      hideSub2?.remove();
    };
  }, []);

  // When keyboard opens on any input field, hide the bottom navigation dock completely
  if (isKeyboardVisible) {
    return null;
  }

  return (
    <View
      style={[
        styles.tabBarWrapper,
        {
          bottom: Platform.OS === 'ios' ? Math.max(insets.bottom - 4, 4) : 4,
        },
      ]}
      pointerEvents="box-none"
    >
      <View style={styles.floatingNav}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const label =
            options.tabBarLabel !== undefined
              ? (options.tabBarLabel as string)
              : options.title !== undefined
              ? options.title
              : route.name;

          let iconName: keyof typeof Ionicons.glyphMap = 'grid-outline';
          if (route.name === 'Home') {
            iconName = isFocused ? 'grid' : 'grid-outline';
          } else if (route.name === 'Assessment') {
            iconName = isFocused ? 'shield-checkmark' : 'shield-checkmark-outline';
          } else if (route.name === 'Companies') {
            iconName = isFocused ? 'business' : 'business-outline';
          } else if (route.name === 'HallOfFame') {
            iconName = isFocused ? 'trophy' : 'trophy-outline';
          } else if (route.name === 'Profile') {
            iconName = isFocused ? 'person' : 'person-outline';
          }

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              onPress={onPress}
              activeOpacity={0.7}
              style={[
                styles.tabItem,
                isFocused ? styles.tabItemActive : styles.tabItemInactive,
              ]}
            >
              <Ionicons
                name={iconName}
                size={20}
                color={isFocused ? '#065f46' : '#64748b'}
              />
              <Text
                style={[
                  styles.tabLabel,
                  isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const StudentTabs: React.FC = () => {
  return (
    <Tab.Navigator
      initialRouteName="Home"
      tabBar={(props) => <CustomTabBar {...props} />}
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        lazy: true,
        tabBarStyle: {
          position: 'absolute',
          borderTopWidth: 0,
          elevation: 0,
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={StudentDashboardScreen}
        options={{ tabBarLabel: 'Home' }}
      />
      <Tab.Screen
        name="Assessment"
        component={AssessmentScreen}
        options={{ tabBarLabel: 'Assessment' }}
      />
      <Tab.Screen
        name="Companies"
        component={JobsScreen}
        options={{ tabBarLabel: 'Companies' }}
      />
      <Tab.Screen
        name="HallOfFame"
        component={HallOfFameScreen}
        options={{ tabBarLabel: 'Hall of Fame' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
};

export const StudentNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="StudentMain" component={StudentTabs} />
      <Stack.Screen name="Applications" component={ApplicationsScreen} />
      <Stack.Screen name="Report" component={ReportScreen} />
      <Stack.Screen name="Chat" component={ChatScreen} />
      <Stack.Screen name="Resources" component={ResourcesScreen} />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBarWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '94%',
    maxWidth: 420,
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    borderRadius: 28,
    padding: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 6,
  },
  tabItem: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    paddingHorizontal: 1,
    borderWidth: 1,
  },
  tabItemActive: {
    backgroundColor: '#ecfdf5',
    borderColor: '#a7f3d0',
  },
  tabItemInactive: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  tabLabel: {
    fontSize: 10.5,
    marginTop: 1,
  },
  tabLabelActive: {
    fontWeight: '800',
    color: '#065f46',
  },
  tabLabelInactive: {
    fontWeight: '600',
    color: '#64748b',
  },
});
