import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FormScreen } from '@/components/ui/form-screen';
import { NeonButton } from '@/components/ui/neon-button';
import { Notice } from '@/components/ui/notice';
import { TextField, type TextFieldRef } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { fieldErrors } from '@/services/api';

const MIN_PASSWORD = 8;

/** Builds YYYY-MM-DD from the three inputs, or null if it isn't a real calendar date. */
function toIsoDate(day: string, month: string, year: string): string | null {
  const d = Number(day);
  const m = Number(month);
  const y = Number(year);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y) || year.length !== 4) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

function ageFrom(iso: string): number {
  const dob = new Date(`${iso}T00:00:00Z`);
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  if (now.getUTCMonth() < dob.getUTCMonth() || (now.getUTCMonth() === dob.getUTCMonth() && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export default function SignUpScreen() {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const emailRef = useRef<TextFieldRef>(null);
  const passwordRef = useRef<TextFieldRef>(null);
  const dayRef = useRef<TextFieldRef>(null);
  const monthRef = useRef<TextFieldRef>(null);
  const yearRef = useRef<TextFieldRef>(null);

  function validate(): { dateOfBirth: string } | null {
    const next: Record<string, string> = {};
    if (!fullName.trim()) next.fullName = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address';
    if (password.length < MIN_PASSWORD) next.password = `Use at least ${MIN_PASSWORD} characters`;
    const dateOfBirth = toIsoDate(day, month, year);
    if (!dateOfBirth) next.dateOfBirth = 'Enter a valid date of birth';
    else if (ageFrom(dateOfBirth) < 18) next.dateOfBirth = 'You must be at least 18 to use LoveMap';
    else if (ageFrom(dateOfBirth) > 120) next.dateOfBirth = 'Enter a valid date of birth';
    setFields(next);
    return Object.keys(next).length || !dateOfBirth ? null : { dateOfBirth };
  }

  async function submit() {
    setError(null);
    const valid = validate();
    if (!valid) return;
    setBusy(true);
    try {
      await signUp({ fullName: fullName.trim(), email: email.trim(), password, dateOfBirth: valid.dateOfBirth });
      // Route guard switches to the app; the email verification prompt is shown there.
    } catch (err) {
      const byField = fieldErrors(err);
      setFields(byField);
      setError(Object.keys(byField).length ? null : err instanceof Error ? err.message : 'Something went wrong');
      setBusy(false);
    }
  }

  return (
    <FormScreen back title="Create your account" subtitle="It takes a minute. You can add photos and interests next.">
      {error ? <Notice tone="error" message={error} /> : null}

      <TextField
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        error={fields.fullName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
      />
      <TextField
        ref={emailRef}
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
        hint={`At least ${MIN_PASSWORD} characters. A short phrase is easy to remember and hard to guess.`}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => dayRef.current?.focus()}
      />

      <View style={styles.dobBlock}>
        <View style={styles.dobRow}>
          <View style={styles.dobSmall}>
            <TextField
              ref={dayRef}
              label="Day"
              value={day}
              onChangeText={(v) => {
                setDay(v.replace(/\D/g, ''));
                if (v.length === 2) monthRef.current?.focus();
              }}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="DD"
            />
          </View>
          <View style={styles.dobSmall}>
            <TextField
              ref={monthRef}
              label="Month"
              value={month}
              onChangeText={(v) => {
                setMonth(v.replace(/\D/g, ''));
                if (v.length === 2) yearRef.current?.focus();
              }}
              keyboardType="number-pad"
              maxLength={2}
              placeholder="MM"
            />
          </View>
          <View style={styles.dobYear}>
            <TextField
              ref={yearRef}
              label="Year"
              value={year}
              onChangeText={(v) => setYear(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="YYYY"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          </View>
        </View>
        <Text style={fields.dateOfBirth ? styles.dobError : styles.dobHint}>
          {fields.dateOfBirth ?? 'Date of birth. LoveMap is for adults 18+. Only your age is shown to others.'}
        </Text>
      </View>

      <NeonButton title="Create account" onPress={submit} loading={busy} />

      <View style={styles.footer}>
        <Text style={styles.footerText}>Already have an account?</Text>
        <TextLink title="Sign in" onPress={() => router.back()} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  dobBlock: { gap: Spacing.xs },
  dobRow: { flexDirection: 'row', gap: Spacing.md },
  dobSmall: { flex: 1 },
  dobYear: { flex: 1.6 },
  dobHint: { ...Typography.caption, color: Colors.textMuted },
  dobError: { ...Typography.caption, color: Colors.danger },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: Spacing.xs },
  footerText: { ...Typography.caption, fontSize: 14, color: Colors.textSecondary },
});
