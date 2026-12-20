import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Site } from '../../app/sites';
import { getRoomGridLayout } from '../../app/navigationLayout';
import { PagedList } from '../../services/PagedList';
import LiveRoomCard from '../../components/live-room-card';
import PageStatus from '../../components/page-status';
import { LiveRoomItem } from './core/model/liveRoomItem';

/** 推荐列表保留分页和位置；再次点击首页时，按原版先回顶、已在顶部则刷新。 */
export default function HomeList({
  site,
  active = true,
}: {
  site: Site;
  active?: boolean;
}) {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const navigation = useNavigation<BottomTabNavigationProp<any>>();
  const list = useRef<FlatList<LiveRoomItem>>(null);
  const offset = useRef(0);
  const [width, setWidth] = useState(0);
  const paging = useMemo(
    () =>
      new PagedList<LiveRoomItem>(page =>
        site.liveSite.getRecommendRooms(page),
      ),
    [site.liveSite],
  );
  const state = useSyncExternalStore(paging.subscribe, paging.getSnapshot);
  const { columns, itemWidth } = getRoomGridLayout(width);

  useEffect(() => {
    void paging.refresh();
    return paging.cancel;
  }, [paging]);

  useEffect(
    () =>
      navigation.addListener('tabPress', () => {
        if (!active || !navigation.isFocused()) return;
        if (offset.current > 0)
          list.current?.scrollToOffset({ offset: 0, animated: true });
        else void paging.refresh();
      }),
    [active, navigation, paging],
  );

  const openRoom = useCallback(
    (item: LiveRoomItem) => {
      navigation.navigate('RoomPlayer', {
        site_id: site.id,
        roomId: item.roomId,
      });
    },
    [navigation, site.id],
  );

  return (
    <View
      style={styles.container}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <FlatList
          ref={list}
          contentOffset={{ x: 0, y: offset.current }}
          key={columns}
          data={state.items}
          keyExtractor={(item, index) => `${item.roomId}_${index}`}
          numColumns={columns}
          renderItem={({ item }) => (
            <View style={{ width: itemWidth, marginBottom: 12 }}>
              <LiveRoomCard
                site={site}
                item={item}
                onPress={() => openRoom(item)}
              />
            </View>
          )}
          contentContainerStyle={[
            styles.list,
            state.items.length === 0 && styles.emptyList,
          ]}
          columnWrapperStyle={styles.row}
          refreshControl={
            <RefreshControl
              refreshing={state.refreshing}
              onRefresh={paging.refresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          onScroll={event => {
            offset.current = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={32}
          onEndReached={() => {
            if (!state.error && state.items.length) void paging.loadMore();
          }}
          onEndReachedThreshold={0.5}
          ListEmptyComponent={
            state.loading ? undefined : (
              <PageStatus error={state.error} onRefresh={paging.refresh} />
            )
          }
          ListFooterComponent={
            state.items.length ? (
              state.loading ? (
                <ActivityIndicator
                  style={styles.footer}
                  color={colors.primary}
                />
              ) : state.error ? (
                <TouchableOpacity
                  style={styles.footer}
                  accessibilityRole="button"
                  onPress={paging.loadMore}
                >
                  <Text style={styles.error}>{state.error}，点击重试</Text>
                </TouchableOpacity>
              ) : undefined
            ) : undefined
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    list: { padding: 12 },
    emptyList: { flexGrow: 1 },
    row: { gap: 12 },
    footer: { padding: 16, alignItems: 'center' },
    error: { fontSize: 12, color: '#808080', textAlign: 'center' },
  });
