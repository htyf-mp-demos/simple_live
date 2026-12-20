import { useThemeStyles, useAppTheme } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import React, { useState } from 'react';
import {
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text } from '../../components/text';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Feather';
import InTreeDialog from '../../components/in-tree-dialog';
import StatementDialog from '../../components/statement-dialog';
import { useHeaderLayout } from '../../utils/header';
import app from '../../../app.json';

const groups = [
  [{ title: '观看记录', icon: 'clock', route: 'History' }],
  [{ title: '账号管理', icon: 'user', route: 'Account' }],
  [{ title: '数据同步', icon: 'monitor', route: 'Sync' }],
  [{ title: '链接解析', icon: 'link', route: 'Parse' }],
  [
    { title: '外观设置', icon: 'moon', route: 'AppStyleSetting' },
    { title: '主页设置', icon: 'home', route: 'IndexedSettings' },
    { title: '直播设置', icon: 'play-circle', route: 'PlaySettings' },
    { title: '弹幕设置', icon: 'type', route: 'DanmuSettings' },
    { title: '关注设置', icon: 'heart', route: 'FollowSettings' },
    { title: '定时关闭', icon: 'clock', route: 'AutoExitSettings' },
    { title: '其他设置', icon: 'grid', route: 'OtherSettings' },
  ],
];

/** 原版我的页菜单顺序/分组和 Logo 信息行，恢复弹幕设置、声明及开源入口。 */
export default function MinePage() {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();

  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const header = useHeaderLayout();
  const [dialog, setDialog] = useState<'about' | 'statement' | null>(null);
  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={{
          padding: 4,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 4,
        }}
      >
        <TouchableOpacity
          style={[
            styles.brand,
            {
              paddingRight: Math.max(
                16,
                header.getRightInsetForRange(insets.top + 16, insets.top + 88),
              ),
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="关于 Simple Live"
          onPress={() => setDialog('about')}
        >
          <Image
            source={require('../../assets/images/logo.png')}
            style={styles.logo}
          />
          <View style={styles.brandText}>
            <Text style={styles.title}>Simple Live</Text>
            <Text style={styles.subtitle}>简简单单看直播</Text>
          </View>
          <Icon name="chevron-right" size={24} color="#808080" />
        </TouchableOpacity>
        <View style={styles.divider} />
        {groups.map((group, index) => (
          <View key={index}>
            {group.map(item => (
              <TouchableOpacity
                key={item.route}
                style={styles.menu}
                accessibilityRole="button"
                onPress={() => navigation.navigate(item.route)}
              >
                <Icon name={item.icon} size={24} color={colors.textSecondary} />
                <Text style={styles.menuText}>{item.title}</Text>
                <Icon name="chevron-right" size={24} color="#808080" />
              </TouchableOpacity>
            ))}
            <View style={styles.divider} />
          </View>
        ))}
        <TouchableOpacity
          style={styles.menu}
          accessibilityRole="button"
          onPress={() => setDialog('statement')}
        >
          <Icon name="alert-circle" size={24} color={colors.textSecondary} />
          <Text style={styles.menuText}>免责声明</Text>
          <Icon name="chevron-right" size={24} color="#808080" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.menu}
          accessibilityRole="link"
          onPress={() => {
            void Linking.openURL(
              'https://github.com/xiaoyaocz/dart_simple_live',
            );
          }}
        >
          <Icon name="github" size={24} color={colors.textSecondary} />
          <Text style={styles.menuText}>开源主页</Text>
          <Icon name="chevron-right" size={24} color="#808080" />
        </TouchableOpacity>
      </ScrollView>
      <InTreeDialog
        visible={dialog === 'about'}
        title="Simple Live"
        onRequestClose={() => setDialog(null)}
        actions={[{ label: '关闭', onPress: () => setDialog(null) }]}
      >
        <Image
          source={require('../../assets/images/logo.png')}
          style={styles.aboutLogo}
        />
        <Text style={styles.title}>简简单单看直播</Text>
        <Text style={styles.subtitle}>HTYF Ver {app.htyf.version}</Text>
      </InTreeDialog>
      <StatementDialog
        visible={dialog === 'statement'}
        onAccept={() => setDialog(null)}
      />
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.surface },
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 72,
      paddingHorizontal: 16,
    },
    brandText: { flex: 1, marginLeft: 16, minWidth: 0 },
    logo: { width: 56, height: 56 },
    aboutLogo: { width: 48, height: 48, marginBottom: 16 },
    title: { fontSize: 16, color: colors.text },
    subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    divider: {
      height: 1,
      backgroundColor: 'rgba(128,128,128,0.1)',
      marginHorizontal: 12,
      marginVertical: 8,
    },
    menu: {
      flexDirection: 'row',
      alignItems: 'center',
      height: 56,
      paddingHorizontal: 16,
      borderRadius: 8,
    },
    menuText: { flex: 1, marginLeft: 16, fontSize: 16, color: colors.text },
  });
