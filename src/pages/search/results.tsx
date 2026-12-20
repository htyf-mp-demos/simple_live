import React, {
  useEffect,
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
import { Site } from '../../app/sites';
import { getRoomGridLayout } from '../../app/navigationLayout';
import { useAppTheme, useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import { PagedList } from '../../services/PagedList';
import { SearchItem, SearchMode } from '../../services/SearchSession';
import LiveRoomCard from '../../components/live-room-card';
import NetImage from '../../components/net-image';
import PageStatus from '../../components/page-status';
import PageLoading from '../../components/page-loading';

/** 保留当前平台滚动位置；新查询复位，只有用户向列表底部滚动才加载下一页。 */
export default function SearchResults({
  site,
  paging,
  mode,
  keyword,
}: {
  site: Site;
  paging: PagedList<SearchItem>;
  mode: SearchMode;
  keyword: string;
}) {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();
  const state = useSyncExternalStore(paging.subscribe, paging.getSnapshot);
  const navigation = useNavigation<any>();
  const list = useRef<FlatList<SearchItem>>(null);
  const [width, setWidth] = useState(0),
    [pulling, setPulling] = useState(false);
  const revision = useRef(0);
  const loadMoreArmed = useRef(false);
  useEffect(() => {
    revision.current++;
    loadMoreArmed.current = false;
    list.current?.scrollToOffset({ offset: 0, animated: false });
    setPulling(false);
    return () => {
      revision.current++;
    };
  }, [paging]);
  const roomGrid = getRoomGridLayout(width);
  const columns =
    mode === 0 ? roomGrid.columns : Math.max(1, Math.floor(width / 500));
  const itemWidth =
    mode === 0 ? roomGrid.itemWidth : (width - 12 * (columns - 1)) / columns;
  const refresh = () => {
    const current = revision.current;
    setPulling(true);
    void paging.refresh().finally(() => {
      if (current === revision.current) setPulling(false);
    });
  };
  return (
    <View
      style={styles.container}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
    >
      {keyword.length > 0 && width > 0 && (
        <FlatList
          ref={list}
          key={`${mode}:${columns}`}
          data={state.items}
          numColumns={columns}
          keyExtractor={(item, index) =>
            `${item.kind}:${item.value.roomId}:${index}`
          }
          contentContainerStyle={[
            mode === 0 ? styles.rooms : styles.anchors,
            state.items.length === 0 && styles.empty,
          ]}
          columnWrapperStyle={columns > 1 ? styles.columns : undefined}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View
              style={{ width: itemWidth, marginBottom: mode === 0 ? 12 : 0 }}
            >
              {item.kind === 'room' ? (
                <LiveRoomCard
                  site={site}
                  item={item.value}
                  onPress={() =>
                    navigation.navigate('RoomPlayer', {
                      site_id: site.id,
                      roomId: item.value.roomId,
                    })
                  }
                />
              ) : (
                <TouchableOpacity
                  style={styles.anchor}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.value.userName}，${item.value.liveStatus ? '直播中' : '未开播'}`}
                  onPress={() =>
                    navigation.navigate('RoomPlayer', {
                      site_id: site.id,
                      roomId: item.value.roomId,
                    })
                  }
                >
                  <NetImage
                    picUrl={item.value.avatar}
                    width={48}
                    height={48}
                    borderRadius={24}
                  />
                  <View style={styles.labels}>
                    <Text style={styles.name} numberOfLines={1}>
                      {item.value.userName}
                    </Text>
                    <View style={styles.status}>
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: item.value.liveStatus
                              ? '#4caf50'
                              : '#9e9e9e',
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.statusText,
                          !item.value.liveStatus && { color: '#9e9e9e' },
                        ]}
                      >
                        {item.value.liveStatus ? '直播中' : '未开播'}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              )}
            </View>
          )}
          refreshControl={
            <RefreshControl
              refreshing={pulling || (mode === 1 && state.refreshing)}
              onRefresh={refresh}
              tintColor={colors.primary}
            />
          }
          onScrollBeginDrag={() => {
            loadMoreArmed.current = true;
          }}
          onScroll={({ nativeEvent }) => {
            // FlatList 首次布局会触发 onEndReached，即使还没有滚动。
            // 原版由用户上拉触发；以实际滚动几何判断，避免后台平台或初始布局预取。
            const { contentOffset, contentSize, layoutMeasurement } =
              nativeEvent;
            if (
              loadMoreArmed.current &&
              state.items.length > 0 &&
              !state.loading &&
              !state.error &&
              layoutMeasurement.height > 0 &&
              contentSize.height > 0 &&
              contentOffset.y + layoutMeasurement.height >= contentSize.height
            ) {
              loadMoreArmed.current = false;
              void paging.loadMore();
            }
          }}
          scrollEventThrottle={100}
          ListEmptyComponent={
            state.loading ? undefined : (
              <PageStatus error={state.error} onRefresh={paging.refresh} />
            )
          }
          ListFooterComponent={
            state.items.length ? (
              state.loading ? (
                <ActivityIndicator
                  color={colors.primary}
                  style={styles.footer}
                />
              ) : state.error ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={paging.loadMore}
                  style={styles.footer}
                >
                  <Text style={styles.error}>{state.error}，点击重试</Text>
                </TouchableOpacity>
              ) : undefined
            ) : undefined
          }
        />
      )}
      {keyword.length > 0 &&
        mode === 0 &&
        state.loading &&
        state.items.length === 0 && <PageLoading />}
    </View>
  );
}
const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    rooms: { padding: 12 },
    anchors: {},
    empty: { flexGrow: 1 },
    columns: { gap: 12 },
    anchor: {
      minHeight: 72,
      paddingHorizontal: 16,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
    },
    labels: { flex: 1 },
    name: { fontSize: 16, color: colors.text },
    status: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 4,
    },
    dot: { width: 8, height: 8, borderRadius: 12 },
    statusText: { fontSize: 12, color: colors.text },
    footer: { padding: 16, alignItems: 'center' },
    error: { fontSize: 12, color: colors.textSecondary },
  });
