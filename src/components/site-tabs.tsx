import { useThemeStyles, useAppTheme } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
import React, { useEffect, useRef } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from './text';
import { Site } from '../app/sites';
import { useHeaderLayout } from '../utils/header';

interface SiteTabsProps {
  sites: Site[];
  index: number;
  onIndexChange: (index: number) => void;
  action?: React.ReactNode;
  belowHeader?: boolean;
}

/** 首页/分类共用的原版 56 pt AppBar：24 pt 平台 Logo、20 pt 标签边距、文字宽度下划线。 */
export default function SiteTabs({
  sites,
  index,
  onIndexChange,
  action,
  belowHeader = false,
}: SiteTabsProps) {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const header = useHeaderLayout();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const positions = useRef<Record<number, number>>({});

  useEffect(() => {
    scroll.current?.scrollTo({
      x: Math.max(0, (positions.current[index] || 0) - 8),
      animated: true,
    });
  }, [index]);

  return (
    <View
      style={{
        paddingTop: belowHeader ? 0 : header.paddingTop,
        backgroundColor: colors.surface,
      }}
    >
      <View
        style={[
          styles.header,
          {
            paddingLeft: Math.max(8, header.paddingLeft),
            // 只约束与胶囊重叠的标题/操作组，列表仍使用完整可用宽度。
            paddingRight: Math.max(
              8,
              header.getRightInsetForRange(
                header.paddingTop + (belowHeader ? 56 : 0),
                header.paddingTop + (belowHeader ? 112 : 56),
              ),
            ),
          },
        ]}
      >
        <ScrollView
          ref={scroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabs}
        >
          {sites.map((site, itemIndex) => (
            <TouchableOpacity
              key={site.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: itemIndex === index }}
              accessibilityLabel={site.name}
              onLayout={event => {
                positions.current[itemIndex] = event.nativeEvent.layout.x;
              }}
              onPress={() => onIndexChange(itemIndex)}
              style={styles.tab}
            >
              <View style={styles.label}>
                <Image source={site.logo} style={styles.logo} />
                <Text
                  style={[styles.text, itemIndex === index && styles.selected]}
                >
                  {site.name}
                </Text>
                {itemIndex === index && <View style={styles.indicator} />}
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {action}
      </View>
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    header: { height: 56, flexDirection: 'row', alignItems: 'center' },
    tabs: { flex: 1, minWidth: 0 },
    tab: {
      height: 56,
      paddingHorizontal: 20,
      justifyContent: 'center',
      minWidth: 44,
    },
    label: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 8 },
    logo: { width: 24, height: 24, resizeMode: 'contain' },
    text: { fontSize: 14, color: colors.textSecondary },
    selected: { color: colors.primary },
    indicator: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      height: 3,
      borderTopLeftRadius: 3,
      borderTopRightRadius: 3,
      backgroundColor: colors.primary,
    },
  });
