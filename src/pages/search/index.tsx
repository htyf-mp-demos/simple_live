import React, {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { Keyboard, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Feather';
import { Sites, Site } from '../../app/sites';
import { normalizePageOrder } from '../../app/navigationLayout';
import { useAppTheme, useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import { useHeaderLayout } from '../../utils/header';
import { LocalStorageService } from '../../services/LocalStorageService';
import { SearchMode, SearchSession } from '../../services/SearchSession';
import { ThemeTextInput } from '../../components/theme-controls';
import SiteTabs from '../../components/site-tabs';
import SitePager from '../../components/site-pager';
import InTreeOverlay from '../../components/in-tree-overlay';
import SearchResults from './results';

/** 沿用原版房间/主播模式与平台排序，各平台结果保活，新关键词清理旧查询。 */
export default function SearchPage() {
  const [sites, setSites] = useState<Site[] | null>(null);
  const { colors } = useAppTheme();
  useEffect(() => {
    let mounted = true;
    const ids = Object.keys(Sites.allSites);
    void LocalStorageService.getInstance()
      .getValue(LocalStorageService.kSiteSort, ids.join(','))
      .then(value => {
        if (mounted)
          setSites(Sites.getSupportSites(normalizePageOrder(value, ids)));
      });
    return () => {
      mounted = false;
    };
  }, []);
  return sites ? (
    <SearchContent sites={sites} />
  ) : (
    <View style={{ flex: 1, backgroundColor: colors.background }} />
  );
}
function SearchContent({ sites }: { sites: Site[] }) {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();
  const header = useHeaderLayout();
  const navigation = useNavigation();
  const session = useMemo(
    () =>
      new SearchSession(
        Object.fromEntries(sites.map(site => [site.id, site.liveSite])),
      ),
    [sites],
  );
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const [text, setText] = useState(''),
    [mode, setMode] = useState<SearchMode>(0),
    [menu, setMenu] = useState(false);
  useEffect(() => session.dispose, [session]);
  const index = Math.max(
    0,
    sites.findIndex(site => site.id === state.siteId),
  );
  const search = (nextMode = mode) => {
    Keyboard.dismiss();
    void session.submit(text, nextMode);
  };
  const headerLeft = Math.max(12, header.paddingLeft);
  return (
    <View style={styles.container}>
      <View
        style={{
          paddingTop: header.paddingTop,
          backgroundColor: colors.surface,
        }}
      >
        <View
          style={[
            styles.toolbar,
            {
              paddingLeft: headerLeft,
              paddingRight: Math.max(
                12,
                header.getRightInsetForRange(
                  header.paddingTop,
                  header.paddingTop + 56,
                ),
              ),
            },
          ]}
        >
          <View style={styles.field}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="返回"
              onPress={() => navigation.goBack()}
              style={styles.icon}
            >
              <Icon name="arrow-left" size={24} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`搜索类型，${mode === 0 ? '房间' : '主播'}`}
              onPress={() => {
                Keyboard.dismiss();
                setMenu(true);
              }}
              style={styles.mode}
            >
              <Text style={styles.modeText}>
                {mode === 0 ? '房间' : '主播'}
              </Text>
              <Icon
                name="chevron-down"
                size={16}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
            <ThemeTextInput
              accessibilityLabel="搜索关键词"
              placeholder="搜点什么吧"
              value={text}
              onChangeText={setText}
              style={styles.input}
              onSubmitEditing={() => search()}
              returnKeyType="search"
              autoFocus
              autoCorrect={false}
            />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="搜索"
              onPress={() => search()}
              style={styles.icon}
            >
              <Icon name="search" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
      <SiteTabs
        belowHeader
        sites={sites}
        index={index}
        onIndexChange={value => {
          void session.selectSite(sites[value].id);
        }}
      />
      <SitePager
        scrollEnabled={false}
        siteIds={sites.map(site => site.id)}
        index={index}
        onIndexChange={value => {
          void session.selectSite(sites[value].id);
        }}
        renderPage={id => (
          <SearchResults
            site={Sites.allSites[id]}
            paging={state.pages[id].paging}
            keyword={state.keyword}
            mode={state.mode}
          />
        )}
      />
      <InTreeOverlay visible={menu} onRequestClose={() => setMenu(false)}>
        <TouchableOpacity
          accessible={false}
          activeOpacity={1}
          style={styles.backdrop}
          onPress={() => setMenu(false)}
        />
        <View
          style={[
            styles.menu,
            { top: header.paddingTop + 8, left: headerLeft + 44 },
          ]}
        >
          {([0, 1] as const).map(value => (
            <TouchableOpacity
              key={value}
              accessibilityRole="menuitem"
              accessibilityState={{ selected: value === mode }}
              style={styles.menuItem}
              onPress={() => {
                setMode(value);
                setMenu(false);
                search(value);
              }}
            >
              <Text style={styles.modeText}>
                {value === 0 ? '房间' : '主播'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </InTreeOverlay>
    </View>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    toolbar: { height: 56, justifyContent: 'center' },
    field: {
      height: 48,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: 24,
      flexDirection: 'row',
      alignItems: 'center',
    },
    icon: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    mode: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingRight: 8,
      height: 44,
    },
    modeText: { color: colors.text, fontSize: 16 },
    input: {
      flex: 1,
      minWidth: 0,
      padding: 0,
      fontSize: 16,
      color: colors.text,
      height: 44,
    },
    backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    menu: {
      position: 'absolute',
      minWidth: 96,
      backgroundColor: colors.surfaceHigh,
      borderRadius: 4,
      paddingVertical: 8,
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 8,
    },
    menuItem: { height: 48, paddingHorizontal: 16, justifyContent: 'center' },
  });
