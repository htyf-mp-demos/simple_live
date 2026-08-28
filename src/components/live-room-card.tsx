// 直播间卡片组件
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import Icon from 'react-native-vector-icons/Feather';
import { Utils } from '../utils';
import { LiveRoomItem } from '../pages/home/core/model/liveRoomItem';
import { Site } from '../app/sites';

interface LiveRoomCardProps {
  site: Site;
  item: LiveRoomItem;
  onPress?: () => void;
}

const LiveRoomCard: React.FC<LiveRoomCardProps> = ({ site, item, onPress }) => {
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={styles.imageContainer}>
        <Image
          source={{ uri: item.cover }}
          style={styles.image}
          resizeMode="cover"
        />
        <View style={styles.gradient} >
          <View style={styles.onlineContainer}>
            <Icon name="zap" size={14} color="#fff" />
            <Text style={styles.onlineText}>
              {Utils.onlineToString(item.online)}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
          {item.title}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.anchorInfo}>
            {site.logo ? <Image source={site.logo} style={styles.siteIcon} /> : null}
            <Text style={styles.userName} numberOfLines={1} ellipsizeMode="tail">
              {item.userName}
            </Text>
          </View>
          <Icon name="chevron-right" size={14} color="#b4bbc6" />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 9,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 40,
    justifyContent: 'flex-end',
    paddingHorizontal: 4,
    paddingBottom: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.18)',
  },
  onlineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
  },
  onlineText: {
    color: '#fff',
    fontSize: 12,
    marginLeft: 4,
  },
  content: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 9,
  },
  title: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    color: '#333',
  },
  userName: {
    flex: 1,
    fontSize: 12,
    color: '#667085',
    lineHeight: 16.8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  anchorInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 4,
  },
  siteIcon: {
    width: 16,
    height: 16,
    borderRadius: 4,
    marginRight: 6,
  },
});

export default LiveRoomCard;
