import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/text';
import SourceTextInput from '../../components/source-text-input';
import FollowSourceIcon from '../../components/follow-source-icon';
import SourceFontRuns, {
  sourceFontPaintStyle,
} from '../../components/source-font-runs';
import InTreeOverlay from '../../components/in-tree-overlay';
import TagReorderSurface from './tag-reorder-surface';
import SourceRadio from '../../components/source-radio';
import useTagPickerScroll from './tag-picker-scroll';
import { useAppTheme, useThemeStyles } from '../../app/theme';
import { ThemeColors } from '../../app/themeColors';
import { FollowUser, FollowUserTag } from '../../models/FollowUser';

interface TagManagerProps {
  tags: FollowUserTag[];
  onClose: () => void;
  onAdd: (name: string) => Promise<unknown>;
  onRename: (id: string, name: string) => Promise<void>;
  onDelete: (tag: FollowUserTag) => Promise<void>;
  onMove: (
    id: string,
    index: number,
    expectedIds?: readonly string[],
  ) => Promise<void>;
}

/** Mounted only while open, so drafts never survive dismissal or leak into another miniapp. */
export function FollowTagManager({
  tags,
  onClose,
  onAdd,
  onRename,
  onDelete,
  onMove,
}: TagManagerProps) {
  const styles = useThemeStyles(createStyles),
    { colors } = useAppTheme();
  const { height } = useWindowDimensions();
  const [editor, setEditor] = useState<FollowUserTag | 'new'>();
  const [editorRequest, setEditorRequest] = useState(0);
  const [name, setName] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const run = async (work: () => Promise<unknown>, after?: () => void) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
      after?.();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '保存失败，请重试');
    } finally {
      setBusy(false);
    }
  };
  const edit = (tag: FollowUserTag | 'new') => {
    setEditorRequest(value => value + 1);
    setError('');
    setName(tag === 'new' ? '' : tag.tag);
    setEditor(tag);
  };
  const save = () => {
    void run(
      () => (editor === 'new' ? onAdd(name) : onRename(editor!.id, name)),
      () => setEditor(undefined),
    );
  };
  return (
    <>
      <InTreeOverlay
        visible
        onRequestClose={() => {
          if (!busy) onClose();
        }}
      >
        <TagReorderSurface
          tags={tags}
          enabled={!busy && !editor}
          hidden={!!editor}
          onRename={edit}
          onDelete={tag => {
            void run(() => onDelete(tag));
          }}
          onMove={(id, index, expectedIds) =>
            run(() => onMove(id, index, expectedIds))
          }
        >
          {list => (
            <View
              style={styles.sheetOverlay}
              accessibilityElementsHidden={!!editor}
              importantForAccessibility={
                editor ? 'no-hide-descendants' : 'auto'
              }
            >
              <Pressable
                accessible={false}
                style={StyleSheet.absoluteFill}
                onPress={() => {
                  if (!busy) onClose();
                }}
              />
              <View style={[styles.sheet, { height: (height * 9) / 16 }]}>
                <View style={styles.headingRow}>
                  <Text
                    accessibilityRole="header"
                    style={[styles.sheetTitle, sourceFontPaintStyle(0.5)]}
                  >
                    <SourceFontRuns value="标签管理" size={16} spacing={0.5} />
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="关闭标签管理"
                    style={styles.iconButton}
                    disabled={busy}
                    onPress={onClose}
                  >
                    <FollowSourceIcon
                      name="close"
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
                <View style={styles.divider} />
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityLabel="添加标签"
                  style={styles.row}
                  disabled={busy}
                  onPress={() => edit('new')}
                >
                  <FollowSourceIcon name="add" color={colors.textSecondary} />
                  <Text style={[styles.rowText, sourceFontPaintStyle(0.5)]}>
                    <SourceFontRuns value="添加标签" size={16} spacing={0.5} />
                  </Text>
                </TouchableOpacity>
                <View style={styles.divider} />
                {!!error && (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                )}
                {list}
              </View>
            </View>
          )}
        </TagReorderSurface>
      </InTreeOverlay>
      <TagDialog
        key={editorRequest}
        visible={!!editor}
        title={editor === 'new' ? '添加标签' : '修改标签'}
        onRequestClose={() => {
          if (!busy) setEditor(undefined);
        }}
        actions={[
          {
            label: '否',
            onPress: () => {
              if (!busy) setEditor(undefined);
            },
          },
          { label: '是', onPress: save },
        ]}
      >
        <TagNameField
          value={name}
          onChangeText={setName}
          editable={!busy}
          onSubmitEditing={save}
        />
        {!!error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
      </TagDialog>
    </>
  );
}

/** Source tag editors open unfocused. The outline paints inside the fixed48pt
 * field, so focus does not change text padding or the surrounding dialog. */
function TagNameField({
  value,
  onChangeText,
  editable,
  onSubmitEditing,
}: {
  value: string;
  onChangeText: (value: string) => void;
  editable: boolean;
  onSubmitEditing: () => void;
}) {
  const { colors } = useAppTheme();
  const styles = useThemeStyles(createStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.inputFrame}>
      <View
        pointerEvents="none"
        style={[
          styles.inputOutline,
          {
            borderWidth: focused ? 2 : 1,
            borderColor: focused ? colors.primary : 'rgba(158,158,158,0.2)',
          },
        ]}
      />
      <SourceTextInput
        size={16}
        spacing={0.5}
        accessibilityLabel="标签名称"
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        returnKeyType="done"
        autoCapitalize="none"
        onSubmitEditing={onSubmitEditing}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.input}
      />
    </View>
  );
}

export function FollowTagPicker({
  item,
  tags,
  initialId,
  onClose,
  onSave,
}: {
  item: FollowUser;
  tags: FollowUserTag[];
  initialId: string;
  onClose: () => void;
  onSave: (item: FollowUser, id: string) => Promise<void>;
}) {
  const styles = useThemeStyles(createStyles),
    { colors } = useAppTheme();
  const [selected, setSelected] = useState(initialId),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const choices = [{ id: '0', tag: '全部', userId: [] }, ...tags];
  const scroll = useTagPickerScroll(
    choices.findIndex(tag => tag.id === selected),
  );
  const live = useRef(true),
    saving = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const save = async () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await onSave(item, selected);
      if (live.current) onClose();
    } catch (reason) {
      if (live.current)
        setError(reason instanceof Error ? reason.message : '保存失败，请重试');
    } finally {
      saving.current = false;
      if (live.current) setBusy(false);
    }
  };
  return (
    <TagDialog
      visible
      title="设置标签"
      width={332}
      onRequestClose={() => {
        if (!busy) onClose();
      }}
      headerAction={
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="确定标签"
          disabled={busy}
          onPress={() => {
            void save();
          }}
          style={styles.iconButton}
        >
          <FollowSourceIcon name="check" color={colors.textSecondary} />
        </TouchableOpacity>
      }
      actions={[]}
    >
      <View style={styles.pickerDividerSpace}>
        <View style={styles.pickerDivider} />
      </View>
      <ScrollView {...scroll} style={styles.selection}>
        {choices.map(tag => (
          <View key={tag.id} style={styles.choiceBorder}>
            <TouchableOpacity
              accessibilityRole="radio"
              accessibilityLabel={tag.tag}
              accessibilityState={{
                checked: selected === tag.id,
                disabled: busy,
              }}
              style={styles.choice}
              disabled={busy}
              onPress={() => setSelected(tag.id)}
            >
              <SourceRadio selected={selected === tag.id} disabled={busy} />
              <Text style={[styles.choiceText, sourceFontPaintStyle(0.5)]}>
                <SourceFontRuns value={tag.tag} size={16} spacing={0.5} />
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
    </TagDialog>
  );
}
function TagDialog({
  visible,
  title,
  children,
  actions,
  onRequestClose,
  headerAction,
  width = 280,
}: {
  visible: boolean;
  title: string;
  children: React.ReactNode;
  actions: { label: string; onPress: () => void }[];
  onRequestClose: () => void;
  headerAction?: React.ReactNode;
  width?: number;
}) {
  const styles = useThemeStyles(createStyles);
  const insets = useSafeAreaInsets();
  return (
    <InTreeOverlay visible={visible} onRequestClose={onRequestClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.dialogOverlay}>
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={onRequestClose}
        />
        <View
          pointerEvents="box-none"
          style={[
            styles.dialogSafeArea,
            { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.dialogCard, { width }]}>
            <View
              style={
                headerAction ? styles.dialogHeadingRow : styles.dialogHeading
              }
            >
              <Text
                accessibilityRole="header"
                style={[styles.dialogTitle, sourceFontPaintStyle(0.25)]}
              >
                <SourceFontRuns value={title} size={18} spacing={0.25} />
              </Text>
              {headerAction}
            </View>
            {children}
            {!!actions.length && (
              <View style={styles.dialogActions}>
                {actions.map(action => (
                  <TouchableOpacity
                    key={action.label}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    style={styles.dialogButton}
                    onPress={action.onPress}
                  >
                    <Text style={styles.dialogButtonText}>{action.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </InTreeOverlay>
  );
}

const createStyles = (c: ThemeColors) =>
  StyleSheet.create({
    dialogOverlay: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 40,
      backgroundColor: 'rgba(0,0,0,0.54)',
    },
    dialogCard: {
      maxWidth: '100%',
      padding: 16,
      borderRadius: 12,
      backgroundColor: c.dialog,
    },
    dialogSafeArea: {
      flex: 1,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
    },
    dialogHeading: { alignItems: 'center' },
    dialogHeadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    dialogTitle: {
      fontSize: 18,
      lineHeight: 26,
      letterSpacing: 0.25,
      color: c.text,
    },
    dialogActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginBottom: 4,
    },
    dialogButton: {
      minWidth: 64,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dialogButtonText: { fontSize: 14, color: c.primary, fontWeight: '500' },
    sheetOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
      alignItems: 'center',
      backgroundColor: 'rgba(0,0,0,0.54)',
    },
    sheet: {
      width: '100%',
      maxWidth: 600,
      backgroundColor: c.surfaceLow,
      borderTopLeftRadius: 12,
      borderTopRightRadius: 12,
      overflow: 'hidden',
    },
    headingRow: {
      minHeight: 56,
      paddingLeft: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sheetTitle: {
      fontSize: 16,
      lineHeight: 24,
      letterSpacing: 0.5,
      color: c.text,
    },
    row: {
      height: 56,
      paddingLeft: 16,
      paddingRight: 24,
      flexDirection: 'row',
      alignItems: 'center',
    },
    rowText: {
      fontSize: 16,
      lineHeight: 24,
      letterSpacing: 0.5,
      color: c.text,
      marginLeft: 16,
    },
    iconButton: {
      width: 48,
      height: 48,
      justifyContent: 'center',
      alignItems: 'center',
    },
    divider: {
      height: 1,
      marginHorizontal: 16,
      backgroundColor: 'rgba(158,158,158,0.09803921568627451)',
    },
    inputFrame: { height: 48 },
    inputOutline: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      borderRadius: 4,
    },
    input: {
      // Source Material3 OutlineInputBorder adds its4pt inputGap to12pt
      // content padding. SkParagraph starts half a letter-space into the run.
      paddingVertical: 12,
      paddingLeft: 16.25,
      paddingRight: 15.75,
      height: 48,
      fontSize: 16,
      letterSpacing: 0.5,
      color: c.text,
    },
    error: { color: c.error, fontSize: 14, margin: 12 },
    pickerDividerSpace: { height: 16, justifyContent: 'center' },
    pickerDivider: { height: 1, backgroundColor: c.outlineVariant },
    selection: { height: 300 },
    choiceBorder: { borderBottomWidth: 1, borderBottomColor: '#e0e0e0' },
    choice: {
      minHeight: 56,
      paddingLeft: 16,
      paddingRight: 24,
      paddingVertical: 8,
      flexDirection: 'row',
      alignItems: 'center',
    },
    choiceText: {
      flex: 1,
      marginLeft: 16,
      fontSize: 16,
      lineHeight: 24,
      letterSpacing: 0.5,
      color: c.text,
    },
  });
