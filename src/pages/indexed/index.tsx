import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import { allHomePages } from '../../app/constants';
import {
  getNavigationLayout,
  normalizePageOrder,
} from '../../app/navigationLayout';
import { LocalStorageService } from '../../services/LocalStorageService';
import HomePage from '../home';
import FollowUserPage from '../follow-user';
import CategoryPage from '../category';
import MinePage from '../mine';

const Tab = createBottomTabNavigator();
const pages = [HomePage, FollowUserPage, CategoryPage, MinePage];

/** React Navigation 保持路由和返回语义；仅替换栏的呈现以对应原版无标签导航。 */
function NavigationBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { landscape, barHeight, railWidth } = getNavigationLayout(
    width,
    height,
  );
  return (
    <View
      style={[
        styles.bar,
        landscape
          ? {
              width: railWidth + insets.left,
              paddingLeft: insets.left,
              paddingTop: insets.top + 8,
              paddingBottom: insets.bottom,
              borderRightWidth: StyleSheet.hairlineWidth,
            }
          : {
              height: barHeight + insets.bottom,
              paddingBottom: insets.bottom,
              flexDirection: 'row',
            },
      ]}
    >
      {state.routes.map((route, index) => {
        const selected = state.index === index;
        const option = descriptors[route.key].options;
        const page = allHomePages[route.name];
        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={page.title}
            accessibilityState={{ selected }}
            testID={option.tabBarButtonTestID}
            style={[
              styles.item,
              landscape ? styles.railItem : styles.bottomItem,
            ]}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!selected && !event.defaultPrevented)
                navigation.navigate(route.name, route.params);
            }}
            onLongPress={() =>
              navigation.emit({ type: 'tabLongPress', target: route.key })
            }
          >
            <View style={[styles.indicator, selected && styles.selected]}>
              <Icon
                name={page.iconName}
                size={24}
                color={
                  selected ? colors.onSecondaryContainer : colors.textSecondary
                }
              />
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** 原版按保存顺序延迟创建主页；旋转只改变导航位置，不重建已访问页面。 */
export default function IndexedPage() {
  const styles = useThemeStyles(createStyles);

  const [order, setOrder] = useState<string[] | null>(null);
  const { width, height } = useWindowDimensions();
  const { landscape } = getNavigationLayout(width, height);
  useEffect(() => {
    let mounted = true;
    const keys = Object.keys(allHomePages);
    LocalStorageService.getInstance()
      .getValue(LocalStorageService.kHomeSort, keys.join(','))
      .then(value => {
        if (mounted) setOrder(normalizePageOrder(value, keys));
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (!order) return <View style={styles.loading} />;
  return (
    <Tab.Navigator
      tabBar={props => <NavigationBar {...props} />}
      screenOptions={{
        headerShown: false,
        lazy: true,
        tabBarPosition: landscape ? 'left' : 'bottom',
      }}
    >
      {order.map(key => (
        <Tab.Screen
          key={key}
          name={key}
          component={pages[allHomePages[key].index]}
          options={{ title: allHomePages[key].title }}
        />
      ))}
    </Tab.Navigator>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    loading: { flex: 1, backgroundColor: colors.surface },
    bar: {
      backgroundColor: colors.surfaceContainer,
      borderRightColor: 'rgba(128,128,128,0.2)',
    },
    item: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 44,
      minHeight: 44,
    },
    bottomItem: { flex: 1 },
    railItem: { height: 72 },
    indicator: {
      width: 64,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selected: { backgroundColor: colors.secondaryContainer },
  });
