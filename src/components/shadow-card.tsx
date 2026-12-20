import { useAppTheme, useThemeStyles } from '../app/theme';
import type { ThemeColors } from '../app/themeColors';
import React, { useId, useState } from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import Svg, { Defs, Filter, FeGaussianBlur, Rect } from 'react-native-svg';
import SourceInkWell from './source-ink-well';

interface ShadowCardProps {
  children: React.ReactNode;
  radius?: number;
  onTap?: () => void;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

// Flutter BoxShadow.blurSigma uses blurRadius*0.57735+0.5. A native layer's
// unspecified blur-radius convention cannot establish the same Gaussian.
const SOURCE_SHADOW_SIGMA = 4 * 0.57735 + 0.5;
const SHADOW_PADDING = Math.ceil(SOURCE_SHADOW_SIGMA * 4);

/** Source BoxShadow, in logical points. Expanded SVG/filter bounds preserve
 * the outside blur without clipping it to the card or changing layout size.
 * Native filter/raster comparison remains part of H03 acceptance.
 */
function SourceCardShadow({
  width,
  height,
  radius,
}: {
  width: number;
  height: number;
  radius: number;
}) {
  const filterId = `source-card-shadow-${useId().replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const canvasWidth = width + SHADOW_PADDING * 2;
  const canvasHeight = height + SHADOW_PADDING * 2;
  return (
    <Svg
      pointerEvents="none"
      accessible={false}
      width={canvasWidth}
      height={canvasHeight}
      viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
      style={{
        position: 'absolute',
        left: -SHADOW_PADDING,
        top: -SHADOW_PADDING,
      }}
    >
      <Defs>
        <Filter
          id={filterId}
          filterUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={canvasWidth}
          height={canvasHeight}
        >
          <FeGaussianBlur stdDeviation={SOURCE_SHADOW_SIGMA} />
        </Filter>
      </Defs>
      <Rect
        x={SHADOW_PADDING}
        y={SHADOW_PADDING}
        width={width}
        height={height}
        rx={radius}
        ry={radius}
        fill="#9e9e9e"
        fillOpacity={50 / 255}
        filter={`url(#${filterId})`}
      />
    </Svg>
  );
}

/** Original settled ShadowCard surface and light-only outside Gaussian.
 * `style` customizes the outer layout; radius is in logical points. One native
 * layout event supplies filter extents, including after width changes. The
 * material's base cardColor survives AppStyle.copyWith(colorScheme), matching
 * colors.background rather than the current seed's colors.surface.
 */
const ShadowCard: React.FC<ShadowCardProps> = ({
  children,
  radius = 8,
  onTap,
  style,
  accessibilityLabel,
}) => {
  const styles = useThemeStyles(createStyles);
  const { dark } = useAppTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const materialStyle = [styles.material, { borderRadius: radius }];

  return (
    <View
      testID="source-shadow-card"
      style={[styles.bounds, { borderRadius: radius }, style]}
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        const next =
          Number.isFinite(width) &&
          width > 0 &&
          Number.isFinite(height) &&
          height > 0
            ? { width, height }
            : { width: 0, height: 0 };
        setSize(previous =>
          previous.width === next.width && previous.height === next.height
            ? previous
            : next,
        );
      }}
    >
      {!dark && size.width > 0 && size.height > 0 && (
        <SourceCardShadow {...size} radius={radius} />
      )}
      {onTap ? (
        <SourceInkWell
          width={size.width}
          height={size.height}
          radius={radius}
          dark={dark}
          onActivate={onTap}
          style={materialStyle}
          accessibilityLabel={accessibilityLabel}
        >
          {children}
        </SourceInkWell>
      ) : (
        <View style={materialStyle}>{children}</View>
      )}
    </View>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    bounds: { overflow: 'visible' },
    material: { backgroundColor: colors.background },
  });

export default ShadowCard;
