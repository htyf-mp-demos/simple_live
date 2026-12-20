declare module 'qrcode/lib/core/qrcode' {
  export function create(
    value: string,
    options: { errorCorrectionLevel: 'M' },
  ): {
    modules: { size: number; get(row: number, col: number): number };
  };
}
