import { useThemeStyles } from '../app/theme';
import { ThemeColors } from '../app/themeColors';
import React, {
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from './text';
import InTreeDialog from './in-tree-dialog';

interface DialogContent {
  id: number;
  title: string;
  body: ReactNode;
  actions: { label: string; onPress: () => void }[];
  dismiss: () => void;
}

/** 页面自有的确认/消息/选择弹层；返回键和卸载均结束等待，不创建宿主外的原生窗口。 */
export function useInTreeDialog() {
  const [request, setRequest] = useState<DialogContent | null>(null);
  const pending = useRef<(() => void) | undefined>(undefined);
  const sequence = useRef(0);
  useEffect(
    () => () => {
      pending.current?.();
    },
    [],
  );

  const ask = useCallback(
    <T,>(
      build: (
        finish: (value: T) => void,
      ) => Omit<DialogContent, 'dismiss' | 'id'>,
      cancellation: T,
    ): Promise<T> => {
      pending.current?.();
      const id = ++sequence.current;
      return new Promise(resolve => {
        const finish = (value: T) => {
          if (sequence.current !== id) return;
          pending.current = undefined;
          setRequest(null);
          resolve(value);
        };
        // 卸载/替换时仅结束 Promise，不在已卸载组件上 setState。
        pending.current = () => resolve(cancellation);
        setRequest({
          ...build(finish),
          id,
          dismiss: () => finish(cancellation),
        });
      });
    },
    [],
  );

  const showMessage = useCallback(
    (title: string, message: string) =>
      ask<void>(
        finish => ({
          title,
          body: <DialogMessage message={message} selectable />,
          actions: [{ label: '确定', onPress: () => finish() }],
        }),
        undefined,
      ),
    [ask],
  );

  const confirm = useCallback(
    (title: string, message: string) =>
      ask<boolean>(
        finish => ({
          title,
          body: <DialogMessage message={message} />,
          actions: [
            { label: '取消', onPress: () => finish(false) },
            { label: '确定', onPress: () => finish(true) },
          ],
        }),
        false,
      ),
    [ask],
  );

  const choose = useCallback(
    <T extends string>(
      title: string,
      options: Record<T, string>,
      selected: string,
    ) =>
      ask<T | undefined>(
        finish => ({
          title,
          body: (
            <DialogOptions
              options={options}
              selected={selected}
              onChoose={value => finish(value as T)}
            />
          ),
          actions: [{ label: '取消', onPress: () => finish(undefined) }],
        }),
        undefined,
      ),
    [ask],
  );

  return {
    showMessage,
    confirm,
    choose,
    dialog: (
      <InTreeDialog
        key={request?.id ?? 'hidden'}
        visible={!!request}
        title={request?.title || ''}
        onRequestClose={request?.dismiss || (() => {})}
        actions={request?.actions || []}
      >
        {request?.body}
      </InTreeDialog>
    ),
  };
}

function DialogMessage({
  message,
  selectable,
}: {
  message: string;
  selectable?: boolean;
}) {
  const styles = useThemeStyles(createStyles);
  return (
    <Text selectable={selectable} style={styles.message}>
      {message}
    </Text>
  );
}
function DialogOptions({
  options,
  selected,
  onChoose,
}: {
  options: Record<string, string>;
  selected: string;
  onChoose: (value: string) => void;
}) {
  const styles = useThemeStyles(createStyles);
  return (
    <View>
      {Object.entries(options).map(([value, label]) => (
        <TouchableOpacity
          key={value}
          accessibilityRole="radio"
          accessibilityState={{ checked: value === selected }}
          style={styles.option}
          onPress={() => onChoose(value)}
        >
          <Text style={[styles.radio, value === selected && styles.selected]}>
            {value === selected ? '◉' : '○'}
          </Text>
          <Text style={styles.label}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    message: {
      fontSize: 14,
      color: colors.text,
      lineHeight: 20.02,
      letterSpacing: 0.25,
    },
    option: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 8,
    },
    radio: { fontSize: 24, color: colors.textSecondary, marginRight: 16 },
    selected: { color: colors.primary },
    label: { flex: 1, color: colors.text, fontSize: 16 },
  });
