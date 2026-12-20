import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useAppTheme } from '../../app/theme';
import { normalizePageOrder } from '../../app/navigationLayout';
import { allHomePages } from '../../app/constants';
import { Sites } from '../../app/sites';
import PageHeader from '../../components/PageHeader';
import FixedReorderGroup, {
  SortItem,
} from '../../components/fixed-reorder-group';
import SourceIcon from '../../components/follow-source-icon';
import SourceFontRuns, {
  sourceFontPaintStyle,
} from '../../components/source-font-runs';
import { Text } from '../../components/text';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { LocalStorageService } from '../../services/LocalStorageService';

type Order = { home: string[]; site: string[] };
const homeIcons = {
  recommend: 'homeSmile',
  follow: 'heart',
  category: 'apps',
  user: 'userSmile',
} as const;

/** Original compact whole-row drag lists. Stored orders apply when the existing
 * navigation/platform consumers next mount, as the source restart note states. */
export default function IndexedSettingsPage() {
  const { colors } = useAppTheme();
  const storage = LocalStorageService.getInstance();
  const { showMessage, dialog } = useInTreeDialog();
  const [order, setOrder] = useState<Order>();
  const [busy, setBusy] = useState(false),
    [loadError, setLoadError] = useState(false);
  const live = useRef(true),
    saving = useRef(false),
    loadSequence = useRef(0);
  const current = useRef(order);
  current.current = order;
  const load = async () => {
    const sequence = ++loadSequence.current;
    setLoadError(false);
    try {
      const homeKeys = Object.keys(allHomePages),
        siteKeys = Object.keys(Sites.allSites);
      const [home, site] = await Promise.all([
        storage.getValue(LocalStorageService.kHomeSort, homeKeys.join(',')),
        storage.getValue(LocalStorageService.kSiteSort, siteKeys.join(',')),
      ]);
      if (live.current && loadSequence.current === sequence)
        setOrder({
          home: normalizePageOrder(home, homeKeys),
          site: normalizePageOrder(site, siteKeys),
        });
    } catch {
      if (live.current && loadSequence.current === sequence) setLoadError(true);
    }
  };
  useEffect(() => {
    live.current = true;
    void load();
    return () => {
      live.current = false;
      ++loadSequence.current;
    };
  }, []);
  const save = async (
    kind: keyof Order,
    id: string,
    index: number,
    expected: readonly string[],
  ) => {
    const before = current.current,
      ids = before?.[kind];
    if (
      !live.current ||
      saving.current ||
      !before ||
      !ids ||
      ids.length !== expected.length ||
      ids.some((value, i) => value !== expected[i])
    )
      return;
    const from = ids.indexOf(id);
    if (
      from < 0 ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= ids.length ||
      from === index
    )
      return;
    const next = [...ids];
    next.splice(index, 0, next.splice(from, 1)[0]);
    saving.current = true;
    setBusy(true);
    try {
      await storage.setValue(
        kind === 'home'
          ? LocalStorageService.kHomeSort
          : LocalStorageService.kSiteSort,
        next.join(','),
      );
      if (live.current) setOrder({ ...before, [kind]: next });
    } finally {
      saving.current = false;
      if (live.current) setBusy(false);
    }
  };
  const sections = [
    {
      id: 'home',
      items: (order?.home ?? []).map(id => ({
        id,
        label: allHomePages[id].title,
        leading: (
          <SourceIcon
            name={homeIcons[id as keyof typeof homeIcons]}
            color={colors.textSecondary}
          />
        ),
      })),
      onMove: (id: string, index: number, expected: readonly string[]) =>
        save('home', id, index, expected),
    },
    {
      id: 'site',
      items: (order?.site ?? []).map(id => ({
        id,
        label: Sites.allSites[id].name,
        leading: (
          <Image
            source={Sites.allSites[id].logo}
            style={styles.logo}
            accessible={false}
          />
        ),
      })),
      onMove: (id: string, index: number, expected: readonly string[]) =>
        save('site', id, index, expected),
    },
  ];
  const renderItem = (item: SortItem) => (
    <>
      <View style={styles.leading}>{item.leading}</View>
      <View style={styles.label}>
        <Text
          style={[
            styles.rowText,
            { color: colors.text },
            sourceFontPaintStyle(0.5),
          ]}
        >
          <SourceFontRuns value={item.label} size={16} spacing={0.5} />
        </Text>
      </View>
      <SourceIcon name="dragHandle" color={colors.textSecondary} />
    </>
  );
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FixedReorderGroup
        sections={sections}
        enabled={!!order && !busy}
        rowHeight={48}
        rowStyle={styles.row}
        cardStyle={{ ...styles.card, backgroundColor: colors.settingsCard }}
        cardOutline={styles.cardOutline}
        proxyColor={colors.background}
        renderItem={renderItem}
        onError={() => {
          void showMessage('错误', '排序保存失败，请重试');
        }}
      >
        {(lists, scroll, dragging, measure) => (
          <>
            <PageHeader title="主页设置" />
            <GestureDetector gesture={scroll}>
              <ScrollView
                testID="indexed-sort-scroll"
                scrollEnabled={!dragging}
                contentContainerStyle={styles.content}
                onScroll={measure}
                scrollEventThrottle={16}
              >
                {loadError ? (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="重新加载排序"
                    onPress={() => {
                      void load();
                    }}
                  >
                    <Text style={{ color: colors.text }}>
                      排序加载失败，点击重试
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <>
                    <Text
                      style={[
                        styles.heading,
                        styles.firstHeading,
                        { color: colors.text },
                        sourceFontPaintStyle(0.1),
                      ]}
                    >
                      <SourceFontRuns
                        value="主页排序 (长按拖动排序，重启后生效)"
                        size={14}
                        spacing={0.1}
                      />
                    </Text>
                    {lists.home}
                    <Text
                      style={[
                        styles.heading,
                        styles.nextHeading,
                        { color: colors.text },
                        sourceFontPaintStyle(0.1),
                      ]}
                    >
                      <SourceFontRuns
                        value="平台排序 (长按拖动排序，重启后生效)"
                        size={14}
                        spacing={0.1}
                      />
                    </Text>
                    {lists.site}
                  </>
                )}
              </ScrollView>
            </GestureDetector>
          </>
        )}
      </FixedReorderGroup>
      {dialog}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 12 },
  heading: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    letterSpacing: 0.1,
    paddingHorizontal: 12,
  },
  firstHeading: { paddingBottom: 12 },
  nextHeading: { paddingTop: 24, paddingBottom: 12 },
  card: {
    borderRadius: 8,
  },
  cardOutline: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(158,158,158,0.09803921568627451)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 24,
  },
  leading: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 24, height: 24 },
  label: { flex: 1, marginLeft: 12, marginRight: 12 },
  rowText: {
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    fontWeight: '400',
  },
});
