import React, { useMemo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { create } from 'qrcode/lib/core/qrcode';

/** 纯 JS 编码 + SVG 绘制，不使用远程二维码服务传输登录凭据。 */
export default function QRCode({
  value,
  size = 200,
}: {
  value: string;
  size?: number;
}) {
  const matrix = useMemo(
    () => create(value, { errorCorrectionLevel: 'M' }).modules,
    [value],
  );
  const path: string[] = [];
  for (let row = 0; row < matrix.size; row++)
    for (let col = 0; col < matrix.size; col++) {
      if (matrix.get(row, col)) path.push(`M${col + 4} ${row + 4}h1v1h-1z`);
    }
  return (
    <Svg
      accessibilityLabel="哔哩哔哩登录二维码"
      width={size}
      height={size}
      viewBox={`0 0 ${matrix.size + 8} ${matrix.size + 8}`}
      style={{ backgroundColor: '#fff' }}
    >
      <Path d={path.join('')} fill="#000" />
    </Svg>
  );
}
