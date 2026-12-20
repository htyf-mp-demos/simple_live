import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import jssdk from '@htyf-mp/js-sdk';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/text';
import FollowTransferField from './follow-transfer-field';
import { followTextDialogWidth } from './follow-text-layout';
import InTreeDialog from '../../components/in-tree-dialog';
import InTreeOverlay from '../../components/in-tree-overlay';
import { ScopedOverlay } from '../../components/scoped-overlay';
import FollowSourceIcon from '../../components/follow-source-icon';
import { useAppTheme, useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import { useHeaderLayout } from '../../utils/header';
import type { FollowService } from '../../services/FollowService';
import { pickFollowFile, saveFollowFile } from '../../services/followFiles';

const options = [
  { key: 'save', label: '导出文件', icon: 'save' },
  { key: 'open', label: '导入文件', icon: 'folder' },
  { key: 'export', label: '导出文本', icon: 'text' },
  { key: 'import', label: '导入文本', icon: 'file' },
  { key: 'tags', label: '标签管理', icon: 'tag' },
] as const;
type Action = (typeof options)[number]['key'];

/** Original follow overflow/transfer flows, all transient UI owned by this miniapp. */
export default function FollowActions({
  service,
  onRefresh,
  onManage,
}: {
  service: FollowService;
  onRefresh: () => Promise<void>;
  onManage: () => void;
}) {
  const styles = useThemeStyles(createStyles),
    { colors } = useAppTheme(),
    header = useHeaderLayout(),
    insets = useSafeAreaInsets();
  const viewport = useWindowDimensions();
  const [mode, setMode] = useState<'menu' | 'import' | 'export'>(),
    [text, setText] = useState(''),
    [snapshot, setSnapshot] = useState('');
  const [inputHeight, setInputHeight] = useState(152);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [intrinsic, setIntrinsic] = useState<{ text: string; width: number }>();
  const [textRequest, setTextRequest] = useState(0);
  const dialogWidth = followTextDialogWidth(
    text ? intrinsic?.width || 0 : 0,
    viewport.width,
  );
  const measureIntrinsic = (width: number) =>
    setIntrinsic(previous =>
      previous?.text === text && previous.width === width
        ? previous
        : { text, width },
    );
  const changeText = (value: string) => {
    setText(value);
    if (!value) {
      setIntrinsic(undefined);
      setInputHeight(152);
    }
  };
  const alive = useRef(true),
    working = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const run = async (work: () => Promise<void>, failed: string) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (reason) {
      if (alive.current)
        setError(
          failed === '导入失败，请检查内容是否正确'
            ? failed
            : `${failed}：${reason instanceof Error ? reason.message : '请重试'}`,
        );
    } finally {
      working.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const choose = (action: Action) => {
    setMode(undefined);
    setError('');
    setNotice('');
    if (action === 'tags') {
      onManage();
      return;
    }
    if (action === 'import') {
      setTextRequest(value => value + 1);
      setText('');
      setInputHeight(152);
      setIntrinsic(undefined);
      setMode('import');
      return;
    }
    if (action === 'export' || action === 'save') {
      if (!service.followList.length) {
        setNotice('列表为空');
        return;
      }
      const content = service.generateJson();
      if (action === 'export') {
        setTextRequest(value => value + 1);
        setInputHeight(152);
        setIntrinsic(undefined);
        setSnapshot(content);
        setText(content);
        setMode('export');
        return;
      }
      void run(async () => {
        const saved = await saveFollowFile(content, {
          isActive: () => alive.current,
        });
        if (alive.current && saved) setNotice('已导出关注列表');
      }, '导出失败');
      return;
    }
    void run(async () => {
      const content = await pickFollowFile();
      if (!alive.current || content === null) return;
      await service.inputJson(content);
      if (!alive.current) return;
      setNotice('导入成功');
      await onRefresh();
    }, '导入失败');
  };
  const importText = () => {
    if (!text.length) {
      setError('内容为空');
      return;
    }
    void run(async () => {
      await service.inputJson(text);
      if (!alive.current) return;
      setMode(undefined);
      setNotice('导入成功');
      await onRefresh();
    }, '导入失败，请检查内容是否正确');
  };
  const close = () => {
    if (!busy) {
      setMode(undefined);
      setError('');
    }
  };
  const actions =
    mode === 'import'
      ? [
          { label: '关闭', onPress: close },
          {
            label: '粘贴',
            onPress: () => {
              void run(async () => {
                const value = await jssdk.getClipboardString();
                if (alive.current) changeText(value || '');
              }, '粘贴失败');
            },
          },
          { label: '导入', onPress: importText },
        ]
      : [
          { label: '关闭', onPress: close },
          {
            label: '复制',
            onPress: () => {
              void run(async () => {
                await jssdk.setClipboardString(snapshot);
                if (alive.current) {
                  setMode(undefined);
                  setNotice('已复制到剪贴板');
                }
              }, '复制失败');
            },
          },
        ];
  const top = header.paddingTop + 8,
    right = Math.max(
      8,
      insets.right || 0,
      header.getRightInsetForRange(header.paddingTop, header.paddingTop + 56),
    );
  return (
    <>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="关注菜单"
        accessibilityState={{ expanded: mode === 'menu', disabled: busy }}
        disabled={busy}
        style={styles.iconButton}
        onPress={() => {
          setError('');
          setMode('menu');
        }}
      >
        <FollowSourceIcon name="more" color={colors.appBarText} />
      </TouchableOpacity>
      <InTreeOverlay visible={mode === 'menu'} onRequestClose={close}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          onPress={close}
        />
        <View accessibilityRole="menu" style={[styles.menu, { top, right }]}>
          {options.map(option => (
            <TouchableOpacity
              key={option.key}
              accessibilityRole="menuitem"
              accessibilityLabel={option.label}
              style={styles.menuRow}
              onPress={() => choose(option.key)}
            >
              <FollowSourceIcon name={option.icon} color={colors.onSurface} />
              <Text style={styles.menuLabel}>{option.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </InTreeOverlay>
      <InTreeDialog
        key={textRequest}
        visible={mode === 'import' || mode === 'export'}
        title={mode === 'import' ? '从文本导入' : '导出为文本'}
        onRequestClose={close}
        actions={actions}
        avoidKeyboard
        width={dialogWidth}
        standardPadding
      >
        <FollowTransferField
          value={text}
          onChangeText={changeText}
          placeholder={mode === 'import' ? '请输入内容' : undefined}
          // Original TextField stays editable during clipboard/DB work.
          // Toggling UIKit editable off resigns focus and hides the keyboard.
          editable
          dialogWidth={dialogWidth}
          height={inputHeight}
          measurementReady={intrinsic?.text === text}
          onIntrinsicWidth={measureIntrinsic}
          onHeight={setInputHeight}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </InTreeDialog>
      {!!notice && (
        <ScopedOverlay>
          <View
            pointerEvents="none"
            style={[styles.toast, { bottom: (insets.bottom || 0) + 72 }]}
          >
            <Text accessibilityRole="alert" style={styles.toastText}>
              {notice}
            </Text>
          </View>
        </ScopedOverlay>
      )}
      {!!error && mode !== 'import' && mode !== 'export' && (
        <ScopedOverlay>
          <View style={[styles.failure, { bottom: (insets.bottom || 0) + 72 }]}>
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="关闭提示"
              onPress={() => setError('')}
            >
              <Text style={styles.dismiss}>关闭</Text>
            </TouchableOpacity>
          </View>
        </ScopedOverlay>
      )}
    </>
  );
}
const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    iconButton: {
      width: 48,
      height: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menu: {
      position: 'absolute',
      width: 168,
      borderRadius: 4,
      paddingVertical: 8,
      backgroundColor: c.surfaceContainer,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 8,
    },
    menuRow: {
      height: 48,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
    },
    menuLabel: {
      fontSize: 14,
      color: c.onSurface,
      fontWeight: '500',
      letterSpacing: 0.1,
      lineHeight: 20,
      marginLeft: 12,
    },
    error: { color: c.error, fontSize: 14, marginTop: 12 },
    toast: {
      position: 'absolute',
      alignSelf: 'center',
      maxWidth: '90%',
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: c.text,
    },
    toastText: { fontSize: 14, color: c.background },
    failure: {
      position: 'absolute',
      left: 24,
      right: 24,
      padding: 16,
      backgroundColor: c.dialog,
      borderRadius: 12,
    },
    dismiss: {
      fontSize: 14,
      color: c.primary,
      textAlign: 'right',
      marginTop: 12,
    },
  });
