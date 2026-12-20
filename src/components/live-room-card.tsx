import { useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
// 直播间卡片组件
import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import type { TextStyle } from 'react-native';
import { Text } from './text';
import LinearGradient from 'react-native-linear-gradient';
import NetImage from './net-image';
import ShadowCard from './shadow-card';
import FollowSourceIcon from './follow-source-icon';
import SourceFontRuns, { sourceFontPaintStyle } from './source-font-runs';
import { Utils } from '../utils';
import { LiveRoomItem } from '../pages/home/core/model/liveRoomItem';
import { Site } from '../app/sites';

interface LiveRoomCardProps {
  site: Site;
  item: LiveRoomItem;
  onPress?: () => void;
}

// Measured regular14pt ink origin: a half physical pixel right/up on the3x
// iOS18.5 reference. Text metrics, wrapping and its20pt line box stay unchanged.
// Native12-case title glyph gates establish this bounded correction; other
// densities/typography still require their own native acceptance.
const titlePaintOrigin: TextStyle | undefined =
  Platform.OS === 'ios'
    ? { transform: [{ translateX: 0.25 / 2 + 1 / 6 }, { translateY: -1 / 6 }] }
    : undefined;
// The12pt username needs the same horizontal origin correction; its measured
// vertical baseline already matches. Keep this separate from the heat label.
const userPaintOrigin: TextStyle | undefined =
  Platform.OS === 'ios'
    ? { transform: [{ translateX: 0.25 / 2 + 1 / 6 }] }
    : undefined;

/** Original shared LiveRoomCard:110pt cover, measured20/17pt text boxes and
 * content-sized33pt heat gradient. Keeps caller-owned room navigation.
 * Measurements: Flutter3.47.1 public widget at320/402/600, light/dark blue/orange.
 */
const LiveRoomCard: React.FC<LiveRoomCardProps> = ({ item, onPress }) => {
  const styles = useThemeStyles(createStyles);

  return (
    <ShadowCard
      onTap={onPress}
      accessibilityLabel={`${item.title}，${item.userName}`}
    >
      <View style={styles.imageContainer}>
        <NetImage picUrl={item.cover} style={styles.image} fit="cover" />
        <View style={styles.gradient}>
          {/* Source decoration and content have separate responsibilities.
              Fabric's legacy gradient view must not own intrinsic padding. */}
          <LinearGradient
            pointerEvents="none"
            colors={['#00000000', '#000000dd']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.onlineContainer}>
            <FollowSourceIcon name="fire" size={14} color="#ffffff" />
            <Text style={[styles.onlineText, sourceFontPaintStyle(0.25)]}>
              <SourceFontRuns
                value={Utils.onlineToString(item.online)}
                size={12}
                spacing={0.25}
              />
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.titlePadding}>
        <Text
          style={[styles.title, titlePaintOrigin]}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          <SourceFontRuns value={item.title} size={14} spacing={0.25} />
        </Text>
      </View>
      <View style={styles.userPadding}>
        {/* Source Text keeps soft wrapping even with maxLines1/clip. iOS
            numberOfLines1 + clip instead fills the last line without wrapping
            its final word. Lay out wrapped text and expose just the first17pt. */}
        <View style={styles.userLineClip}>
          <Text style={[styles.userName, userPaintOrigin]}>
            <SourceFontRuns value={item.userName} size={12} spacing={0.25} />
          </Text>
        </View>
      </View>
    </ShadowCard>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    imageContainer: {
      position: 'relative',
      width: '100%',
      height: 110,
      overflow: 'hidden',
      borderTopLeftRadius: 8,
      borderTopRightRadius: 8,
    },
    image: {
      width: '100%',
      height: '100%',
    },
    gradient: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      paddingHorizontal: 4,
      paddingVertical: 8,
    },
    onlineContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
    },
    onlineText: {
      color: '#ffffff',
      fontSize: 12,
      lineHeight: 17,
      letterSpacing: 0.25,
      fontWeight: '400',
      marginLeft: 4,
    },
    titlePadding: {
      paddingHorizontal: 8,
      paddingTop: 8,
      paddingBottom: 4,
    },
    userPadding: { paddingHorizontal: 8, paddingBottom: 8 },
    userLineClip: { height: 17, overflow: 'hidden' },
    title: {
      fontSize: 14,
      lineHeight: 20,
      letterSpacing: 0.25,
      fontWeight: '400',
      alignSelf: 'flex-start',
      color: colors.text,
    },
    userName: {
      // Match Flutter's unbounded vertical layout before first-line clipping.
      // A normal child of the17pt clip receives a17pt measure constraint from
      // Yoga, which again turns the last visible line into clipping in TextKit.
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      fontSize: 12,
      color: '#9e9e9e',
      lineHeight: 17,
      letterSpacing: 0.25,
      fontWeight: '400',
    },
  });

export default LiveRoomCard;
