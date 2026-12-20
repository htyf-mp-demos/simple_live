import RoomAutoExit from '../../components/room-auto-exit';
import jssdk from '@htyf-mp/js-sdk';
import { useRoomAutoExit } from '../../services/useRoomAutoExit';
import InTreeOverlay from '../../components/in-tree-overlay';
import { ThemeSwitch as Switch } from '../../components/theme-controls';
import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, {
  useEffect,
  useMemo,
  useState,
  useCallback,
  useRef,
} from 'react';
import {
  View,
  ActivityIndicator,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Share,
  Platform,
  useWindowDimensions,
  StatusBar,
  AppState,
  BackHandler,
  ScrollView,
  FlatList,
  Image,
  RefreshControl,
} from 'react-native';
import { Text } from '../../components/text';
import PlayerSurface, {
  PlayerSurfaceHandle,
} from '../../components/player-surface';
import InTreeDialog from '../../components/in-tree-dialog';
import { createFrameCapture } from '../../services/frameCaptureNative';
import { saveFrameToAlbum } from '../../services/frameAlbumNative';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { appDataStore } from '../../services/storageNative';
import {
  PLAYER_SCALE_LABELS,
  PlayerScaleMode,
  readPlayerScaleMode,
} from '../../services/playerLayout';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import {
  useSafeAreaInsets,
  SafeAreaView,
} from 'react-native-safe-area-context';
import Orientation from 'react-native-orientation-locker';
import Icon from 'react-native-vector-icons/Feather';
import { useHeaderLayout } from '../../utils/header';
import PageHeader from '../../components/PageHeader';
import { BilibiliSite, DouyinSite, DouyuSite, HuyaSite } from './core/api';
import { Sites } from '../../app/sites';
import { DBService } from '../../services/DBService';
import { FollowService } from '../../services/FollowService';
import { LocalStorageService } from '../../services/LocalStorageService';
import { History } from '../../models/History';
import { FollowUser } from '../../models/FollowUser';
import { LiveRoomDetail } from './core/model/liveRoomDetail';
import { LiveMessage } from './core/model/liveMessage';
import { LiveSuperChatMessage } from './core/interface/liveSuperChatMessage';
import { Constants } from '../../app/constants';
import { Utils } from '../../utils';
import NetImage from '../../components/net-image';
import FollowUserItem from '../../components/follow-user-item';
import SuperChatCard from '../../components/super-chat-card';
import { selectPlayUrl, vlcHeaderOptions } from './core/common/playback';

const platforms = [
  { key: 'bilibili', site: new BilibiliSite() },
  { key: 'douyin', site: new DouyinSite() },
  { key: 'douyu', site: new DouyuSite() },
  { key: 'huya', site: new HuyaSite() },
];

export default function RoomPlayer({ route }: any) {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const [scaleMode, setScaleMode] = useState<PlayerScaleMode>(0);
  const { choose, showMessage, dialog } = useInTreeDialog();
  const showScaleSettings = async () => {
    const selected = await choose(
      '画面尺寸',
      PLAYER_SCALE_LABELS,
      String(scaleMode),
    );
    if (selected === undefined) return;
    try {
      await LocalStorageService.getInstance().setValue(
        LocalStorageService.kPlayerScaleMode,
        Number(selected),
      );
    } catch {
      void showMessage('保存失败', '画面尺寸未保存，请重试');
    }
  };
  const isFocus = useIsFocused();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const headerLayout = useHeaderLayout();
  const { site_id, roomId } = route.params;
  const roomKey = `${site_id}:${roomId}`;
  const [decoderConfig, setDecoderConfig] = useState<{
    room: string;
    software: boolean;
  } | null>(null);
  useEffect(() => {
    let active = true;
    void appDataStore
      .readValues()
      .catch((): Record<string, unknown> => ({}))
      .then(values => {
        if (!active) return;
        const custom = values[LocalStorageService.kCustomPlayerOutput] === true;
        const software = custom
          ? values[LocalStorageService.kVideoHardwareDecoder] === 'no'
          : values[LocalStorageService.kHardwareDecode] === false;
        setDecoderConfig({ room: roomKey, software });
      });
    return () => {
      active = false;
    };
  }, [roomKey]);
  const [timedOut, setTimedOut] = useState(false);
  const [autoPause, setAutoPause] = useState(false);
  const [inBackground, setInBackground] = useState(
    AppState.currentState === 'background',
  );
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') setInBackground(true);
      else if (state === 'active') setInBackground(false);
    });
    return () => subscription.remove();
  }, []);
  const [showRoomTimer, setShowRoomTimer] = useState(false);
  const stopForTimer = useCallback(() => setTimedOut(true), []);
  const autoExitTimer = useRoomAutoExit(`${site_id}:${roomId}`, stopForTimer);
  const videoSurface = useRef<PlayerSurfaceHandle>(null);
  const frameCapture = useMemo(() => createFrameCapture(), [site_id, roomId]);
  const capturePending = useRef(false);
  const captureMounted = useRef(true);
  const captureGeneration = useRef(0);
  const [capturing, setCapturing] = useState(false);
  useEffect(() => {
    captureMounted.current = true;
    captureGeneration.current++;
    capturePending.current = false;
    setCapturing(false);
    frameCapture.activate();
    return () => {
      captureMounted.current = false;
      captureGeneration.current++;
      frameCapture.dispose();
    };
  }, [frameCapture]);
  const captureScreenshot = async () => {
    if (capturePending.current) return;
    capturePending.current = true;
    const generation = captureGeneration.current;
    const current = () =>
      captureMounted.current && generation === captureGeneration.current;
    setCapturing(true);
    let path: string | undefined;
    try {
      path = await frameCapture.capture(file => {
        if (!videoSurface.current) throw new Error('播放器尚未就绪');
        videoSurface.current.snapshot(file);
      });
      if (!current()) return;
      await saveFrameToAlbum(path);
      if (current()) void showMessage('截图', '已保存截图至相册');
    } catch (reason) {
      if (current())
        void showMessage(
          '截图失败',
          reason instanceof Error ? reason.message : '保存失败，请重试',
        );
    } finally {
      if (path) await frameCapture.remove(path);
      if (current()) {
        capturePending.current = false;
        setCapturing(false);
      }
    }
  };
  const [playbackSource, setPlaybackSource] = useState({ room: '', url: '' });
  const playUrl = playbackSource.room === roomKey ? playbackSource.url : '';
  const setPlayUrl = useCallback(
    (url: string) => setPlaybackSource({ room: roomKey, url }),
    [roomKey],
  );
  const [playUrls, setPlayUrls] = useState<string[]>([]);
  const [currentLineIndex, setCurrentLineIndex] = useState(0);
  const [headers, setHeaders] = useState<Record<string, string>>({});
  const [qualities, setQualities] = useState<any[]>([]);
  const [currentQuality, setCurrentQuality] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showQualityModal, setShowQualityModal] = useState(false);
  const [showLineModal, setShowLineModal] = useState(false);
  const [detail, setDetail] = useState<LiveRoomDetail | null>(null);
  const [followed, setFollowed] = useState(false);
  const [online, setOnline] = useState(0);
  const [liveStatus, setLiveStatus] = useState(false);
  useEffect(() => {
    if (!playUrl || !isFocus || timedOut || error) return;
    let held = false;
    try {
      jssdk.activateKeepAwake();
      held = true;
    } catch {
      /* 播放仍可继续。 */
    }
    return () => {
      if (held) {
        try {
          jssdk.deactivateKeepAwake();
        } catch {
          /* 仅释放本次持有的引用。 */
        }
      }
    };
  }, [playUrl, isFocus, timedOut, error]);
  const [showControls, setShowControls] = useState(true);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isVertical, setIsVertical] = useState(false);
  const autoFullscreenRoom = useRef('');
  const [activeTab, setActiveTab] = useState<
    'chat' | 'sc' | 'follow' | 'settings'
  >('chat');
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [superChats, setSuperChats] = useState<LiveSuperChatMessage[]>([]);
  const [disableAutoScroll, setDisableAutoScroll] = useState(false);
  const [showMoreModal, setShowMoreModal] = useState(false);
  const [chatTextSize, setChatTextSize] = useState(14);
  const [chatTextGap, setChatTextGap] = useState(4);
  const [chatBubbleStyle, setChatBubbleStyle] = useState(false);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const messageListRef = useRef<FlatList>(null);

  const site = Sites.allSites[site_id];
  const siteObj = site?.liveSite;
  const db = DBService.getInstance();
  const { width: screenWidth } = useWindowDimensions();
  const videoHeight = (screenWidth * 9) / 16;

  const header = useMemo(() => {
    return vlcHeaderOptions(headers);
  }, [headers]);

  const tryNextPlayLine = useCallback(() => {
    const nextIndex = currentLineIndex + 1;
    const nextUrl = playUrls[nextIndex];
    if (nextUrl) {
      setLoading(true);
      setError('');
      setCurrentLineIndex(nextIndex);
      setPlayUrl(nextUrl);
      return;
    }
    setError('播放失败，所有线路均不可用');
    setLoading(false);
  }, [currentLineIndex, playUrls, setPlayUrl]);

  // 添加历史记录
  const addHistory = useCallback(
    async (roomDetail: LiveRoomDetail) => {
      if (!site || !roomDetail) return;
      const id = `${site.id}_${roomId}`;
      const history: History = {
        id,
        roomId,
        siteId: site.id,
        userName: roomDetail.userName,
        face: roomDetail.userAvatar || '',
        updateTime: new Date().toISOString(),
      };
      await db.addOrUpdateHistory(history);
    },
    [site, roomId, db],
  );

  // 拉流逻辑
  const playbackRequest = useRef(0);
  const fetchPlayUrl = async (
    roomDetail: any,
    quality: any,
    preferredLineIndex = 0,
  ) => {
    if (!siteObj) return false;
    const request = ++playbackRequest.current;
    setError('');
    try {
      const res = await siteObj.getPlayUrls(roomDetail, quality);
      if (request !== playbackRequest.current) return false;
      if (res && res.urls && res.urls.length > 0) {
        // The original applies the saved setting when creating the playlist,
        // before selecting any line; it replaces every literal occurrence.
        const values: Record<string, unknown> = await appDataStore
          .readValues()
          .catch(() => ({}));
        if (request !== playbackRequest.current) return false;
        const forceHttps =
          values[LocalStorageService.kPlayerForceHttps] === true;
        const availableUrls = res.urls
          .filter(
            (url: unknown): url is string =>
              typeof url === 'string' && url.length > 0,
          )
          .map((url: string) =>
            forceHttps ? url.replaceAll('http://', 'https://') : url,
          );
        const lineIndex = Math.min(
          preferredLineIndex,
          availableUrls.length - 1,
        );
        setPlayUrls(availableUrls);
        setCurrentLineIndex(lineIndex);
        setPlayUrl(availableUrls[lineIndex] || selectPlayUrl(res));
        setHeaders(res.headers || {});
        // 播放地址获取成功后，等待播放器开始播放，由播放器事件控制 loading
      } else {
        setError('未获取到播放地址');
        setLoading(false);
      }
    } catch (e: any) {
      if (request !== playbackRequest.current) return false;
      setError(e?.message || '获取播放地址失败');
      setLoading(false);
    }
    return true;
  };

  // 检查是否已关注
  useEffect(() => {
    if (site && roomId) {
      const checkFollowed = async () => {
        const follow = await db.getFollow(`${site.id}_${roomId}`);
        setFollowed(!!follow);
      };
      checkFollowed();
    }
  }, [site, roomId, db]);

  // 初始化
  useEffect(() => {
    let isMounted = true;
    const initialRequest = playbackRequest.current;
    let loadingTimeout: ReturnType<typeof setTimeout> | null = null;

    async function fetchAll() {
      setLoading(true);
      setError('');
      try {
        if (!siteObj || !roomId) return;
        const roomDetail = await siteObj.getRoomDetail(roomId);
        if (!isMounted || initialRequest !== playbackRequest.current) return;
        if (!roomDetail) {
          throw new Error('获取房间详情失败');
        }

        if (isMounted) {
          setDetail(roomDetail);
          setOnline(roomDetail.online);
          setLiveStatus(roomDetail.status);

          // 添加历史记录
          await addHistory(roomDetail);
          if (!isMounted || initialRequest !== playbackRequest.current) return;

          // 获取清晰度
          const qs = await siteObj.getPlayQualities(roomDetail);
          if (!qs || qs.length === 0) throw new Error('无可用清晰度');

          const preferences: Record<string, unknown> = await appDataStore
            .readValues()
            .catch(() => ({}));
          let qualityLevel =
            preferences[LocalStorageService.kQualityLevel] ?? 1;
          try {
            const network = await jssdk.getNetworkState();
            if (network.type === 'cellular') {
              qualityLevel =
                preferences[LocalStorageService.kQualityLevelCellular] ?? 1;
            }
          } catch {
            // As in the original, use the Wi-Fi preference if lookup fails.
          }
          if (!isMounted || initialRequest !== playbackRequest.current) return;
          const qualityIndex =
            qualityLevel === 2
              ? 0
              : qualityLevel === 0
                ? qs.length - 1
                : Math.floor(qs.length / 2);
          setQualities(qs);
          setCurrentQuality(qs[qualityIndex]);
          const requestApplied = await fetchPlayUrl(
            roomDetail,
            qs[qualityIndex],
            0,
          );
          if (!isMounted || !requestApplied) return;

          // 播放地址获取后，设置一个超时，如果播放器没有开始播放，则隐藏 loading
          // 避免 loading 一直显示
          loadingTimeout = setTimeout(() => {
            if (isMounted) {
              setLoading(false);
            }
          }, 10000); // 10秒后自动隐藏 loading
        }
      } catch (e: any) {
        if (isMounted && initialRequest === playbackRequest.current) {
          setError(e?.message || '获取播放地址失败');
          setLoading(false);
        }
      }
    }

    fetchAll();

    return () => {
      isMounted = false;
      playbackRequest.current++;
      if (loadingTimeout) {
        clearTimeout(loadingTimeout);
      }
    };
  }, [roomId, siteObj, addHistory]);

  // 关注用户
  const handleFollow = async () => {
    if (!site || !detail) return;
    const id = `${site.id}_${roomId}`;
    const follow: FollowUser = {
      id,
      roomId,
      siteId: site.id,
      userName: detail.userName,
      face: detail.userAvatar || '',
      addTime: new Date().toISOString(),
      tag: '全部',
    };
    await db.addFollow(follow);
    setFollowed(true);
    FollowService.getInstance().loadData(false);
  };

  // 取消关注
  const handleUnfollow = async () => {
    if (!site) return;
    const result = await Utils.showAlertDialog('确定要取消关注该用户吗？', {
      title: '取消关注',
    });
    if (!result) return;

    const id = `${site.id}_${roomId}`;
    await db.deleteFollow(id);
    setFollowed(false);
    FollowService.getInstance().loadData(false);
  };

  // 分享
  const handleShare = async () => {
    if (!detail) return;
    try {
      await Share.share({
        message: detail.url,
        url: detail.url,
        title: detail.title,
      });
    } catch (error) {
      console.error('分享失败:', error);
    }
  };

  // 复制链接
  const handleCopyUrl = async () => {
    if (!detail) return;
    await Utils.copyToClipboard(detail.url);
    Alert.alert('提示', '已复制直播间链接');
  };

  // 复制播放直链
  const handleCopyPlayUrl = async () => {
    if (!playUrl) return;
    await Utils.copyToClipboard(playUrl);
    Alert.alert('提示', '已复制播放直链');
  };

  // 刷新房间
  const handleRefresh = async () => {
    if (!siteObj || !roomId) return;
    const refreshRequest = ++playbackRequest.current;
    setLoading(true);
    setError('');

    // 清除旧消息
    setMessages([]);
    setSuperChats([]);

    // 断开旧弹幕连接
    if (danmakuInstance) {
      try {
        await danmakuInstance.disconnect();
      } catch (e) {
        console.error('断开弹幕失败:', e);
      }
      if (refreshRequest !== playbackRequest.current) return;
      setDanmakuInstance(null);
      setIsDanmakuConnected(false);
    }

    try {
      const roomDetail = await siteObj.getRoomDetail(roomId);
      if (refreshRequest !== playbackRequest.current) return;
      if (roomDetail) {
        setDetail(roomDetail);
        setOnline(roomDetail.online);
        setLiveStatus(roomDetail.status);
        const nextQualities = await siteObj.getPlayQualities(roomDetail);
        if (refreshRequest !== playbackRequest.current) return;
        if (!nextQualities || nextQualities.length === 0) {
          throw new Error('无可用清晰度');
        }
        const qualityName = currentQuality?.quality || currentQuality?.name;
        const nextQuality =
          nextQualities.find(
            (item: any) => (item.quality || item.name) === qualityName,
          ) || nextQualities[0];
        setQualities(nextQualities);
        setCurrentQuality(nextQuality);
        await fetchPlayUrl(roomDetail, nextQuality, currentLineIndex);
        // 弹幕连接会在 useEffect 中自动重新建立
      }
    } catch (e: any) {
      if (refreshRequest !== playbackRequest.current) return;
      setError(e?.message || '刷新失败');
      setLoading(false);
    }
  };

  // 切换清晰度
  const onQualityChange = async (q: any) => {
    if (!siteObj || !detail) return;
    setCurrentQuality(q);
    setLoading(true);
    setError('');
    try {
      await fetchPlayUrl(detail, q, 0);
    } catch (e: any) {
      setError(e?.message || '切换清晰度失败');
      setLoading(false);
    }
  };

  const onLineChange = (index: number) => {
    if (!playUrl) return;
    const nextUrl = playUrls[index];
    if (!nextUrl || index === currentLineIndex) return;
    setLoading(true);
    setError('');
    setCurrentLineIndex(index);
    setPlayUrl(nextUrl);
    setShowLineModal(false);
  };

  // 格式化在线人数
  const formatOnline = (num: number): string => {
    if (num >= 10000) {
      return `${(num / 10000).toFixed(1)}万`;
    }
    return num.toString();
  };

  // 渲染消息项
  const renderMessageItem = (item: LiveMessage) => {
    if (item.type === 'system' || item.userName === 'LiveSysMessage') {
      return (
        <View
          style={[styles.systemMessage, { marginVertical: chatTextGap / 2 }]}
        >
          <Text style={[styles.systemMessageText, { fontSize: chatTextSize }]}>
            {item.content}
          </Text>
        </View>
      );
    }

    if (chatBubbleStyle) {
      // 气泡样式
      return (
        <View style={[styles.messageItem, { marginVertical: chatTextGap / 2 }]}>
          <View style={styles.messageBubble}>
            <Text style={[styles.messageText, { fontSize: chatTextSize }]}>
              <Text style={styles.messageUserName}>{item.userName}：</Text>
              <Text>{item.content}</Text>
            </Text>
          </View>
        </View>
      );
    }

    // 普通样式
    return (
      <View style={[styles.messageItem, { marginVertical: chatTextGap / 2 }]}>
        <Text style={[styles.messageText, { fontSize: chatTextSize }]}>
          <Text style={styles.messageUserName}>{item.userName}：</Text>
          <Text>{item.content}</Text>
        </Text>
      </View>
    );
  };

  // 添加系统消息
  const addSysMsg = useCallback((msg: string) => {
    setMessages(prev => [
      ...prev,
      {
        type: 'system',
        content: msg,
        userName: 'LiveSysMessage',
      } as LiveMessage,
    ]);
  }, []);

  // 加载 SC 消息
  const loadSuperChats = useCallback(async () => {
    if (!siteObj || !detail || site_id !== Constants.kBiliBili) return;
    try {
      const scs = await siteObj.getSuperChatMessage(detail.roomId);
      setSuperChats(scs);
    } catch (e) {
      console.error('Load super chat error:', e);
      addSysMsg('SC读取失败');
    }
  }, [siteObj, detail, site_id, addSysMsg]);

  // 弹幕连接管理
  const [danmakuInstance, setDanmakuInstance] = useState<any>(null);
  const [isDanmakuConnected, setIsDanmakuConnected] = useState(false);
  const danmakuGeneration = useRef(0);

  // 关键词屏蔽检查
  const checkShieldKeyword = useCallback(
    async (message: string): Promise<boolean> => {
      const storage = LocalStorageService.getInstance();
      const shieldList = await storage.getShieldList();

      for (const keyword of shieldList) {
        // 检查是否是正则表达式（以 / 开头和结尾）
        if (keyword.startsWith('/') && keyword.endsWith('/')) {
          const regexPattern = keyword.slice(1, -1);
          try {
            const regex = new RegExp(regexPattern);
            if (regex.test(message)) {
              return true; // 被屏蔽
            }
          } catch (e) {
            console.warn(`关键词正则格式错误: ${keyword}`);
            continue;
          }
        } else {
          // 普通关键词匹配
          if (message.includes(keyword)) {
            return true; // 被屏蔽
          }
        }
      }

      return false; // 未被屏蔽
    },
    [],
  );

  // 处理弹幕消息
  const handleDanmakuMessage = useCallback(
    async (msg: any) => {
      const generation = danmakuGeneration.current;
      // 根据消息类型处理
      if (msg.type === 'chat' || msg.type === 'danmaku') {
        const messageText = msg.content || msg.message || '';

        // 关键词屏蔽检查
        const isShielded = await checkShieldKeyword(messageText);
        if (isShielded || generation !== danmakuGeneration.current) {
          return; // 被屏蔽，不显示
        }

        // 限制消息数量
        setMessages(prev => {
          const newMessages = [...prev, msg];
          // 如果消息太多且用户没有手动滚动，则删除旧消息
          if (newMessages.length > 200) {
            return newMessages.slice(-200);
          }
          return newMessages;
        });

        // 自动滚动到底部（如果用户没有手动滚动）
        setDisableAutoScroll(current => {
          if (!current) {
            setTimeout(() => {
              if (generation === danmakuGeneration.current) {
                messageListRef.current?.scrollToEnd({ animated: true });
              }
            }, 100);
          }
          return current;
        });
      } else if (msg.type === 'online') {
        // 更新在线人数
        if (typeof msg.data === 'number') {
          setOnline(msg.data);
        }
      } else if (msg.type === 'superChat' || msg.type === 'sc') {
        // 添加 SC 消息
        setSuperChats(prev => [...prev, msg.data]);
      } else if (msg.type === 'ready') {
        // 弹幕服务器准备就绪
        setIsDanmakuConnected(true);
        addSysMsg('弹幕服务器连接正常');
      } else if (msg.type === 'close') {
        // 连接关闭
        setIsDanmakuConnected(false);
        addSysMsg(msg.message || '弹幕服务器连接关闭');
      }
    },
    [checkShieldKeyword, addSysMsg],
  );

  // 初始化弹幕连接
  useEffect(() => {
    if (!detail || !liveStatus || !siteObj) return;
    const generation = ++danmakuGeneration.current;
    const current = () => generation === danmakuGeneration.current;

    let danmaku: any = null;

    // 根据平台创建弹幕实例
    if (site_id === Constants.kBiliBili && detail.danmakuData) {
      const { BilibiliDanmaku } = require('./core/danmaku/bilibiliDanmaku');
      danmaku = new BilibiliDanmaku();
    } else if (site_id === Constants.kDouyu && detail.danmakuData) {
      const { DouyuDanmaku } = require('./core/danmaku/douyuDanmaku');
      danmaku = new DouyuDanmaku();
      // 斗鱼的 danmakuData 就是 roomId 字符串
    } else if (site_id === Constants.kHuya && detail.danmakuData) {
      const { HuyaDanmaku } = require('./core/danmaku/huyaDanmaku');
      danmaku = new HuyaDanmaku();
    } else if (site_id === Constants.kDouyin && detail.danmakuData) {
      const { DouyinDanmaku } = require('./core/danmaku/douyinDanmaku');
      danmaku = new DouyinDanmaku();
      // 设置签名函数（从 siteObj 获取）
      if (siteObj && typeof siteObj.getSignature === 'function') {
        danmaku.setSignatureFunction((roomId: string, uniqueId: string) => {
          return siteObj.getSignature(roomId, uniqueId);
        });
      }
    }

    if (danmaku) {
      setDanmakuInstance(danmaku);
      addSysMsg('正在连接弹幕服务器');

      // 设置消息回调
      danmaku.onMessage((msg: any) => {
        if (current()) void handleDanmakuMessage(msg);
      });

      // 连接弹幕服务器
      danmaku
        .connect(detail.danmakuData)
        .then(() => {
          if (current()) setIsDanmakuConnected(true);
        })
        .catch((error: any) => {
          if (!current()) return;
          console.error('弹幕连接失败:', error);
          setIsDanmakuConnected(false);
          addSysMsg('弹幕服务器连接失败');
        });
    }

    return () => {
      if (current()) danmakuGeneration.current++;
      // 清理弹幕连接
      if (danmaku) {
        danmaku
          .disconnect()
          .catch((e: any) => console.error('断开弹幕失败:', e));
      }
      setDanmakuInstance((value: any) => (value === danmaku ? null : value));
      setIsDanmakuConnected(false);
    };
  }, [detail, liveStatus, site_id, siteObj, addSysMsg, handleDanmakuMessage]);

  // 加载 SC
  useEffect(() => {
    if (detail && site_id === Constants.kBiliBili) {
      loadSuperChats();
    }
  }, [detail, site_id, loadSuperChats]);

  // 设置保存、同步恢复与返回设置页后，消费者从同一个原子快照更新。
  useEffect(() => {
    let mounted = true;
    let revision = 0;
    const refresh = () => {
      const current = ++revision;
      void appDataStore
        .readValues()
        .then(values => {
          if (!mounted || current !== revision) return;
          setScaleMode(
            readPlayerScaleMode(values[LocalStorageService.kPlayerScaleMode]),
          );
          const size = values[LocalStorageService.kChatTextSize];
          const gap = values[LocalStorageService.kChatTextGap];
          setChatTextSize(
            typeof size === 'number' && Number.isFinite(size) ? size : 14,
          );
          setChatTextGap(
            typeof gap === 'number' && Number.isFinite(gap) ? gap : 4,
          );
          setChatBubbleStyle(
            values[LocalStorageService.kChatBubbleStyle] === true,
          );
          setAutoPause(values[LocalStorageService.kPlayerAutoPause] === true);
        })
        .catch(() => {});
    };
    const unsubscribe = appDataStore.subscribe(refresh);
    refresh();
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // 进入全屏
  const enterFullScreen = useCallback(() => {
    autoFullscreenRoom.current = `${site_id}:${roomId}`;
    setIsFullScreen(true);
    setShowControls(true);
    if (Platform.OS === 'android' || Platform.OS === 'ios') {
      if (!isVertical) Orientation.lockToLandscape();
      StatusBar.setHidden(true, 'fade');
    }
  }, [isVertical, site_id, roomId]);

  // 退出全屏
  const exitFullScreen = useCallback(() => {
    autoFullscreenRoom.current = `${site_id}:${roomId}`;
    setIsFullScreen(false);
    if (Platform.OS === 'android' || Platform.OS === 'ios') {
      Orientation.lockToPortrait();
      StatusBar.setHidden(false, 'fade');
    }
  }, [site_id, roomId]);

  // 原版 initSystem 仅在进入房间时应用自动全屏；后续设置/元数据更新不覆盖手动退出。
  useEffect(() => {
    const key = `${site_id}:${roomId}`;
    if (autoFullscreenRoom.current === key) return;
    let active = true;
    void appDataStore
      .readValues()
      .then(values => {
        if (!active || autoFullscreenRoom.current === key) return;
        autoFullscreenRoom.current = key;
        if (values[LocalStorageService.kAutoFullScreen] === true)
          enterFullScreen();
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [site_id, roomId, enterFullScreen]);

  // 监听返回键（Android）
  useEffect(() => {
    if (Platform.OS === 'android') {
      const backAction = () => {
        if (isFullScreen) {
          exitFullScreen();
          return true;
        }
        return false;
      };
      const backHandler = BackHandler.addEventListener(
        'hardwareBackPress',
        backAction,
      );
      return () => backHandler.remove();
    }
  }, [isFullScreen, exitFullScreen]);

  // 组件卸载时恢复状态
  useEffect(() => {
    return () => {
      if (Platform.OS === 'android' || Platform.OS === 'ios') {
        Orientation.lockToPortrait();
        StatusBar.setHidden(false, 'fade');
      }
    };
  }, []);

  if (error && !detail) {
    return (
      <View style={styles.errorContainer}>
        <PageHeader title="直播间加载失败" />
        <View style={styles.errorContent}>
          <Icon name="alert-circle" size={64} color="#ddd" />
          <Text style={styles.errorTitle}>直播间加载失败</Text>
          <Text style={styles.errorMessage}>{error}</Text>
          <Text style={styles.errorInfo}>
            {site_id} - {roomId}
          </Text>
          <View style={styles.errorActions}>
            <TouchableOpacity
              style={styles.errorButton}
              onPress={() => {
                Utils.copyToClipboard(`${site_id} - ${roomId}\n${error}`);
                Alert.alert('提示', '已复制错误信息');
              }}
            >
              <Icon name="copy" size={16} color={colors.textSecondary} />
              <Text style={styles.errorButtonText}>复制信息</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.errorButton, styles.errorButtonPrimary]}
              onPress={handleRefresh}
            >
              <Icon name="refresh-cw" size={16} color="#fff" />
              <Text
                style={[styles.errorButtonText, styles.errorButtonTextPrimary]}
              >
                刷新
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        <RoomAutoExit
          timer={autoExitTimer}
          visible={showRoomTimer}
          onClose={() => setShowRoomTimer(false)}
        />
        <InTreeDialog
          visible={capturing}
          title="正在保存截图"
          onRequestClose={() => {}}
          actions={[]}
        >
          <ActivityIndicator color={colors.primary} />
        </InTreeDialog>
        {dialog}
      </View>
    );
  }

  return (
    <View
      style={[styles.container, isFullScreen && styles.fullScreenContainer]}
    >
      {/* Header 区域 - 不再浮动 */}
      <View
        style={[
          styles.headerContainer,
          isFullScreen && styles.hidden,
          { paddingTop: Math.max(insets.top, headerLayout.paddingTop) },
        ]}
      >
        <View
          style={[
            styles.headerContent,
            {
              paddingLeft: Math.max(12, headerLayout.paddingLeft),
              paddingRight: Math.max(12, headerLayout.paddingRight),
            },
          ]}
        >
          <TouchableOpacity
            style={styles.backButtonWhite}
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel="返回"
          >
            <Icon name="arrow-left" size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {detail?.title || '直播间'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.qualityButtonHeader}
            onPress={() => setShowQualityModal(true)}
          >
            <Text style={styles.qualityButtonText}>
              {currentQuality?.name || currentQuality?.quality || '清晰度'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.fullScreenButtonHeader}
            onPress={enterFullScreen}
            accessibilityRole="button"
            accessibilityLabel="进入全屏"
          >
            <Icon name="maximize" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.moreButtonHeader}
            onPress={() => setShowMoreModal(true)}
          >
            <Icon name="more-horizontal" size={20} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {/* 普通/全屏共用同一层级和实例；仅切换几何，地址或线路变化才重建。 */}
      <View
        testID="room-video-frame"
        style={[
          styles.videoContainer,
          isFullScreen ? styles.fullScreenVideoFrame : { height: videoHeight },
        ]}
      >
        {playUrl && isFocus && decoderConfig?.room === roomKey ? (
          <PlayerSurface
            ref={videoSurface}
            mode={scaleMode}
            key={`stream-${currentLineIndex}-${playUrl}`}
            source={{
              uri: playUrl,
              initOptions: [
                '--no-drop-late-frames',
                '--no-skip-frames',
                '--rtsp-tcp',
                '--network-caching=2000',
                '--verbose=2',
                '--codec=264',
              ].concat(
                Platform.OS === 'ios' && decoderConfig.software
                  ? ['--no-videotoolbox', '--avcodec-hw=none']
                  : [],
                header,
              ),
            }}
            style={styles.video}
            paused={timedOut || (autoPause && inBackground)}
            autoAspectRatio={true}
            autoplay
            onLoad={event => {
              const size = event.videoSize;
              if (size?.width > 0 && size.height > 0) {
                setIsVertical(size.height > size.width);
              }
            }}
            onBuffering={(e: any) => {
              // 只在真正缓冲时显示 loading
              if (e?.isBuffering) {
                setLoading(true);
              } else {
                setLoading(false);
              }
            }}
            onPlaying={(e: any) => {
              setLoading(false);
            }}
            onEnd={(e: any) => {
              tryNextPlayLine();
            }}
            onError={() => {
              tryNextPlayLine();
            }}
            onStopped={(e: any) => {
              setLoading(false);
            }}
          />
        ) : null}

        {/* 未开播提示 */}
        {!liveStatus && (
          <View style={styles.notLiveOverlay}>
            <Text style={styles.notLiveText}>未开播</Text>
          </View>
        )}

        {/* 全屏控制栏 */}
        {isFullScreen && showControls && (
          <View style={styles.fullScreenControls} pointerEvents="box-none">
            <View
              style={[
                styles.fullScreenHeader,
                {
                  paddingTop: insets.top,
                  paddingLeft: Math.max(16, insets.left),
                  paddingRight: Math.max(
                    16,
                    headerLayout.getRightInsetForRange(
                      insets.top,
                      insets.top + 44,
                    ),
                  ),
                },
              ]}
            >
              <TouchableOpacity
                style={styles.fullScreenButton}
                onPress={exitFullScreen}
                accessibilityRole="button"
                accessibilityLabel="退出全屏"
              >
                <Icon name="x" size={24} color="#fff" />
              </TouchableOpacity>
              <View style={styles.fullScreenHeaderInfo}>
                <Text style={styles.fullScreenTitle} numberOfLines={1}>
                  {detail?.title || '直播间'}
                </Text>
              </View>
              <View style={styles.fullScreenHeaderActions}>
                <TouchableOpacity
                  style={styles.fullScreenActionButton}
                  onPress={() => setShowQualityModal(true)}
                >
                  <Text style={styles.fullScreenActionText}>
                    {currentQuality?.name ||
                      currentQuality?.quality ||
                      '清晰度'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* 点击显示/隐藏控制栏 */}
        <TouchableOpacity
          style={styles.tapArea}
          activeOpacity={1}
          onPress={() => setShowControls(!showControls)}
          accessibilityRole="button"
          accessibilityLabel="显示或隐藏播放控制"
        />

        {/* 加载状态 */}
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#fff" />
          </View>
        )}
      </View>

      <View style={[styles.roomDetails, isFullScreen && styles.hidden]}>
        {/* 用户资料区域 */}
        {detail && (
          <View style={styles.userProfile}>
            <View style={styles.avatarContainer}>
              <NetImage
                picUrl={detail.userAvatar || ''}
                width={48}
                height={48}
                borderRadius={24}
              />
            </View>
            <View style={styles.userInfo}>
              <Text style={styles.userName} numberOfLines={1}>
                {detail.userName}
              </Text>
              <View style={styles.userMeta}>
                {site?.logo && (
                  <Image source={site.logo} style={styles.siteLogo} />
                )}
                <Text style={styles.siteName}>{site?.name || ''}</Text>
                <View style={styles.onlineContainer}>
                  <Icon name="zap" size={14} color="#ff9800" />
                  <Text style={styles.onlineText}>{formatOnline(online)}</Text>
                </View>
              </View>
            </View>
            <TouchableOpacity
              style={[
                styles.followButton,
                followed && styles.followButtonActive,
              ]}
              onPress={followed ? handleUnfollow : handleFollow}
              activeOpacity={0.75}
            >
              <Icon
                name="heart"
                size={16}
                color={followed ? '#fff' : '#e74c3c'}
              />
              <Text
                style={[
                  styles.followButtonText,
                  followed && styles.followButtonTextActive,
                ]}
              >
                {followed ? '已关注' : '关注'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Tab 切换区域 */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[
              styles.tabItem,
              activeTab === 'chat' && styles.tabItemActive,
            ]}
            onPress={() => setActiveTab('chat')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'chat' && styles.tabTextActive,
              ]}
            >
              聊天
              <Text style={styles.connectionText}>
                {isDanmakuConnected ? '  已连接' : '  连接中'}
              </Text>
            </Text>
          </TouchableOpacity>
          {site_id === Constants.kBiliBili && (
            <TouchableOpacity
              style={[
                styles.tabItem,
                activeTab === 'sc' && styles.tabItemActive,
              ]}
              onPress={() => setActiveTab('sc')}
            >
              <Text
                style={[
                  styles.tabText,
                  activeTab === 'sc' && styles.tabTextActive,
                ]}
              >
                SC{superChats.length > 0 ? `(${superChats.length})` : ''}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[
              styles.tabItem,
              activeTab === 'follow' && styles.tabItemActive,
            ]}
            onPress={() => setActiveTab('follow')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'follow' && styles.tabTextActive,
              ]}
            >
              关注
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabItem,
              activeTab === 'settings' && styles.tabItemActive,
            ]}
            onPress={() => setActiveTab('settings')}
          >
            <Text
              style={[
                styles.tabText,
                activeTab === 'settings' && styles.tabTextActive,
              ]}
            >
              设置
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab 内容区域 */}
        <View style={styles.tabContent}>
          {activeTab === 'chat' && (
            <View style={styles.chatContainer}>
              <FlatList
                ref={messageListRef}
                data={messages}
                keyExtractor={(item, index) => `${item.type}-${index}`}
                renderItem={({ item }) => renderMessageItem(item)}
                contentContainerStyle={styles.chatList}
                onScrollBeginDrag={() => setDisableAutoScroll(true)}
                onContentSizeChange={() => {
                  if (!disableAutoScroll) {
                    messageListRef.current?.scrollToEnd({ animated: true });
                  }
                }}
              />
              {disableAutoScroll && (
                <TouchableOpacity
                  style={styles.scrollToBottomButton}
                  onPress={() => {
                    setDisableAutoScroll(false);
                    messageListRef.current?.scrollToEnd({ animated: true });
                  }}
                >
                  <Icon name="chevron-down" size={20} color="#fff" />
                  <Text style={styles.scrollToBottomText}>最新</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
          {activeTab === 'sc' && site_id === Constants.kBiliBili && (
            <ScrollView style={styles.scContainer}>
              {superChats.map((sc, index) => (
                <SuperChatCard
                  key={index}
                  message={sc}
                  onExpire={() => {
                    setSuperChats(prev => prev.filter((_, i) => i !== index));
                  }}
                />
              ))}
            </ScrollView>
          )}
          {activeTab === 'follow' && (
            <FlatList
              data={FollowService.getInstance().liveList}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <FollowUserItem
                  item={item}
                  playing={site_id === item.siteId && roomId === item.roomId}
                  onTap={() => {
                    // @ts-ignore
                    navigation.replace('RoomPlayer', {
                      site_id: item.siteId,
                      roomId: item.roomId,
                    });
                  }}
                />
              )}
              refreshControl={
                <RefreshControl
                  refreshing={false}
                  onRefresh={() => FollowService.getInstance().loadData(false)}
                />
              }
            />
          )}
          {activeTab === 'settings' && (
            <ScrollView style={styles.settingsContainer}>
              <Text style={styles.settingsSectionTitle}>聊天区</Text>
              <View style={styles.settingsCard}>
                <View style={styles.settingsItemRow}>
                  <Text style={styles.settingsItemLabel}>文字大小</Text>
                  <View style={styles.settingsItemValue}>
                    <TouchableOpacity
                      style={styles.settingsNumberButton}
                      onPress={async () => {
                        if (chatTextSize > 8) {
                          const newSize = chatTextSize - 1;
                          setChatTextSize(newSize);
                          await LocalStorageService.getInstance().setValue(
                            LocalStorageService.kChatTextSize,
                            newSize,
                          );
                        }
                      }}
                    >
                      <Icon
                        name="minus"
                        size={16}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                    <Text style={styles.settingsNumberValue}>
                      {chatTextSize}
                    </Text>
                    <TouchableOpacity
                      style={styles.settingsNumberButton}
                      onPress={async () => {
                        if (chatTextSize < 36) {
                          const newSize = chatTextSize + 1;
                          setChatTextSize(newSize);
                          await LocalStorageService.getInstance().setValue(
                            LocalStorageService.kChatTextSize,
                            newSize,
                          );
                        }
                      }}
                    >
                      <Icon
                        name="plus"
                        size={16}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.settingsDivider} />
                <View style={styles.settingsItemRow}>
                  <Text style={styles.settingsItemLabel}>上下间隔</Text>
                  <View style={styles.settingsItemValue}>
                    <TouchableOpacity
                      style={styles.settingsNumberButton}
                      onPress={async () => {
                        if (chatTextGap > 0) {
                          const newGap = chatTextGap - 1;
                          setChatTextGap(newGap);
                          await LocalStorageService.getInstance().setValue(
                            LocalStorageService.kChatTextGap,
                            newGap,
                          );
                        }
                      }}
                    >
                      <Icon
                        name="minus"
                        size={16}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                    <Text style={styles.settingsNumberValue}>
                      {chatTextGap}
                    </Text>
                    <TouchableOpacity
                      style={styles.settingsNumberButton}
                      onPress={async () => {
                        if (chatTextGap < 12) {
                          const newGap = chatTextGap + 1;
                          setChatTextGap(newGap);
                          await LocalStorageService.getInstance().setValue(
                            LocalStorageService.kChatTextGap,
                            newGap,
                          );
                        }
                      }}
                    >
                      <Icon
                        name="plus"
                        size={16}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.settingsDivider} />
                <View style={styles.settingsItemRow}>
                  <Text style={styles.settingsItemLabel}>气泡样式</Text>
                  <Switch
                    value={chatBubbleStyle}
                    onValueChange={async value => {
                      setChatBubbleStyle(value);
                      await LocalStorageService.getInstance().setValue(
                        LocalStorageService.kChatBubbleStyle,
                        value,
                      );
                    }}
                  />
                </View>
              </View>
              <Text style={styles.settingsSectionTitle}>更多设置</Text>
              <View style={styles.settingsCard}>
                <TouchableOpacity
                  style={styles.settingsAction}
                  onPress={() => {
                    // @ts-ignore
                    navigation.navigate('DanmuShield');
                  }}
                >
                  <Text style={styles.settingsActionText}>关键词屏蔽</Text>
                  <Icon
                    name="chevron-right"
                    size={20}
                    color={colors.disabled}
                  />
                </TouchableOpacity>
                <View style={styles.settingsDivider} />
                <TouchableOpacity
                  style={styles.settingsAction}
                  onPress={() => {
                    // @ts-ignore
                    navigation.navigate('DanmuSettings');
                  }}
                >
                  <Text style={styles.settingsActionText}>弹幕设置</Text>
                  <Icon
                    name="chevron-right"
                    size={20}
                    color={colors.disabled}
                  />
                </TouchableOpacity>
                <View style={styles.settingsDivider} />
                <TouchableOpacity
                  style={styles.settingsAction}
                  onPress={() => {
                    setShowRoomTimer(true);
                  }}
                >
                  <Text style={styles.settingsActionText}>定时关闭</Text>
                  <Icon
                    name="chevron-right"
                    size={20}
                    color={colors.disabled}
                  />
                </TouchableOpacity>
                <View style={styles.settingsDivider} />
                <TouchableOpacity
                  style={styles.settingsAction}
                  onPress={() => {
                    void showScaleSettings();
                  }}
                >
                  <Text style={styles.settingsActionText}>画面尺寸</Text>
                  <Icon
                    name="chevron-right"
                    size={20}
                    color={colors.disabled}
                  />
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>

        {/* 底部操作栏 */}
        <View style={styles.bottomActions}>
          <TouchableOpacity
            style={styles.bottomActionButton}
            onPress={handleRefresh}
          >
            <Icon name="refresh-cw" size={20} color={colors.textSecondary} />
            <Text style={styles.bottomActionText}>刷新</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bottomActionButton}
            onPress={handleShare}
          >
            <Icon name="share-2" size={20} color={colors.textSecondary} />
            <Text style={styles.bottomActionText}>分享</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bottomActionButton}
            onPress={() => setShowMoreModal(true)}
          >
            <Icon name="more-horizontal" size={20} color="#667085" />
            <Text style={styles.bottomActionText}>更多</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.bottomActionButton}
            onPress={enterFullScreen}
            accessibilityRole="button"
            accessibilityLabel="进入全屏"
          >
            <Icon name="maximize" size={20} color={colors.textSecondary} />
            <Text style={styles.bottomActionText}>全屏</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 更多操作菜单 */}
      <InTreeOverlay
        visible={showMoreModal}
        onRequestClose={() => setShowMoreModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>更多操作</Text>
              <TouchableOpacity onPress={() => setShowMoreModal(false)}>
                <Icon name="x" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.moreMenuList}>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  handleRefresh();
                }}
              >
                <Icon
                  name="refresh-cw"
                  size={20}
                  color={colors.textSecondary}
                />
                <Text style={styles.moreMenuText}>刷新</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  setShowQualityModal(true);
                }}
              >
                <Icon name="monitor" size={20} color={colors.textSecondary} />
                <Text style={styles.moreMenuText}>切换清晰度</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  setShowLineModal(true);
                }}
              >
                <Icon name="layers" size={20} color={colors.textSecondary} />
                <Text style={styles.moreMenuText}>切换线路</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  void showScaleSettings();
                }}
              >
                <Icon
                  name="maximize-2"
                  size={20}
                  color={colors.textSecondary}
                />
                <Text style={styles.moreMenuText}>画面尺寸</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  void captureScreenshot();
                }}
              >
                <Icon name="camera" size={20} color={colors.textSecondary} />
                <Text style={styles.moreMenuText}>截图</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  setShowRoomTimer(true);
                }}
              >
                <Icon name="clock" size={20} color={colors.textSecondary} />
                <Text style={styles.moreMenuText}>定时关闭</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  handleShare();
                }}
              >
                <Icon name="share-2" size={20} color={colors.textSecondary} />
                <Text style={styles.moreMenuText}>分享直播间</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  handleCopyUrl();
                }}
              >
                <Icon name="copy" size={20} color={colors.textSecondary} />
                <Text style={styles.moreMenuText}>复制链接</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreMenuItem}
                onPress={() => {
                  setShowMoreModal(false);
                  Alert.alert(
                    '播放信息',
                    `清晰度：${currentQuality?.name || currentQuality?.quality || '未知'}\n线路：${currentLineIndex + 1}/${Math.max(playUrls.length, 1)}\n弹幕：${isDanmakuConnected ? '已连接' : '未连接'}`,
                  );
                }}
              >
                <Icon name="info" size={20} color={colors.textSecondary} />
                <Text style={styles.moreMenuText}>播放信息</Text>
                <Icon name="chevron-right" size={20} color={colors.disabled} />
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </InTreeOverlay>

      <InTreeOverlay
        visible={showLineModal}
        onRequestClose={() => setShowLineModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>选择播放线路</Text>
                <Text style={styles.modalSubtitle}>
                  线路异常时可手动切换 CDN
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowLineModal(false)}>
                <Icon name="x" size={24} color="#667085" />
              </TouchableOpacity>
            </View>
            <View style={styles.qualityList}>
              {playUrls.map((_, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.qualityItem,
                    currentLineIndex === index && styles.qualityItemActive,
                  ]}
                  onPress={() => onLineChange(index)}
                >
                  <View>
                    <Text
                      style={[
                        styles.qualityItemText,
                        currentLineIndex === index &&
                          styles.qualityItemTextActive,
                      ]}
                    >
                      线路 {index + 1}
                    </Text>
                    <Text style={styles.lineHostText} numberOfLines={1}>
                      {(() => {
                        try {
                          return new URL(playUrls[index]).host;
                        } catch {
                          return '直播 CDN';
                        }
                      })()}
                    </Text>
                  </View>
                  {currentLineIndex === index && (
                    <Icon
                      name="check-circle"
                      size={20}
                      color={colors.primary}
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </InTreeOverlay>

      {/* 清晰度选择弹窗 */}
      <InTreeOverlay
        visible={showQualityModal}
        onRequestClose={() => setShowQualityModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>选择清晰度</Text>
              <TouchableOpacity onPress={() => setShowQualityModal(false)}>
                <Icon name="x" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.qualityList}>
              {qualities.map((quality, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.qualityItem,
                    currentQuality === quality && styles.qualityItemActive,
                  ]}
                  onPress={() => {
                    onQualityChange(quality);
                    setShowQualityModal(false);
                  }}
                >
                  <Text
                    style={[
                      styles.qualityItemText,
                      currentQuality === quality &&
                        styles.qualityItemTextActive,
                    ]}
                  >
                    {quality.name || quality.quality || `清晰度${index + 1}`}
                  </Text>
                  {currentQuality === quality && (
                    <Icon name="check" size={20} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </InTreeOverlay>
      <RoomAutoExit
        timer={autoExitTimer}
        visible={showRoomTimer}
        onClose={() => setShowRoomTimer(false)}
      />
      <InTreeDialog
        visible={capturing}
        title="正在保存截图"
        onRequestClose={() => {}}
        actions={[]}
      >
        <ActivityIndicator color={colors.primary} />
      </InTreeDialog>
      {dialog}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    fullScreenContainer: {
      flex: 1,
      backgroundColor: '#000',
      position: 'relative',
    },
    fullScreenVideoFrame: { flex: 1 },
    roomDetails: { flex: 1 },
    hidden: { display: 'none' },
    fullScreenControls: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 1000,
    },
    fullScreenHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingTop: 0,
      paddingBottom: 12,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    fullScreenButton: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    fullScreenHeaderInfo: {
      flex: 1,
      marginRight: 12,
    },
    fullScreenTitle: {
      fontSize: 16,
      fontWeight: 'bold',
      color: '#fff',
    },
    fullScreenHeaderActions: {
      flexDirection: 'row',
      gap: 8,
    },
    fullScreenActionButton: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: 'rgba(0, 0, 0, 0.6)',
      borderRadius: 16,
    },
    fullScreenActionText: {
      color: '#fff',
      fontSize: 12,
      fontWeight: '500',
    },
    videoContainer: {
      width: '100%',
      backgroundColor: '#000',
      position: 'relative',
    },
    video: {
      width: '100%',
      height: '100%',
      backgroundColor: '#000',
    },
    headerContainer: {
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    headerContent: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    backButtonWhite: {
      width: 44,
      height: 44,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 8,
    },
    headerInfo: {
      flex: 1,
      marginRight: 8,
    },
    headerTitle: {
      fontSize: 16,
      fontWeight: 'bold',
      color: colors.text,
    },
    headerTitleWhite: {
      fontSize: 16,
      fontWeight: 'bold',
      color: '#fff',
    },
    qualityButtonHeader: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      backgroundColor: colors.background,
      borderRadius: 16,
      minWidth: 44,
      minHeight: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    qualityButtonText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '500',
    },
    qualityButtonTextHeader: {
      color: colors.onPrimary,
      fontSize: 12,
      fontWeight: '500',
    },
    fullScreenButtonHeader: {
      padding: 8,
      marginLeft: 8,
    },
    tapArea: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 998,
    },
    loadingOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.3)',
      zIndex: 999,
    },
    notLiveOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      zIndex: 997,
    },
    notLiveText: {
      fontSize: 16,
      color: '#fff',
    },
    userProfile: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: colors.divider,
      backgroundColor: colors.surface,
    },
    avatarContainer: {
      width: 56,
      height: 56,
      borderRadius: 28,
      borderWidth: 1,
      borderColor: colors.divider,
      padding: 2,
      marginRight: 12,
    },
    userInfo: {
      flex: 1,
      marginRight: 12,
    },
    userName: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 4,
    },
    userMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    siteLogo: {
      width: 20,
      height: 20,
    },
    siteName: {
      fontSize: 12,
      color: colors.disabled,
    },
    onlineContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    onlineText: {
      fontSize: 12,
      color: colors.disabled,
    },
    tabBar: {
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    tabItem: {
      flex: 1,
      paddingVertical: 12,
      alignItems: 'center',
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabItemActive: {
      borderBottomColor: colors.primary,
    },
    tabText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    tabTextActive: {
      color: colors.primary,
      fontWeight: '600',
    },
    connectionText: {
      color: '#12a150',
      fontSize: 10,
      fontWeight: '500',
    },
    tabContent: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    chatContainer: {
      flex: 1,
      position: 'relative',
    },
    chatList: {
      padding: 12,
    },
    messageItem: {
      paddingVertical: 4,
    },
    messageBubble: {
      alignSelf: 'flex-start',
      backgroundColor: 'rgba(176, 196, 222, 0.25)',
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 6,
      maxWidth: '80%',
    },
    messageText: {
      color: colors.text,
      lineHeight: 20,
    },
    messageUserName: {
      color: colors.disabled,
    },
    systemMessage: {
      marginVertical: 4,
      paddingVertical: 4,
    },
    systemMessageText: {
      fontSize: 14,
      color: colors.disabled,
      fontStyle: 'italic',
    },
    scrollToBottomButton: {
      position: 'absolute',
      right: 12,
      bottom: 12,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      gap: 4,
    },
    scrollToBottomText: {
      color: '#fff',
      fontSize: 14,
      fontWeight: '500',
    },
    scContainer: {
      flex: 1,
      padding: 12,
    },
    scItem: {
      backgroundColor: colors.surfaceLow,
      padding: 12,
      borderRadius: 8,
      marginBottom: 12,
    },
    scUserName: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.text,
      marginBottom: 4,
    },
    scMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: 4,
    },
    scPrice: {
      fontSize: 12,
      color: '#ff9800',
      fontWeight: '500',
    },
    settingsContainer: {
      flex: 1,
      padding: 12,
    },
    settingsSectionTitle: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
      marginTop: 16,
      marginBottom: 8,
      paddingHorizontal: 12,
    },
    settingsCard: {
      backgroundColor: colors.surfaceLow,
      borderRadius: 8,
      marginBottom: 12,
      padding: 12,
    },
    settingsItemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      paddingHorizontal: 16,
    },
    settingsItemLabel: {
      fontSize: 16,
      color: colors.text,
    },
    settingsItemValue: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    settingsNumberButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.outline,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.surface,
    },
    settingsNumberValue: {
      fontSize: 16,
      color: colors.text,
      minWidth: 40,
      textAlign: 'center',
    },
    settingsDivider: {
      height: 1,
      backgroundColor: colors.surfaceLow,
      marginHorizontal: 16,
    },
    settingsAction: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    settingsActionText: {
      fontSize: 14,
      color: colors.text,
    },
    moreButtonHeader: {
      padding: 8,
      marginLeft: 8,
    },
    moreMenuList: {
      maxHeight: '70%',
    },
    moreMenuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
      gap: 12,
    },
    moreMenuText: {
      flex: 1,
      fontSize: 16,
      color: colors.text,
    },
    followButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: '#e74c3c',
      gap: 4,
    },
    followButtonActive: {
      backgroundColor: '#e74c3c',
    },
    followButtonText: {
      fontSize: 14,
      color: '#e74c3c',
      fontWeight: '500',
    },
    followButtonTextActive: {
      color: colors.onPrimary,
    },
    bottomActions: {
      flexDirection: 'row',
      paddingHorizontal: 12,
      paddingTop: 10,
      paddingBottom: 12,
      borderTopWidth: 1,
      borderColor: colors.divider,
      backgroundColor: colors.surface,
      justifyContent: 'space-around',
    },
    bottomActionButton: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 64,
      minHeight: 44,
      gap: 4,
    },
    bottomActionText: {
      fontSize: 12,
      color: colors.textSecondary,
      marginTop: 2,
    },
    bottomActionTextActive: {
      color: '#f44336',
    },
    errorContainer: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    backButton: {
      padding: 8,
    },
    placeholder: {
      width: 40,
    },
    errorContent: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 20,
    },
    errorTitle: {
      fontSize: 18,
      fontWeight: '500',
      color: colors.text,
      marginTop: 16,
      marginBottom: 8,
    },
    errorMessage: {
      fontSize: 14,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: 8,
    },
    errorInfo: {
      fontSize: 12,
      color: colors.disabled,
      marginBottom: 24,
    },
    errorActions: {
      flexDirection: 'row',
      gap: 12,
    },
    errorButton: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.outline,
      gap: 6,
    },
    errorButtonPrimary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    errorButtonText: {
      fontSize: 14,
      color: colors.textSecondary,
    },
    errorButtonTextPrimary: {
      color: colors.onPrimary,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-end',
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: '60%',
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: colors.divider,
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: 'bold',
      color: colors.text,
    },
    modalSubtitle: {
      marginTop: 4,
      color: '#98a2b3',
      fontSize: 12,
    },
    qualityList: {
      padding: 20,
    },
    qualityItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: 16,
      paddingHorizontal: 16,
      marginBottom: 8,
      borderRadius: 12,
      backgroundColor: colors.surfaceLow,
    },
    qualityItemActive: {
      backgroundColor: colors.primaryContainer,
    },
    qualityItemText: {
      fontSize: 16,
      color: colors.text,
    },
    qualityItemTextActive: {
      color: colors.primary,
      fontWeight: '600',
    },
    lineHostText: {
      maxWidth: 260,
      marginTop: 4,
      color: '#98a2b3',
      fontSize: 12,
    },
  });
