import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { font, radius, space, useTheme } from './theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const t = useTheme();
  return <Ionicons name={name} size={size} color={color ?? t.text} accessibilityElementsHidden importantForAccessibility="no" />;
}

export function T({
  children,
  style,
  variant = 'body',
  color,
  numberOfLines,
  accessibilityRole,
}: {
  children: React.ReactNode;
  accessibilityRole?: 'header' | 'text';
  style?: StyleProp<TextStyle>;
  variant?: 'h1' | 'h2' | 'body' | 'label' | 'caption';
  color?: 'primary' | 'secondary' | 'accent' | 'danger' | 'success' | 'warning' | 'onAccent' | string;
  numberOfLines?: number;
}) {
  const t = useTheme();
  const map: Record<string, string> = {
    primary: t.text,
    secondary: t.textSecondary,
    accent: t.accentText,
    danger: t.danger,
    success: t.success,
    warning: t.warning,
    onAccent: t.onAccent,
  };
  return (
    <Text numberOfLines={numberOfLines} accessibilityRole={accessibilityRole} style={[font[variant], { color: color ? map[color] ?? color : t.text }, style]}>
      {children}
    </Text>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const bg = { primary: t.accent, secondary: t.surface, danger: t.surface, ghost: 'transparent' }[variant];
  const fg = { primary: t.onAccent, secondary: t.text, danger: t.danger, ghost: t.accentText }[variant];
  const border = { primary: t.accent, secondary: t.border, danger: t.dangerSoft, ghost: 'transparent' }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={off ? undefined : onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: border, opacity: off ? 0.55 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[font.label, { fontSize: 15, color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  dot,
  style,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  dot?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={4}
      style={[
        styles.chip,
        { backgroundColor: selected ? t.accent : t.surface, borderColor: selected ? t.accent : t.border },
        style,
      ]}
    >
      {dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
      <Text style={[font.label, { color: selected ? t.onAccent : t.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  return <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }, style]}>{children}</View>;
}

export function Row({
  icon,
  label,
  value,
  onPress,
  last,
  right,
}: {
  icon?: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
  right?: React.ReactNode;
}) {
  const t = useTheme();
  const content = (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.divider }]}>
      {icon ? <Icon name={icon} color={t.textSecondary} /> : null}
      <T color="secondary" style={{ flex: 1 }}>
        {label}
      </T>
      {value ? (
        <T variant="label" style={{ fontSize: 14, maxWidth: '60%', textAlign: 'right' }}>
          {value}
        </T>
      ) : null}
      {right}
      {onPress ? <Icon name="chevron-forward" size={18} color={t.textSecondary} /> : null}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}${value ? `: ${value}` : ''}`} onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    content
  );
}

/** Tampilan kosong / loading / error yang seragam: selalu punya pesan dan, bila bisa, aksi pemulihan. */
export function StateView({
  kind,
  title,
  message,
  actionLabel,
  onAction,
  compact,
}: {
  kind: 'empty' | 'loading' | 'error';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  const t = useTheme();
  const icon: IconName = kind === 'error' ? 'alert-circle-outline' : 'calendar-clear-outline';
  return (
    <View style={[styles.state, compact && { paddingVertical: space.xl }]} accessibilityLiveRegion="polite">
      {kind === 'loading' ? (
        <ActivityIndicator color={t.accentText} size="large" />
      ) : (
        <View style={[styles.stateIcon, { backgroundColor: kind === 'error' ? t.dangerSoft : t.accentSoft }]}>
          <Icon name={icon} size={26} color={kind === 'error' ? t.danger : t.accentText} />
        </View>
      )}
      <T variant="h2" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {message ? (
        <T color="secondary" style={{ textAlign: 'center', lineHeight: 21 }}>
          {message}
        </T>
      ) : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant={kind === 'error' ? 'secondary' : 'primary'} /> : null}
    </View>
  );
}

export function Banner({
  tone,
  title,
  message,
  actionLabel,
  onAction,
  loading,
}: {
  tone: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  loading?: boolean;
}) {
  const t = useTheme();
  const bg = { info: t.accentSoft, warning: t.warningSoft, danger: t.dangerSoft, success: t.successSoft }[tone];
  const fg = { info: t.accentText, warning: t.warning, danger: t.danger, success: t.success }[tone];
  const icon: IconName = { info: 'information-circle', warning: 'warning', danger: 'alert-circle', success: 'checkmark-circle' }[
    tone
  ] as IconName;
  return (
    <View style={[styles.banner, { backgroundColor: bg }]} accessibilityLiveRegion="polite">
      {loading ? <ActivityIndicator color={fg} /> : <Icon name={icon} color={fg} />}
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="label" color={fg} style={{ fontSize: 14 }}>
          {title}
        </T>
        {message ? (
          <T variant="caption" color={t.text} style={{ lineHeight: 17 }}>
            {message}
          </T>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={[styles.bannerAction, { borderColor: fg }]}
          hitSlop={6}
        >
          <T variant="label" color={fg}>
            {actionLabel}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Switch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={styles.switchHit}
    >
      <View style={[styles.switchTrack, { backgroundColor: value ? t.accent : t.border }]}>
        <View style={[styles.switchKnob, { left: value ? 21 : 3 }]} />
      </View>
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <T variant="label" color="secondary" style={{ marginBottom: space.sm }}>
      {children}
    </T>
  );
}

export function PressableCard(props: PressableProps & { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const { style, children, ...rest } = props;
  return (
    <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [style, { opacity: pressed ? 0.85 : 1 }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  state: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: 48 },
  stateIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg },
  bannerAction: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: 10, minHeight: 36, justifyContent: 'center' },
  switchHit: { width: 52, height: 44, alignItems: 'center', justifyContent: 'center' },
  switchTrack: { width: 44, height: 26, borderRadius: 13 },
  switchKnob: { position: 'absolute', top: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: '#FFFFFF' },
});
