import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { Colors } from '../theme/theme';
import { MainTabParamList, RootStackParamList } from '../types/models';
import { DashboardScreen } from '../screens/DashboardScreen';
import { SalesScreen } from '../screens/SalesScreen';
import { WholesalersScreen } from '../screens/WholesalersScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { WholesalerDetailScreen } from '../screens/WholesalerDetailScreen';
import { WholesalerFormScreen } from '../screens/WholesalerFormScreen';
import { ImageViewerScreen } from '../screens/ImageViewerScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function TabIcon({
  name,
  color,
  size,
}: {
  name: string;
  color: string;
  size: number;
}) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

function renderHomeIcon({
  color,
  size,
  focused,
}: {
  color: string;
  size: number;
  focused: boolean;
}) {
  return (
    <TabIcon
      name={focused ? 'home' : 'home-outline'}
      color={color}
      size={size}
    />
  );
}

function renderSalesIcon({ color, size }: { color: string; size: number }) {
  return <TabIcon name="cash-register" color={color} size={size} />;
}

function renderWholesalersIcon({
  color,
  size,
  focused,
}: {
  color: string;
  size: number;
  focused: boolean;
}) {
  return (
    <TabIcon
      name={focused ? 'storefront' : 'storefront-outline'}
      color={color}
      size={size}
    />
  );
}

function renderReportsIcon({ color, size }: { color: string; size: number }) {
  return <TabIcon name="chart-bar" color={color} size={size} />;
}

function renderSettingsIcon({
  color,
  size,
  focused,
}: {
  color: string;
  size: number;
  focused: boolean;
}) {
  return (
    <TabIcon
      name={focused ? 'cog' : 'cog-outline'}
      color={color}
      size={size}
    />
  );
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textMuted,
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
          backgroundColor: Colors.surface,
          borderTopColor: Colors.border,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}>
      <Tab.Screen
        name="Home"
        component={DashboardScreen}
        options={{
          tabBarIcon: renderHomeIcon,
        }}
      />
      <Tab.Screen
        name="Sales"
        component={SalesScreen}
        options={{
          tabBarIcon: renderSalesIcon,
        }}
      />
      <Tab.Screen
        name="Wholesalers"
        component={WholesalersScreen}
        options={{
          tabBarIcon: renderWholesalersIcon,
        }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{
          tabBarIcon: renderReportsIcon,
        }}
      />
      <Tab.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          tabBarIcon: renderSettingsIcon,
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen
        name="WholesalerDetail"
        component={WholesalerDetailScreen}
      />
      <Stack.Screen name="WholesalerForm" component={WholesalerFormScreen} />
      <Stack.Screen name="ImageViewer" component={ImageViewerScreen} />
    </Stack.Navigator>
  );
}
