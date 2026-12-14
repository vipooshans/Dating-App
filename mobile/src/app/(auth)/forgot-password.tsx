import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FormScreen } from '@/components/ui/form-screen';
import { NeonButton } from '@/components/ui/neon-button';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { ApiError, api, fieldErrors } from '@/services/api';

/** Two steps: request a code by email, then enter the code and a new password. */
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState(params.email ?? '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function requestCode() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFields({ email: 'Enter a valid email address' });
      return;
    }
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await api.auth.forgotPassword(email.trim());
      setStep('reset');
    } catch (err) {
      setFields(fieldErrors(err));
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    const next: Record<string, string> = {};
    if (!/^\d{6}$/.test(code.trim())) next.code = 'Enter the 6-digit code';
    if (password.length < 8) next.newPassword = 'Use at least 8 characters';
    setFields(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    setError(null);
    try {
      await api.auth.resetPassword({ email: email.trim(), code: code.trim(), newPassword: password });
      router.replace({
        pathname: '/sign-in',
        params: { email: email.trim(), notice: 'Password changed. Sign in with your new password.' },
      });
    } catch (err) {
      const byField = fieldErrors(err);
      setFields(byField);
      setError(Object.keys(byField).length ? null : err instanceof ApiError ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  if (step === 'request') {
    return (
      <FormScreen back title="Reset your password" subtitle="We'll email you a 6-digit code.">
        {error && !fields.email ? <Notice tone="error" message={error} /> : null}
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={fields.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={requestCode}
          placeholder="you@example.com"
        />
        <NeonButton title="Send code" onPress={requestCode} loading={busy} />
      </FormScreen>
    );
  }

  return (
    <FormScreen back title="Enter your code" subtitle={`If an account exists for ${email.trim()}, a code is on its way. It expires in 15 minutes.`}>
      {__DEV__ ? <Notice tone="info" message="Development build: the code is printed in the backend terminal." /> : null}
      {error ? <Notice tone="error" message={error} /> : null}
      <TextField
        label="6-digit code"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
        error={fields.code}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
      />
      <TextField
        label="New password"
        password
        value={password}
        onChangeText={setPassword}
        error={fields.newPassword}
        hint="At least 8 characters. You'll be signed out on every device."
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={reset}
      />
      <NeonButton title="Change password" onPress={reset} loading={busy} />
      <TextLink title="Send a new code" onPress={() => setStep('request')} disabled={busy} />
    </FormScreen>
  );
}
