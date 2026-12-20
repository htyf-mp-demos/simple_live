import React from 'react';
import Svg, { G, Path } from 'react-native-svg';
import paths from '../assets/icons/follow-source-icons.json';

/** Exact outlines from the original Flutter Material/Remix fonts; no new native font. */
export default function FollowSourceIcon({
  name,
  color,
  size = 24,
}: {
  name: keyof typeof paths;
  color: string;
  size?: number;
}) {
  const glyph = paths[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${glyph.em} ${glyph.em}`}
      accessible={false}
    >
      <G transform={`translate(0 ${glyph.baseline}) scale(1 -1)`}>
        <Path d={glyph.path} fill={color} />
      </G>
    </Svg>
  );
}
