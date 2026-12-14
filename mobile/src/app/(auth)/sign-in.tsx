import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BrandMark } from '@/components/ui/brand-mark';
import { FormScreen } from '@/components/ui/form-screen';
import { NeonButton } from '@/components/ui/neon-button';
import { Notice } from '@/components/ui/notice';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { fieldErrors } from '@/services/api';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const params = useLocalSearchParams<{ email?: string; notice?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const passwordRef = useRef<TextFieldRef>(null);

  async function submit() {
    if (!email.trim() || !password) {
      setFields({ ...(email.trim() ? {} : { email: 'Enter your email' }), ...(password ? {} : { password: 'Enter your password' }) });
      return;
    }
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await signIn(email, password);
      // The route guard switches to the signed-in screens.
    } catch (err) {
      setFields(fieldErrors(err));
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <FormScreen title="Welcome back" subtitle="Sign in to see who's near you." header={<BrandMark />}>
      {params.notice ? <Notice tone="success" message={params.notice} /> : null}
      {error && !Object.keys(fields).length ? <Notice tone="error" message={error} /> : null}

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        error={fields.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        placeholder="you@example.com"
      />
      <TextField
        ref={passwordRef}
        label="Password"
        password
        value={password}
        onChangeText={setPassword}
        error={fields.password}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <View style={styles.forgot}>
        <TextLink
          title="Forgot password?"
          align="flex-end"
          onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim() } })}
        />
      </View>

      <NeonButton title="Sign in" onPress={submit} loading={busy} />

      <View style={styles.footer}>
        <Text style={styles.footerText}>New to LoveMap?</Text>
        <TextLink title="Create an account" onPress={() => router.push('/sign-up')} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  forgot: { marginTop: -Spacing.sm },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: Spacing.xs },
  footerText: { ...Typography.caption, fontSize: 14, color: Colors.textSecondary },
});
