import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Input } from '@/components/Input';
import { supabase, supabaseConfigurationError } from '@/lib/supabase';
import { theme } from '@/lib/theme';

export default function AuthScreen() {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(supabaseConfigurationError);
  const [message, setMessage] = useState<string | null>(null);

  async function submit() {
    if (busy || supabaseConfigurationError) return;
    if (!email.trim() || !password) {
      setError('Enter both your email and password.');
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (mode === 'signIn') {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
      } else {
        const { data, error: authError } = await supabase.auth.signUp({ email: email.trim(), password });
        if (authError) throw authError;
        if (!data.session) setMessage('Check your email to confirm your account, then sign in.');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function toggleMode() {
    setMode((current) => (current === 'signIn' ? 'signUp' : 'signIn'));
    setError(supabaseConfigurationError);
    setMessage(null);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>AI TASK MANAGER</Text>
            <Text style={styles.title}>{mode === 'signIn' ? 'Welcome back' : 'Create your account'}</Text>
            <Text style={styles.subtitle}>
              {mode === 'signIn' ? 'Sign in to see and manage your tasks.' : 'Use email and password to get started.'}
            </Text>
          </View>
          <ErrorBanner message={error} />
          {message && <Text style={styles.success}>{message}</Text>}
          <View style={styles.form}>
            <Input
              autoCapitalize="none"
              autoComplete="email"
              editable={!busy}
              keyboardType="email-address"
              label="Email"
              onChangeText={setEmail}
              placeholder="you@example.com"
              value={email}
            />
            <Input
              autoCapitalize="none"
              autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
              editable={!busy}
              label="Password"
              onChangeText={setPassword}
              onSubmitEditing={() => void submit()}
              returnKeyType="done"
              secureTextEntry
              value={password}
            />
            <Button
              disabled={Boolean(supabaseConfigurationError)}
              label={mode === 'signIn' ? 'Sign in' : 'Sign up'}
              loading={busy}
              onPress={() => void submit()}
            />
            <Button
              disabled={busy}
              label={mode === 'signIn' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
              onPress={toggleMode}
              variant="secondary"
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: theme.colors.background, flex: 1 },
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center', padding: theme.spacing.lg, gap: theme.spacing.lg },
  heading: { gap: theme.spacing.sm },
  eyebrow: { color: theme.colors.primary, fontSize: theme.typography.small, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: theme.colors.text, fontSize: theme.typography.title, fontWeight: '700' },
  subtitle: { color: theme.colors.muted, fontSize: theme.typography.body, lineHeight: 24 },
  form: { gap: theme.spacing.md },
  success: { color: theme.colors.success, fontSize: theme.typography.small },
});
