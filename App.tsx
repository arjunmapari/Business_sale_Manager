import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import {
  ActivityIndicator,
  PaperProvider,
  Text,
} from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { AppProvider, useAppContext } from './src/context/AppContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { AppTheme, Colors } from './src/theme/theme';

function AppRoot() {
  const { dbReady, dbError } = useAppContext();

  if (dbError) {
    return (
      <View style={styles.center}>
        <MaterialCommunityIcons
          name="database-alert"
          size={44}
          color={Colors.danger}
        />
        <Text variant="titleMedium" style={styles.errorTitle}>
          Database Initialization Error
        </Text>
        <Text variant="bodyMedium" style={styles.errorMsg}>
          {dbError}
        </Text>
      </View>
    );
  }

  if (!dbReady) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text variant="bodyMedium" style={styles.loadingText}>
          Opening local shop database...
        </Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <AppNavigator />
    </NavigationContainer>
  );
}

const renderPaperIcon = (props: any) => <MaterialCommunityIcons {...props} />;

export default function App() {
  return (
    <SafeAreaProvider>
      <PaperProvider
        theme={AppTheme}
        settings={{
          icon: renderPaperIcon,
        }}>
        <StatusBar barStyle="dark-content" />
        <AppProvider>
          <AppRoot />
        </AppProvider>
      </PaperProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: Colors.background,
  },
  loadingText: {
    marginTop: 12,
    color: Colors.textSecondary,
  },
  errorTitle: {
    marginTop: 12,
    fontWeight: '700',
    color: Colors.danger,
  },
  errorMsg: {
    marginTop: 6,
    textAlign: 'center',
    color: Colors.textSecondary,
  },
});
