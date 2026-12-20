import { useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Text } from './text';
import jssdk from '@htyf-mp/js-sdk';
import InTreeDialog from './in-tree-dialog';
import { statement } from '../assets/statement';

/** 原版声明与接受/退出操作；宿主无法关闭时保持声明，避免误进入应用。 */
export default function StatementDialog({
  visible,
  onAccept,
}: {
  visible: boolean;
  onAccept: () => void;
}) {
  const styles = useThemeStyles(createStyles);

  const exit = () => {
    void jssdk.closeApp();
  };
  return (
    <InTreeDialog
      visible={visible}
      title="免责声明"
      onRequestClose={exit}
      actions={[
        { label: '退出', onPress: exit },
        { label: '已阅读并同意', onPress: onAccept },
      ]}
    >
      <Text selectable style={styles.text}>
        {statement}
      </Text>
    </InTreeDialog>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    text: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20.02,
      letterSpacing: 0.25,
    },
  });
