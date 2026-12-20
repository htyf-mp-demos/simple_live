import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/text';
import Icon from 'react-native-vector-icons/Feather';

export function SyncRow({
  title,
  subtitle,
  icon,
  onPress,
  disabled,
  trailing,
  onLongPress,
}: {
  title: string;
  subtitle?: string;
  icon: string;
  onPress?: () => void;
  disabled?: boolean;
  trailing?: React.ReactNode;
  onLongPress?: () => void;
}) {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const content = (
    <>
      <Icon
        name={icon}
        size={24}
        color={disabled ? colors.disabled : colors.textSecondary}
      />
      <View style={styles.labels}>
        <Text style={styles.title}>{title}</Text>
        {subtitle !== undefined && (
          <Text style={styles.subtitle}>{subtitle}</Text>
        )}
      </View>
      {trailing ??
        (onPress ? (
          <Icon name="chevron-right" size={24} color={colors.textSecondary} />
        ) : null)}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <TouchableOpacity
      style={styles.row}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityState={{ disabled: !!disabled }}
    >
      {content}
    </TouchableOpacity>
  );
}
export function SyncSection({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  const styles = useThemeStyles(createStyles);

  return (
    <View style={styles.section}>
      {title && <Text style={styles.sectionTitle}>{title}</Text>}
      <View style={styles.card}>{children}</View>
    </View>
  );
}
export const createSyncStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 12, paddingBottom: 32 },
    message: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 22,
      margin: 12,
    },
    link: { color: colors.primary, fontSize: 14 },
    button: {
      minHeight: 44,
      paddingHorizontal: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    input: {
      backgroundColor: colors.surfaceLow,
      color: colors.text,
      padding: 16,
      borderRadius: 12,
      fontSize: 16,
      minHeight: 52,
      marginVertical: 8,
    },
  });
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    row: {
      minHeight: 64,
      paddingHorizontal: 16,
      paddingVertical: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      borderBottomColor: colors.divider,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    labels: { flex: 1 },
    title: { fontSize: 16, color: colors.text },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
      marginTop: 2,
    },
    section: { marginBottom: 12 },
    sectionTitle: { fontSize: 14, color: colors.textSecondary, padding: 12 },
    card: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      overflow: 'hidden',
    },
  });

export function useSyncStyles() {
  return useThemeStyles(createSyncStyles);
}
