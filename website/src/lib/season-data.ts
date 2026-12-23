import { existsSync, readFileSync } from 'node:fs';
export type RecordValue = Record<string, unknown>;
export function obj(value: unknown): RecordValue {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as RecordValue : {};
}
export function rows(value: unknown): RecordValue[] { return Array.isArray(value) ? value.map(obj) : []; }
export function str(value: unknown): string | null { return typeof value === 'string' && value.trim() ? value : null; }
export function number(value: unknown): number | null { return typeof value === 'number' && Number.isFinite(value) ? value : null; }
export function read(path: string): RecordValue {
  if (!existsSync(path)) return {};
  // Malformed published data should fail the build, not silently become a forecast.
  return obj(JSON.parse(readFileSync(path, 'utf8')));
}
export function dateOnly(value: unknown): string | null {
  const valueString = str(value)?.slice(0, 10);
  if (!valueString || !/^\d{4}-\d{2}-\d{2}$/.test(valueString)) return null;
  const stamp = Date.parse(`${valueString}T00:00:00Z`);
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === valueString ? valueString : null;
}
