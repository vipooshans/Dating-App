import { router } from 'expo-router';
import { useState } from 'react';

import { FormScreen } from '@/components/ui/form-screen';
import { NeonButton } from '@/components/ui/neon-button';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { useAuth } from '@/context/auth-context';
import { api, ApiError } from '@/services/api';

export default function VerifyEmailScreen() {
  const { user, setUser } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function verify() {
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { user: updated } = await api.auth.verifyEmail(code);
      setUser(updated);
      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  async function resend() {
    setResending(true);
    setError(null);
    setInfo(null);
    try {
      await api.auth.resendVerification();
      setCode('');
      setInfo('A new code is on its way. Earlier codes no longer work.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setResending(false);
    }
  }

  return (
    <FormScreen
      back
      title="Verify your email"
      subtitle={`Enter the 6-digit code we sent to ${user?.email ?? 'your email'}. It expires in 15 minutes.`}>
      {__DEV__ ? <Notice tone="info" message="Development build: the code is printed in the backend terminal." /> : null}
      {info ? <Notice tone="success" message={info} /> : null}
      <TextField
        label="6-digit code"
        value={code}
        onChangeText={(v) => setCode(v.replace(/\D/g, ''))}
        error={error ?? undefined}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        returnKeyType="go"
        onSubmitEditing={verify}
      />
      <NeonButton title="Verify email" onPress={verify} loading={busy} />
      <TextLink title={resending ? 'Sending…' : 'Send a new code'} onPress={resend} disabled={resending || busy} />
    </FormScreen>
  );
}
