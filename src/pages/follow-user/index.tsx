import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
// 关注用户页面
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import PageHeader from '../../components/PageHeader';
import { FollowService } from '../../services/FollowService';
import { FollowUser, FollowUserTag } from '../../models/FollowUser';
import { Sites } from '../../app/sites';
import FollowActions from './follow-actions';
import FollowSourceIcon from '../../components/follow-source-icon';
import FollowUserItem from '../../components/follow-user-item';
import PageStatus from '../../components/page-status';
import FilterButton from '../../components/filter-button';
import { FollowTagManager, FollowTagPicker } from './tag-controls';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const FollowUserPage = () => {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const [followList, setFollowList] = useState<FollowUser[]>([]);
  const [tagList, setTagList] = useState<FollowUserTag[]>([]);
  const [userTagList, setUserTagList] = useState<FollowUserTag[]>([]);
  const [filterMode, setFilterMode] = useState<FollowUserTag>({
    id: '0',
    tag: '全部',
    userId: [],
  });
  // Original controller's initial All object is separate from tagList: no chip
  // is highlighted until an explicit filter tap, while data already uses All.
  const [filterSelected, setFilterSelected] = useState(false);
  const [loading, setLoading] = useState(true);
  const filterRef = useRef(filterMode);
  filterRef.current = filterMode;
  const [refreshing, setRefreshing] = useState(false);
  const [showTagManager, setShowTagManager] = useState(false);
  const [currentSettingItem, setCurrentSettingItem] =
    useState<FollowUser | null>(null);
  const dialogs = useInTreeDialog();
  const navigation = useNavigation();
  const followService = FollowService.getInstance();

  // 默认标签
  const defaultTags: FollowUserTag[] = [
    { id: '0', tag: '全部', userId: [] },
    { id: '1', tag: '直播中', userId: [] },
    { id: '2', tag: '未开播', userId: [] },
  ];

  useEffect(() => {
    loadData();

    // 监听更新事件
    const onUpdated = () => {
      updateTagList();
      filterData();
    };
    followService.on('updated', onUpdated);

    return () => {
      followService.off('updated', onUpdated);
    };
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      await followService.loadData();
      updateTagList();
      filterData();
    } catch (error) {
      console.error('Load follow data error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const updateTagList = () => {
    setUserTagList([...followService.followTagList]);
    const allTags = [...defaultTags, ...followService.followTagList];
    setTagList(allTags);
    const selected =
      allTags.find(tag => tag.id === filterRef.current.id) || defaultTags[0];
    if (selected !== filterRef.current) {
      filterRef.current = selected;
      setFilterMode(selected);
    }
  };

  const filterData = () => {
    const filterMode = filterRef.current;
    let filtered: FollowUser[] = [];

    if (filterMode.tag === '全部') {
      filtered = followService.followList;
    } else if (filterMode.tag === '直播中') {
      filtered = followService.liveList;
    } else if (filterMode.tag === '未开播') {
      filtered = followService.notLiveList;
    } else {
      followService.filterDataByTag(filterMode);
      filtered = followService.curTagFollowList;
    }

    setFollowList([...filtered]);
  };

  const handleFilterChange = (tag: FollowUserTag) => {
    setFilterSelected(true);
    filterRef.current = tag;
    setFilterMode(tag);
  };

  useEffect(() => {
    filterData();
  }, [filterMode]);

  const handleRemoveItem = async (item: FollowUser) => {
    const result = await dialogs.confirm(
      '取消关注',
      `确定要取消关注${item.userName}吗?`,
    );

    if (!result) return;

    await followService.removeFollow(item);
    await loadData();
  };

  const handleItemPress = (item: FollowUser) => {
    const site = Sites.allSites[item.siteId];
    if (site) {
      // @ts-ignore
      navigation.navigate('RoomPlayer', {
        site_id: site.id,
        roomId: item.roomId,
      });
    }
  };

  const showSetTagDialogForItem = (item: FollowUser) =>
    setCurrentSettingItem(item);

  const renderItem = ({ item }: { item: FollowUser }) => {
    return (
      <FollowUserItem
        item={item}
        onTap={() => handleItemPress(item)}
        onRemove={() => handleRemoveItem(item)}
        onLongPress={() => {
          showSetTagDialogForItem(item);
        }}
      />
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return <PageStatus onRefresh={loadData} />;
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <PageHeader
        title="关注用户"
        showBack={false}
        leftContent={
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="刷新关注"
            style={{
              width: 48,
              height: 48,
              alignItems: 'center',
              justifyContent: 'center',
            }}
            onPress={loadData}
            disabled={followService.updating}
          >
            {followService.updating ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <FollowSourceIcon name="refresh" color={colors.appBarText} />
            )}
          </TouchableOpacity>
        }
        rightContent={
          <FollowActions
            service={followService}
            onRefresh={loadData}
            onManage={() => setShowTagManager(true)}
          />
        }
      />

      <View style={styles.filterWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterContent}
        >
          {tagList.map(tag => (
            <FilterButton
              key={tag.id}
              text={tag.tag}
              selected={filterSelected && filterMode.id === tag.id}
              onTap={() => handleFilterChange(tag)}
            />
          ))}
        </ScrollView>
      </View>

      {loading && followList.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>加载中...</Text>
        </View>
      ) : (
        <FlatList
          data={followList}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          ListEmptyComponent={renderEmpty}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData();
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={
            followList.length === 0 ? styles.emptyListContent : undefined
          }
        />
      )}

      {showTagManager && (
        <FollowTagManager
          tags={userTagList}
          onClose={() => setShowTagManager(false)}
          onAdd={name => followService.addFollowUserTag(name)}
          onRename={(id, name) => followService.renameFollowTag(id, name)}
          onDelete={tag => followService.delFollowUserTag(tag)}
          onMove={(id, index, expectedIds) =>
            followService.moveFollowTag(id, index, expectedIds)
          }
        />
      )}
      {currentSettingItem && (
        <FollowTagPicker
          item={currentSettingItem}
          tags={userTagList}
          initialId={
            Number(filterRef.current.id) < 3 ? '0' : filterRef.current.id
          }
          onClose={() => setCurrentSettingItem(null)}
          onSave={(item, id) => followService.setItemTag(item, id)}
        />
      )}
      {dialogs.dialog}
    </GestureHandlerRootView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    filterWrapper: {},
    filterContent: {
      paddingLeft: 8,
      gap: 12,
    },
    centerContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loadingText: {
      marginTop: 12,
      fontSize: 14,
      color: colors.textSecondary,
    },
    emptyListContent: {
      flexGrow: 1,
    },
  });

export default FollowUserPage;
