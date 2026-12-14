import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { FormScreen } from '@/components/ui/form-screen';
import { NeonButton } from '@/components/ui/neon-button';
import { Notice } from '@/components/ui/notice';
import { TextField } from '@/components/ui/text-field';
import { api, ApiError, fieldErrors } from '@/services/api';

export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit() {
    const errs: Record<string, string> = {};
    if (!current) errs.currentPassword = 'Enter your current password';
    if (next.length < 8) errs.newPassword = 'Use at least 8 characters';
    else if (next !== confirm) errs.confirm = 'Passwords do not match';
    setFields(errs);
    setError(null);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      await api.auth.changePassword({ currentPassword: current, newPassword: next });
      Alert.alert('Password changed', 'Your other devices have been signed out.');
      router.back();
    } catch (err) {
      const byField = fieldErrors(err);
      if (err instanceof ApiError && err.code === 'WRONG_PASSWORD') byField.currentPassword = err.message;
      setFields(byField);
      setError(Object.keys(byField).length ? null : err instanceof Error ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <FormScreen back title="Change password" subtitle="Other devices will be signed out. This one stays signed in.">
      {error ? <Notice tone="error" message={error} /> : null}
      <TextField
        label="Current password"
        password
        value={current}
        onChangeText={setCurrent}
        error={fields.currentPassword}
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <TextField
        label="New password"
        password
        value={next}
        onChangeText={setNext}
        error={fields.newPassword}
        hint="At least 8 characters."
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField
        label="Confirm new password"
        password
        value={confirm}
        onChangeText={setConfirm}
        error={fields.confirm}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <NeonButton title="Change password" onPress={submit} loading={busy} />
    </FormScreen>
  );
}
