import { useThemeStyles, useAppTheme } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
// 公共页面 Header 组件 - 自动处理胶囊按钮布局
import React, { ReactNode, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Text } from './text';
import { useNavigation } from '@react-navigation/native';
import { useHeaderLayout } from '../utils/header';
import { headerToolbarLayout } from '../utils/headerToolbarLayout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { G, Path } from 'react-native-svg';

export interface PageHeaderProps {
  /** 标题文本 */
  title: string;
  /** 是否显示返回按钮（默认根据 navigation.canGoBack() 判断） */
  showBack?: boolean;
  /** 原版页面自定义 leading 操作，例如关注页刷新。 */
  leftContent?: ReactNode;
  /** 右侧操作区域 */
  rightContent?: ReactNode;
  /** 自定义样式 */
  style?: ViewStyle;
  /** 标题样式 */
  titleStyle?: ViewStyle;
  /** 背景色 */
  backgroundColor?: string;
  /** 文字颜色 */
  textColor?: string;
  /** 返回按钮点击事件（默认 navigation.goBack()） */
  onBackPress?: () => void;
}

const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  showBack,
  leftContent,
  rightContent,
  style,
  titleStyle,
  backgroundColor,
  textColor,
  onBackPress,
}) => {
  const styles = useThemeStyles(createStyles);
  const { colors } = useAppTheme();
  backgroundColor ??= colors.surface;
  textColor ??= colors.appBarText;

  const navigation = useNavigation();
  const headerLayout = useHeaderLayout();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [actionWidth, setActionWidth] = useState(0);
  const [measuredTitle, setMeasuredTitle] = useState({ title: '', width: 0 });

  const canGoBack = navigation.canGoBack();
  const shouldShowBack = showBack !== undefined ? showBack : canGoBack;
  const layout = headerToolbarLayout({
    width,
    safeLeft: insets.left,
    safeRight: insets.right,
    rightInset: headerLayout.getRightInsetForRange(
      headerLayout.paddingTop,
      headerLayout.paddingTop + 56,
    ),
    hasBack: !!leftContent || shouldShowBack,
    actionWidth: rightContent ? actionWidth : 0,
    titleWidth: measuredTitle.title === title ? measuredTitle.width : 0,
  });

  const handleBackPress = () => {
    if (onBackPress) {
      onBackPress();
    } else if (canGoBack) {
      navigation.goBack();
    }
  };

  return (
    <View
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[
        styles.container,
        {
          paddingTop: headerLayout.paddingTop,
          backgroundColor,
        },
        style,
      ]}
    >
      <View style={[styles.content, { height: layout.height }]}>
        {/* 左侧：返回按钮 */}
        {leftContent ? (
          <View
            style={[
              styles.backButton,
              {
                left: layout.backLeft,
                top: layout.backTop,
                width: layout.backSize,
                height: layout.backSize,
              },
            ]}
          >
            {leftContent}
          </View>
        ) : shouldShowBack ? (
          <TouchableOpacity
            style={[
              styles.backButton,
              {
                left: layout.backLeft,
                top: layout.backTop,
                width: layout.backSize,
                height: layout.backSize,
              },
            ]}
            onPress={handleBackPress}
            accessibilityRole="button"
            accessibilityLabel="返回"
          >
            {/* Flutter iOS BackButtonIcon: MaterialIcons arrow_back_ios_new_rounded (0xf570).
                官方字体轮廓，512 em；许可证见 docs/licenses/MaterialIcons.txt。 */}
            <Svg width={24} height={24} viewBox="0 0 512 512">
              <G transform="translate(0 512) scale(1 -1)">
                <Path
                  fill={textColor}
                  d="M360 451C350 461 333 461 322 451L143 271C135 263 135 249 143 241L322 62C333 51 350 51 360 62C371 72 371 89 360 99L204 256L360 413C371 423 371 440 360 451Z"
                />
              </G>
            </Svg>
          </TouchableOpacity>
        ) : null}

        {/* 中间：标题 */}
        <View
          style={[
            styles.titleContainer,
            {
              left: layout.titleLeft,
              maxWidth: layout.titleMaxWidth,
              // 测量前不绘制错误位置；文字宽度不依赖 left，避免布局反馈循环。
              opacity:
                measuredTitle.title === title && measuredTitle.width > 0
                  ? 1
                  : 0,
            },
            titleStyle,
          ]}
        >
          <Text
            style={[styles.title, { color: textColor }]}
            numberOfLines={1}
            accessibilityRole="header"
            onLayout={event => {
              const next = event.nativeEvent.layout.width;
              setMeasuredTitle(previous =>
                previous.title === title &&
                Math.abs(previous.width - next) < 0.5
                  ? previous
                  : { title, width: next },
              );
            }}
          >
            {title}
          </Text>
        </View>

        {/* 右侧：仅在有实际操作时渲染 */}
        {rightContent ? (
          <View
            onLayout={event => setActionWidth(event.nativeEvent.layout.width)}
            style={[
              styles.rightContent,
              { right: layout.actionRight, maxWidth: layout.actionMaxWidth },
            ]}
          >
            {rightContent}
          </View>
        ) : null}
      </View>
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {},
    content: {
      position: 'relative',
      height: 56,
    },
    backButton: {
      position: 'absolute',
      justifyContent: 'center',
      alignItems: 'center',
    },
    titleContainer: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      justifyContent: 'center',
    },
    title: {
      fontSize: 16,
      letterSpacing: 0,
      textAlign: 'center',
    },
    rightContent: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 44,
    },
  });

export default PageHeader;
