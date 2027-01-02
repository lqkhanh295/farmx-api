import { randomUUID } from 'node:crypto';

export type LotInputType = 'SEEDLING' | 'FERTILISER';

export const GROWER_CODE_REGEX = /^GRW-[A-Z0-9]{2,6}-\d{6}$/;
export const PLOT_CODE_REGEX = /^PLT-[A-Z0-9]{2,6}-[A-Z0-9]{3,10}-\d{5}$/;
export const LOT_CODE_REGEX = /^LOT-(SDL|FRT)-\d{4}-\d{5}$/;
export const GROWER_QR_REGEX = /^FXG1:[a-f0-9]{32}$/;
export const LOT_QR_REGEX = /^FXL1:(LOT-(?:SDL|FRT)-\d{4}-\d{5}):([0-9A-F]{4})$/;

const CODE_SEGMENT_REGEX = /^[A-Z0-9]+$/;

export function normalizeCodeSegment(
  raw: string,
  minLen: number,
  maxLen: number,
  label: string,
): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (
    !CODE_SEGMENT_REGEX.test(cleaned) ||
    cleaned.length < minLen ||
    cleaned.length > maxLen
  ) {
    throw new Error(
      `Invalid ${label} segment "${raw}": expected ${minLen}-${maxLen} alphanumeric chars`,
    );
  }
  return cleaned;
}

/**
 * Deterministic CRC-16/CCITT-FALSE checksum (4 uppercase hex chars).
 * Shared across 1B/1C/1D/1E and Mobile/Web clients for offline QR verification.
 */
export function computeLotQrChecksum(lotCode: string): string {
  let crc = 0xffff;
  for (let i = 0; i < lotCode.length; i += 1) {
    crc ^= lotCode.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function formatGrowerCode(provinceCode: string, sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 999999) {
    throw new Error(`Invalid grower sequence: ${sequence}`);
  }
  const prov = normalizeCodeSegment(provinceCode, 2, 6, 'provinceCode');
  return `GRW-${prov}-${String(sequence).padStart(6, '0')}`;
}

export function formatPlotCode(
  provinceCode: string,
  coopCode: string,
  sequence: number,
): string {
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 99999) {
    throw new Error(`Invalid plot sequence: ${sequence}`);
  }
  const prov = normalizeCodeSegment(provinceCode, 2, 6, 'provinceCode');
  const coop = normalizeCodeSegment(coopCode, 3, 10, 'coopCode');
  return `PLT-${prov}-${coop}-${String(sequence).padStart(5, '0')}`;
}

export function formatLotCode(
  inputType: LotInputType,
  issuedAt: Date,
  sequence: number,
): string {
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 99999) {
    throw new Error(`Invalid lot sequence: ${sequence}`);
  }
  const typeTag = inputType === 'SEEDLING' ? 'SDL' : 'FRT';
  const yy = String(issuedAt.getUTCFullYear()).slice(-2);
  const mm = String(issuedAt.getUTCMonth() + 1).padStart(2, '0');
  return `LOT-${typeTag}-${yy}${mm}-${String(sequence).padStart(5, '0')}`;
}

/** ISO/IEC 18004 Grower QR payload: FXG1:{UUID_NO_DASH} (strictly zero PII). */
export function buildGrowerQrPayload(uuid?: string): string {
  const compact = (uuid ?? randomUUID()).replace(/-/g, '').toLowerCase();
  const payload = `FXG1:${compact}`;
  if (!GROWER_QR_REGEX.test(payload)) {
    throw new Error(`Invalid grower QR payload generated: ${payload}`);
  }
  return payload;
}

/** ISO/IEC 18004 Input Lot QR payload: FXL1:{LOT_CODE}:{CHK4} (strictly zero PII). */
export function buildLotQrPayload(lotCode: string): string {
  if (!LOT_CODE_REGEX.test(lotCode)) {
    throw new Error(`Invalid lot_code format: ${lotCode}`);
  }
  return `FXL1:${lotCode}:${computeLotQrChecksum(lotCode)}`;
}

export function verifyLotQrPayload(payload: string): {
  valid: boolean;
  lotCode?: string;
} {
  const match = LOT_QR_REGEX.exec(payload);
  if (!match) {
    return { valid: false };
  }
  const [, lotCode, checksum] = match;
  if (computeLotQrChecksum(lotCode) !== checksum) {
    return { valid: false };
  }
  return { valid: true, lotCode };
}

/** Guarantees QR payload adheres strictly to PII-free FXG1 or FXL1 whitelist. */
export function isPiiFreeQrPayload(payload: string): boolean {
  return GROWER_QR_REGEX.test(payload) || verifyLotQrPayload(payload).valid;
}
