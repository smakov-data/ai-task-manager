import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider, useSession } from '@/lib/session';
import { AiReviewProvider } from '@/lib/ai-review';
import { theme } from '@/lib/theme';

function RouteGuard() {
  const { session, isRestoring } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isRestoring) return;
    const onAuthScreen = segments[0] === 'auth';
    if (!session && !onAuthScreen) router.replace('/auth');
    if (session && onAuthScreen) router.replace('/');
  }, [isRestoring, router, segments, session]);

  const onAuthScreen = segments[0] === 'auth';
  const redirecting = (!session && !onAuthScreen) || (Boolean(session) && onAuthScreen);

  if (isRestoring || redirecting) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: theme.colors.background },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.colors.background },
        headerTintColor: theme.colors.text,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false, title: 'Tasks' }} />
      <Stack.Screen name="auth" options={{ headerShown: false, title: 'Account' }} />
      <Stack.Screen name="task" options={{ presentation: 'modal', title: 'Task' }} />
      <Stack.Screen name="ai-input" options={{ title: 'Add with AI' }} />
      <Stack.Screen name="ai-review" options={{ title: 'Review tasks' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <AiReviewProvider>
          <StatusBar style="dark" />
          <RouteGuard />
        </AiReviewProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    flex: 1,
    justifyContent: 'center',
  },
});
