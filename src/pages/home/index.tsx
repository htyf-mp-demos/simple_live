import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/Feather';
import { Sites, Site } from '../../app/sites';
import { LocalStorageService } from '../../services/LocalStorageService';
import { normalizePageOrder } from '../../app/navigationLayout';
import SiteTabs from '../../components/site-tabs';
import SitePager from '../../components/site-pager';
import HomeList from './home-list';

/** 原版首页：按保存顺序展示平台、横滑切换，已访问的列表保留位置与分页。 */
export default function HomePage() {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const [sites, setSites] = useState<Site[]>([]);
  const [index, setIndex] = useState(0);
  const navigation = useNavigation<any>();

  useEffect(() => {
    let mounted = true;
    const keys = Object.keys(Sites.allSites);
    LocalStorageService.getInstance()
      .getValue(LocalStorageService.kSiteSort, keys.join(','))
      .then(value => {
        if (mounted)
          setSites(Sites.getSupportSites(normalizePageOrder(value, keys)));
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (!sites.length)
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );

  return (
    <View style={styles.container}>
      <SiteTabs
        sites={sites}
        index={index}
        onIndexChange={setIndex}
        action={
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="搜索"
            style={styles.search}
            onPress={() => navigation.navigate('search')}
          >
            <Icon name="search" size={24} color={colors.text} />
          </TouchableOpacity>
        }
      />
      <SitePager
        siteIds={sites.map(site => site.id)}
        index={index}
        onIndexChange={setIndex}
        renderPage={(id, active) => (
          <HomeList site={Sites.allSites[id]} active={active} />
        )}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    loading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    search: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
