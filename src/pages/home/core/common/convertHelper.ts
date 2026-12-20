/** 对应原版空值回退，不转换平台返回值；原始默认值类型按 number/string/boolean 扩展。 */
export function asT(value: any, defaultValue: number): number;
export function asT(value: any, defaultValue: string): string;
export function asT(value: any, defaultValue: boolean): boolean;
export function asT<T>(value: any, defaultValue: T): T;
export function asT<T>(value: any, defaultValue: T): T {
  return value !== undefined && value !== null ? value : defaultValue;
}
