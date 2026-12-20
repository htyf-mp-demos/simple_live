import React from 'react';
import { View, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Text } from './text';
import { useThemeStyles, useAppTheme } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
import { FollowUser } from '../models/FollowUser';
import { Sites } from '../app/sites';
import NetImage from './net-image';
import FollowSourceIcon from './follow-source-icon';
import SourceFontRuns, { sourceFontPaintStyle } from './source-font-runs';

interface FollowUserItemProps {
  item: FollowUser;
  onRemove?: () => void;
  onTap?: () => void;
  onLongPress?: () => void;
  playing?: boolean;
}

/** Source FollowUserItem/ListTile presentation, shared by follows and player list. */
export default function FollowUserItem({
  item,
  onRemove,
  onTap,
  onLongPress,
  playing = false,
}: FollowUserItemProps) {
  const styles = useThemeStyles(createStyles),
    { colors } = useAppTheme();
  const site = Sites.allSites[item.siteId];
  const status = item.liveStatus || 0,
    live = status === 2;
  const duration = (start?: string) => {
    if (!start || start === '0') return '';
    const text = start.trim();
    if (!/^[+-]?\d+$/.test(text)) return '--小时--分钟';
    const timestamp = Number(text);
    if (!Number.isFinite(timestamp)) return '--小时--分钟';
    const seconds = Math.floor(Date.now() / 1000) - timestamp;
    // Dart ~/ truncates and its remainder with a positive divisor is nonnegative.
    const hours = Math.trunc(seconds / 3600),
      minutes = Math.trunc((((seconds % 3600) + 3600) % 3600) / 60);
    if (hours === 0 && minutes === 0) return '不足1分钟';
    return `${hours > 0 ? `${hours}小时` : ''}${minutes > 0 ? `${minutes}分钟` : ''}`;
  };
  return (
    <TouchableOpacity
      style={styles.container}
      onPress={onTap}
      onLongPress={onLongPress}
      activeOpacity={0.7}
      accessibilityActions={
        onRemove || onLongPress
          ? [
              ...(onLongPress
                ? [{ name: 'longpress' as const, label: '设置标签' }]
                : []),
              ...(onRemove
                ? [{ name: 'delete' as const, label: '取消关注' }]
                : []),
            ]
          : undefined
      }
      onAccessibilityAction={
        onRemove || onLongPress
          ? event => {
              if (event.nativeEvent.actionName === 'delete') onRemove?.();
              else if (event.nativeEvent.actionName === 'activate') onTap?.();
              else if (event.nativeEvent.actionName === 'longpress')
                onLongPress?.();
            }
          : undefined
      }
    >
      {item.face ? (
        <NetImage picUrl={item.face} width={48} height={48} borderRadius={24} />
      ) : (
        <Image
          source={require('../assets/images/logo.png')}
          style={styles.avatar}
        />
      )}
      <View style={styles.content}>
        <View style={styles.titleRow}>
          <Text style={[styles.userName, sourceFontPaintStyle(0.5)]}>
            <SourceFontRuns value={item.userName} size={16} spacing={0.5} />
          </Text>
          {status !== 0 && (
            <View style={styles.status}>
              <View
                style={[
                  styles.dot,
                  { backgroundColor: live ? '#4caf50' : '#9e9e9e' },
                ]}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: live ? colors.onSurface : '#9e9e9e' },
                ]}
              >
                {live ? '直播中' : '未开播'}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.subtitle}>
          {!!site && (
            <>
              <Image source={site.logo} style={styles.siteLogo} />
              <Text style={styles.siteName}>{site.name}</Text>
            </>
          )}
          {playing ? (
            <Text style={styles.playingText}>正在观看</Text>
          ) : live && item.liveStartTime != null ? (
            <Text style={styles.liveTime}>
              开播了{duration(item.liveStartTime)}
            </Text>
          ) : null}
        </View>
      </View>
      {playing ? (
        <View style={styles.playingTrailing}>
          <FollowSourceIcon name="play" color={colors.textSecondary} />
        </View>
      ) : (
        !!onRemove && (
          <TouchableOpacity
            onPress={onRemove}
            style={styles.removeButton}
            accessibilityRole="button"
            accessibilityLabel={`取消关注${item.userName}`}
          >
            <FollowSourceIcon name="dislike" color={colors.textSecondary} />
          </TouchableOpacity>
        )
      )}
    </TouchableOpacity>
  );
}

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 72,
      paddingLeft: 16,
      paddingRight: 4,
      paddingVertical: 8,
    },
    avatar: { width: 48, height: 48 },
    content: { flex: 1, marginLeft: 16, marginRight: 16 },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      minHeight: 24,
    },
    userName: {
      fontSize: 16,
      lineHeight: 24,
      letterSpacing: 0.5,
      fontWeight: '400',
      color: c.onSurface,
      flexShrink: 1,
    },
    status: { flexDirection: 'row', alignItems: 'center', marginLeft: 12 },
    dot: { width: 8, height: 8, borderRadius: 12, marginRight: 4 },
    statusText: { fontSize: 12, lineHeight: 18, letterSpacing: 0.5 },
    subtitle: {
      top: 1,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      minHeight: 20,
      rowGap: 1,
    },
    siteLogo: { width: 20, height: 20, marginRight: 4 },
    siteName: {
      fontSize: 12,
      lineHeight: 120 / 7,
      letterSpacing: 0.25,
      color: '#9e9e9e',
    },
    playingText: {
      marginLeft: 8,
      fontSize: 12,
      lineHeight: 120 / 7,
      letterSpacing: 0.25,
      color: c.primary,
      fontWeight: 'bold',
    },
    liveTime: {
      marginLeft: 8,
      fontSize: 12,
      lineHeight: 120 / 7,
      letterSpacing: 0.25,
      color: '#9e9e9e',
    },
    removeButton: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    playingTrailing: {
      width: 64,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
