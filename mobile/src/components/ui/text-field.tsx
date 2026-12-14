import Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { Colors, Radius, Spacing, Typography } from '@/constants/theme';

type Props = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  /** Masks the value and adds a show/hide toggle. */
  password?: boolean;
};

/** Ref type for focusing a TextField from the parent (`useRef<TextFieldRef>(null)`). */
export type TextFieldRef = TextInputInstance;

/** Labelled glass input with inline error and optional password visibility toggle. */
export const TextField = forwardRef<TextFieldRef, Props>(function TextField(
  { label, error, hint, password, style, ...input },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={styles.root}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          focused && styles.boxFocused,
          error ? styles.boxError : null,
        ]}>
        <TextInput
          ref={ref}
          placeholderTextColor={Colors.textMuted}
          selectionColor={Colors.purple}
          autoCorrect={false}
          accessibilityLabel={label}
          secureTextEntry={password && !revealed}
          {...input}
          onFocus={(e) => {
            setFocused(true);
            input.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            input.onBlur?.(e);
          }}
          style={[styles.input, style]}
        />
        {password ? (
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}>
            <Ionicons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={20} color={Colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { gap: Spacing.xs, flexGrow: 1 },
  label: { ...Typography.caption, color: Colors.textSecondary },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 52,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorderMuted,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  boxFocused: { borderColor: Colors.purple, backgroundColor: 'rgba(168,85,247,0.08)' },
  boxError: { borderColor: Colors.danger },
  input: { flex: 1, color: Colors.text, fontSize: 16, paddingVertical: Spacing.md },
  error: { ...Typography.caption, color: Colors.danger },
  hint: { ...Typography.caption, color: Colors.textMuted },
});
