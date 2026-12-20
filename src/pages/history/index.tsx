import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
// 观看记录页面
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Dimensions,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PageHeader from '../../components/PageHeader';
import Icon from 'react-native-vector-icons/Feather';
import { Image } from 'react-native';
import { DBService } from '../../services/DBService';
import { History } from '../../models/History';
import { Sites } from '../../app/sites';
import { Utils } from '../../utils';
import NetImage from '../../components/net-image';

const HistoryPage = () => {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const [historyList, setHistoryList] = useState<History[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const db = DBService.getInstance();

  const crossAxisCount = Math.max(
    1,
    Math.floor(Dimensions.get('window').width / 500),
  );

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const list = await db.getHistoryList();
      setHistoryList(list);
    } catch (error) {
      console.error('Load history error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleClean = async () => {
    const result = await Utils.showAlertDialog('确定要清空观看记录吗?', {
      title: '清空观看记录',
    });
    if (!result) return;

    await db.clearHistory();
    setHistoryList([]);
  };

  const handleRemoveItem = async (item: History) => {
    await db.deleteHistory(item.id);
    await loadData();
  };

  const handleItemPress = (item: History) => {
    const site = Sites.allSites[item.siteId];
    if (site) {
      // @ts-ignore
      navigation.navigate('RoomPlayer', {
        site_id: site.id,
        roomId: item.roomId,
      });
    }
  };

  const confirmRemoveItem = async (item: History) => {
    const result = await Utils.showAlertDialog('确定要删除此记录吗?', {
      title: '删除记录',
    });
    if (result) await handleRemoveItem(item);
  };

  const renderItem = ({ item }: { item: History }) => {
    const site = Sites.allSites[item.siteId];

    if (crossAxisCount > 1) {
      // 网格布局
      return (
        <TouchableOpacity
          style={styles.gridItem}
          onPress={() => handleItemPress(item)}
          onLongPress={async () => {
            const result = await Utils.showAlertDialog('确定要删除此记录吗?', {
              title: '删除记录',
            });
            if (result) {
              await handleRemoveItem(item);
            }
          }}
        >
          <NetImage
            picUrl={item.face}
            width={80}
            height={80}
            borderRadius={40}
          />
          <Text style={styles.gridUserName} numberOfLines={1}>
            {item.userName}
          </Text>
          {site && (
            <View style={styles.gridSiteInfo}>
              <Image source={site.logo} style={styles.gridSiteLogo} />
              <Text style={styles.gridSiteName} numberOfLines={1}>
                {site.name}
              </Text>
            </View>
          )}
          <Text style={styles.gridTime}>
            {Utils.parseTime(new Date(item.updateTime))}
          </Text>
        </TouchableOpacity>
      );
    }

    // 列表布局
    return (
      <View style={styles.listRow}>
        <TouchableOpacity
          style={styles.listItem}
          onPress={() => handleItemPress(item)}
          onLongPress={() => confirmRemoveItem(item)}
        >
          <NetImage
            picUrl={item.face}
            width={48}
            height={48}
            borderRadius={24}
          />
          <View style={styles.listItemContent}>
            <Text style={styles.listUserName} numberOfLines={1}>
              {item.userName}
            </Text>
            <View style={styles.listSubtitle}>
              {site && (
                <View style={styles.siteInfo}>
                  <Image source={site.logo} style={styles.siteLogo} />
                  <Text style={styles.siteName} numberOfLines={1}>
                    {site.name}
                  </Text>
                </View>
              )}
              <Text style={styles.time}>
                {Utils.parseTime(new Date(item.updateTime))}
              </Text>
            </View>
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => confirmRemoveItem(item)}
          accessibilityRole="button"
          accessibilityLabel={`删除 ${item.userName} 的观看记录`}
        >
          <Icon name="trash-2" size={20} color="#e74c3c" />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <PageHeader
        title="观看记录"
        rightContent={
          <TouchableOpacity style={styles.cleanButton} onPress={handleClean}>
            <Icon name="trash-2" size={20} color={colors.text} />
            <Text style={styles.cleanButtonText}>清空</Text>
          </TouchableOpacity>
        }
      />

      {loading && historyList.length === 0 ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : historyList.length === 0 ? (
        <View style={styles.centerContainer}>
          <Text style={styles.emptyText}>暂无观看记录</Text>
        </View>
      ) : (
        <FlatList
          data={historyList}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          numColumns={crossAxisCount}
          contentContainerStyle={styles.list}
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
        />
      )}
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      backgroundColor: colors.surface,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: 'bold',
      color: colors.text,
    },
    cleanButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    cleanButtonText: {
      fontSize: 16,
      color: colors.text,
    },
    list: {
      padding: 12,
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      backgroundColor: colors.surface,
    },
    listItem: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
      backgroundColor: colors.surface,
    },
    listItemContent: {
      flex: 1,
      marginLeft: 12,
    },
    listUserName: {
      fontSize: 16,
      fontWeight: '500',
      color: colors.text,
      marginBottom: 4,
    },
    listSubtitle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    siteInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
    },
    siteLogo: {
      width: 20,
      height: 20,
      marginRight: 4,
    },
    siteName: {
      fontSize: 12,
      color: colors.disabled,
    },
    time: {
      fontSize: 12,
      color: colors.disabled,
    },
    gridItem: {
      flex: 1,
      alignItems: 'center',
      padding: 12,
      margin: 6,
      backgroundColor: '#f8f8f8',
      borderRadius: 8,
    },
    gridUserName: {
      fontSize: 14,
      fontWeight: '500',
      color: colors.text,
      marginTop: 8,
      marginBottom: 4,
    },
    gridSiteInfo: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 4,
    },
    gridSiteLogo: {
      width: 16,
      height: 16,
      marginRight: 4,
    },
    gridSiteName: {
      fontSize: 12,
      color: colors.disabled,
    },
    gridTime: {
      fontSize: 12,
      color: colors.disabled,
    },
    deleteButton: {
      justifyContent: 'center',
      alignItems: 'center',
      width: 44,
      height: 44,
      marginRight: 8,
      borderRadius: 22,
      backgroundColor: '#fff1f0',
    },
    centerContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptyText: {
      fontSize: 16,
      color: colors.disabled,
    },
  });

export default HistoryPage;
