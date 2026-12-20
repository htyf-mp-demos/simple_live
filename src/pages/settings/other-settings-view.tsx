import React, { useState } from 'react';
import Svg, { Rect } from 'react-native-svg';
import {
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../../app/theme';
import { Text } from '../../components/text';
import SourceFontRuns, {
  sourceFontPaintStyle,
} from '../../components/source-font-runs';
import PageHeader from '../../components/PageHeader';
import SettingsSourceIcon from '../../components/settings-source-icon';
import SourceSwitch from '../../components/source-switch';
import SourceRadio from '../../components/source-radio';
import SourceBottomSheet from '../../components/source-bottom-sheet';
import {
  videoOutputDrivers,
  audioOutputDrivers,
  hardwareDecoder,
} from './other-settings-options';
import type { LogFile } from '../../services/AppLog';
import { Utils } from '../../utils';

type Driver = 'video' | 'audio' | 'hardware';
export interface OtherSettingsViewProps {
  customPlayerOutput: boolean;
  videoOutputDriver: string;
  audioOutputDriver: string;
  videoHardwareDecoder: string;
  logEnable: boolean;
  logFiles: LogFile[];
  logError: string;
  fileBusy: boolean;
  onCustomPlayerOutput(value: boolean): void;
  onVideoOutputDriver(value: string): void;
  onAudioOutputDriver(value: string): void;
  onVideoHardwareDecoder(value: string): void;
  onLogEnable(value: boolean): void;
  onExportConfig(): void;
  onImportConfig(): void;
  onResetConfig(): void;
  onLogClear(): void;
  onLogExport(file: LogFile, action: 'share' | 'save'): void;
  dialog?: React.ReactNode;
}
const gray = '#9e9e9e';
// iOS18.5 source-font paragraph origin. These corrections affect paint only;
// explicit M3 line boxes/spacing still determine layout and wrapping.
// See other-settings-presentation-plan.md for the native font/WidgetSpan scope.

function Label({
  value,
  size = 16,
  line = 24,
  spacing = 0.5,
  color,
  weight = '400',
  style,
}: {
  value: string;
  size?: 12 | 14 | 16;
  line?: number;
  spacing?: number;
  color: string;
  weight?: '400' | '500';
  style?: object;
}) {
  return (
    <Text
      style={[
        {
          fontSize: size,
          lineHeight: line,
          letterSpacing: spacing,
          fontWeight: weight,
          color,
        },
        Platform.OS === 'ios'
          ? {
              transform: [
                { translateX: spacing / 2 + 1 / 6 },
                { translateY: -1 / 6 },
              ],
            }
          : sourceFontPaintStyle(spacing),
        style,
      ]}
    >
      <SourceFontRuns value={value} size={size} spacing={spacing} />
    </Text>
  );
}
function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  const { dark } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: dark
            ? 'rgba(158,158,158,0.1960784314)'
            : 'rgba(255,255,255,0.7019607843)',
        },
        style,
      ]}
    >
      {children}
      <View pointerEvents="none" style={styles.border} />
    </View>
  );
}
function Action({
  title,
  icon,
  onPress,
  disabled = false,
}: {
  title: string;
  icon: React.ComponentProps<typeof SettingsSourceIcon>['name'];
  onPress(): void;
  disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      activeOpacity={0.8}
      onPress={onPress}
      style={styles.action}
    >
      <SettingsSourceIcon name={icon} size={18} color={colors.primary} />
      <Label
        value={title}
        size={14}
        line={20}
        spacing={0.1}
        weight="500"
        color={colors.primary}
      />
    </TouchableOpacity>
  );
}
function Toggle({
  title,
  subtitle,
  value,
  onChange,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onChange(value: boolean): void;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={styles.toggle}
      accessible
      accessibilityRole="switch"
      accessibilityLabel={subtitle ? `${title} ${subtitle}` : title}
      accessibilityState={{ checked: value }}
      onAccessibilityTap={() => onChange(!value)}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        accessible={false}
        onPress={() => onChange(!value)}
        style={styles.toggleText}
      >
        <Label value={title} color={colors.text} />
        {subtitle && (
          <Label
            value={subtitle}
            size={12}
            line={16}
            spacing={0.4}
            color={gray}
          />
        )}
      </TouchableOpacity>
      <SourceSwitch
        value={value}
        onChange={onChange}
        label={title}
        accessible={false}
      />
    </View>
  );
}
export function OtherSettingsView(props: OtherSettingsViewProps) {
  const { colors } = useAppTheme();
  const logInsets = useSafeAreaInsets();
  const [picker, setPicker] = useState<Driver>();
  const maps: Record<Driver, Record<string, string>> = {
    video: videoOutputDrivers,
    audio: audioOutputDrivers,
    hardware: hardwareDecoder,
  };
  const values = {
    video: props.videoOutputDriver,
    audio: props.audioOutputDriver,
    hardware: props.videoHardwareDecoder,
  };
  const callbacks = {
    video: props.onVideoOutputDriver,
    audio: props.onAudioOutputDriver,
    hardware: props.onVideoHardwareDecoder,
  };
  const menu = (kind: Driver, title: string) => (
    <TouchableOpacity
      key={kind}
      style={styles.menu}
      accessibilityRole="button"
      accessibilityLabel={`${title} ${maps[kind][values[kind]] || values[kind]}`}
      activeOpacity={0.8}
      onPress={() => setPicker(kind)}
    >
      <Label value={title} color={colors.text} style={{ flex: 1 }} />
      <View style={styles.value}>
        <Label
          value={maps[kind][values[kind]] || values[kind]}
          size={14}
          line={20}
          spacing={0.25}
          color={gray}
          style={
            Platform.OS === 'ios'
              ? {
                  transform: [
                    { translateX: 0.25 / 2 + 1 / 3 },
                    { translateY: 0 },
                  ],
                }
              : undefined
          }
        />
        <SettingsSourceIcon name="chevronRight" color={gray} />
      </View>
    </TouchableOpacity>
  );
  return (
    <View
      testID="other-settings-view"
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <PageHeader title="其他设置" />
      <ScrollView
        testID="other-settings-scroll"
        contentContainerStyle={{ padding: 12, paddingBottom: 12 }}
      >
        <Card>
          <View style={styles.actions}>
            <Action
              title="导出配置"
              icon="export"
              onPress={props.onExportConfig}
              disabled={props.fileBusy}
            />
            <Action
              title="导入配置"
              icon="import"
              onPress={props.onImportConfig}
              disabled={props.fileBusy}
            />
            <Action
              title="重置配置"
              icon="restart"
              onPress={props.onResetConfig}
              disabled={props.fileBusy}
            />
          </View>
        </Card>
        <View style={styles.heading}>
          <Label
            value="播放器高级设置"
            size={14}
            line={20}
            spacing={0.1}
            weight="500"
            color={colors.text}
          />
        </View>
        <View style={styles.warning}>
          <Label
            value="请勿随意修改以下设置，除非你知道自己在做什么。"
            size={12}
            line={18}
            spacing={0.25}
            color={gray}
            style={
              Platform.OS === 'ios'
                ? {
                    transform: [
                      { translateX: 0.25 / 2 + 1 / 6 },
                      { translateY: -5 / 12 },
                    ],
                  }
                : undefined
            }
          />
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'baseline',
            }}
          >
            <Label
              value="在修改以下设置前，你应该先查阅"
              size={12}
              line={17}
              spacing={0.25}
              color={gray}
              style={{ maxWidth: '100%' }}
            />
            <TouchableOpacity
              accessibilityRole="link"
              accessibilityLabel="MPV的文档"
              activeOpacity={0.8}
              onPress={() =>
                void Linking.openURL(
                  'https://mpv.io/manual/stable/#video-output-drivers',
                )
              }
              style={
                Platform.OS === 'ios'
                  ? {
                      width: 64.45326,
                      height: 17,
                      transform: [{ translateY: -1.3654708862304688 }],
                    }
                  : undefined
              }
            >
              <Label
                value="MPV的文档"
                size={12}
                line={17}
                spacing={0.25}
                color="#2196f3"
                style={{
                  textDecorationLine:
                    Platform.OS === 'ios' ? 'none' : 'underline',
                  textDecorationColor: colors.text,
                }}
              />
              {/* Skia decorates the12pt SF and PingFang runs separately;
                  TextKit merges them. Preserve source run geometry and color. */}
              {Platform.OS === 'ios' && (
                <Svg
                  pointerEvents="none"
                  accessible={false}
                  width={65}
                  height={17}
                  style={{ position: 'absolute', top: 0, left: 0 }}
                >
                  <Rect
                    x={1 / 12}
                    y={169 / 12}
                    width={27}
                    height={0.75}
                    fill={colors.text}
                  />
                  <Rect
                    x={27 + 1 / 12}
                    y={173 / 12}
                    width={37.5}
                    height={7 / 6}
                    fill={colors.text}
                  />
                </Svg>
              )}
            </TouchableOpacity>
          </View>
        </View>
        <Card>
          <Toggle
            title="自定义输出驱动与硬件加速"
            value={props.customPlayerOutput}
            onChange={props.onCustomPlayerOutput}
          />
          <View style={styles.divider} />
          {menu('video', '视频输出驱动(--vo)')}
          <View style={styles.divider} />
          {menu('audio', '音频输出驱动(--ao)')}
          <View style={styles.divider} />
          {menu('hardware', '硬件解码器(--hwdec)')}
        </Card>
        <View style={styles.heading}>
          <Label
            value="日志记录"
            size={14}
            line={20}
            spacing={0.1}
            weight="500"
            color={colors.text}
          />
        </View>
        <Card>
          <Toggle
            title="开启日志记录"
            subtitle="开启后将记录调试日志，可以将日志文件提供给开发者用于排查问题"
            value={props.logEnable}
            onChange={props.onLogEnable}
          />
        </Card>
        <View style={styles.logHeading}>
          <Label
            value="日志列表"
            size={14}
            line={20}
            spacing={0.1}
            weight="500"
            color={colors.text}
          />
          <View>
            <Action
              title="清空日志"
              icon="clearAll"
              onPress={props.onLogClear}
              disabled={props.fileBusy}
            />
          </View>
        </View>
        {props.logError ? (
          <Text
            accessibilityRole="alert"
            style={{ color: gray, marginHorizontal: 12 }}
          >
            {props.logError}
          </Text>
        ) : null}
        <Card style={{ height: 300 }}>
          <ScrollView
            testID="other-settings-log-scroll"
            nestedScrollEnabled
            contentContainerStyle={{ paddingBottom: logInsets.bottom }}
          >
            {props.logFiles.map((item, index) => (
              <React.Fragment key={item.name}>
                {index > 0 && <View style={styles.divider} />}
                <View style={styles.logRow}>
                  <View style={styles.fileText}>
                    <Label value={item.name} color={colors.onSurface} />
                    <Label
                      value={Utils.parseFileSize(item.size)}
                      size={14}
                      line={20}
                      spacing={0.25}
                      color={colors.textSecondary}
                    />
                  </View>
                  {(['share', 'save'] as const).map(action => (
                    <TouchableOpacity
                      key={action}
                      activeOpacity={0.8}
                      disabled={props.fileBusy}
                      accessibilityRole="button"
                      accessibilityLabel={`${action === 'share' ? '分享' : '保存'}日志 ${item.name}`}
                      onPress={() => props.onLogExport(item, action)}
                      style={styles.fileButton}
                    >
                      <SettingsSourceIcon
                        name={action}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </React.Fragment>
            ))}
          </ScrollView>
        </Card>
      </ScrollView>
      <OtherSettingsDriverSheet
        visible={picker !== undefined}
        options={picker ? maps[picker] : {}}
        value={picker ? values[picker] : ''}
        onClose={() => setPicker(undefined)}
        onSelect={value => {
          if (!picker) return;
          const kind = picker;
          setPicker(undefined);
          callbacks[kind](value);
        }}
      />
      {props.dialog}
    </View>
  );
}
/** Original SettingsMenu bottom sheet: safe-area-constrained9/16 route,
 * 48pt handle and56pt RadioListTiles, with no added title/cancel footer.
 * Presentation capture does not establish gesture/animation parity. */
export function OtherSettingsDriverSheet({
  visible,
  options,
  value,
  onClose,
  onSelect,
}: {
  visible: boolean;
  options: Record<string, string>;
  value: string;
  onClose(): void;
  onSelect(value: string): void;
}) {
  const { colors } = useAppTheme(),
    insets = useSafeAreaInsets(),
    viewport = useWindowDimensions();
  return (
    <SourceBottomSheet
      visible={visible}
      onClose={onClose}
      color={colors.surfaceLow}
      handleColor={colors.textSecondary}
      maxHeight={((viewport.height - insets.top) * 9) / 16}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom }}>
        {Object.entries(options).map(([key, label]) => (
          <TouchableOpacity
            accessibilityRole="radio"
            accessibilityState={{ checked: value === key }}
            accessibilityLabel={label}
            key={key}
            activeOpacity={0.8}
            style={styles.radioRow}
            onPress={() => onSelect(key)}
          >
            <SourceRadio selected={value === key} />
            <Label
              value={label}
              size={14}
              line={20}
              spacing={0.25}
              color={colors.text}
              style={{ flex: 1 }}
            />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SourceBottomSheet>
  );
}
const styles = StyleSheet.create({
  card: { borderRadius: 8, overflow: 'hidden' },
  border: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 1,
    borderColor: 'rgba(158,158,158,0.0980392157)',
    borderRadius: 8,
  },
  actions: { padding: 4, flexDirection: 'row' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    paddingLeft: 12,
    paddingRight: 16,
    gap: 8,
    flex: 1,
  },
  heading: { padding: 12, paddingTop: 24 },
  warning: { paddingHorizontal: 12, paddingBottom: 12 },
  toggle: {
    minHeight: 56,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  toggleText: { flex: 1 },
  divider: {
    height: 1,
    marginHorizontal: 16,
    backgroundColor: 'rgba(158,158,158,0.0980392157)',
  },
  menu: {
    minHeight: 48,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  value: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  logHeading: {
    height: 48,
    paddingLeft: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logRow: {
    minHeight: 64,
    paddingLeft: 12,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  fileText: {
    flex: 1,
    paddingVertical: 10,
    transform: [{ translateY: 1.6666667 }],
    marginRight: 12,
  },
  fileButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioRow: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
});
