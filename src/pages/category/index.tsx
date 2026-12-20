import { useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Sites, Site } from '../../app/sites';
import { LocalStorageService } from '../../services/LocalStorageService';
import { normalizePageOrder } from '../../app/navigationLayout';
import SiteTabs from '../../components/site-tabs';
import SitePager from '../../components/site-pager';
import CategoryList from './category-list';

/** 与原版分类 TabBarView 对应；站点切换保留分类选择和滚动状态。 */
export default function CategoryPage() {
  const styles = useThemeStyles(createStyles);

  const [sites, setSites] = useState<Site[]>([]);
  const [index, setIndex] = useState(0);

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

  return (
    <View style={styles.container}>
      <SiteTabs sites={sites} index={index} onIndexChange={setIndex} />
      <SitePager
        siteIds={sites.map(site => site.id)}
        index={index}
        onIndexChange={setIndex}
        renderPage={id => <CategoryList site={Sites.allSites[id]} />}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
  });
