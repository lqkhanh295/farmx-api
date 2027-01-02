import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  GROWER_CODE_REGEX,
  GROWER_QR_REGEX,
  LOT_CODE_REGEX,
  LOT_QR_REGEX,
  PLOT_CODE_REGEX,
  buildGrowerQrPayload,
  buildLotQrPayload,
  computeLotQrChecksum,
  formatGrowerCode,
  formatLotCode,
  formatPlotCode,
  isPiiFreeQrPayload,
  verifyLotQrPayload,
} from './identifier.constants.js';
import { IdentifierGeneratorService } from './identifier-generator.service.js';

describe('Cross-Team Identifiers & ISO/IEC 18004 QR Payloads', () => {
  it('formats grower_code, plot_code, and lot_code matching cross-team regex', () => {
    const growerCode = formatGrowerCode('dlk', 142);
    const plotCode = formatPlotCode('DLK', 'htx01', 421);
    const lotCode = formatLotCode('SEEDLING', new Date('2026-01-15T00:00:00Z'), 89);

    expect(growerCode).toBe('GRW-DLK-000142');
    expect(GROWER_CODE_REGEX.test(growerCode)).toBe(true);

    expect(plotCode).toBe('PLT-DLK-HTX01-00421');
    expect(PLOT_CODE_REGEX.test(plotCode)).toBe(true);

    expect(lotCode).toBe('LOT-SDL-2601-00089');
    expect(LOT_CODE_REGEX.test(lotCode)).toBe(true);
  });

  it('generates and verifies PII-free FXG1 and FXL1 QR payloads with CRC16 checksum', () => {
    const growerQr = buildGrowerQrPayload('9f1c2e3a-4b5d-4e6f-8a9b-0c1d2e3f4a5b');
    expect(growerQr).toBe('FXG1:9f1c2e3a4b5d4e6f8a9b0c1d2e3f4a5b');
    expect(GROWER_QR_REGEX.test(growerQr)).toBe(true);
    expect(isPiiFreeQrPayload(growerQr)).toBe(true);

    const lotCode = 'LOT-FRT-2601-00007';
    const checksum = computeLotQrChecksum(lotCode);
    const lotQr = buildLotQrPayload(lotCode);
    expect(LOT_QR_REGEX.test(lotQr)).toBe(true);
    expect(lotQr).toBe(`FXL1:${lotCode}:${checksum}`);
    expect(verifyLotQrPayload(lotQr)).toEqual({ valid: true, lotCode });
    expect(isPiiFreeQrPayload(lotQr)).toBe(true);

    // Tampered checksum or embedded PII must be rejected
    expect(verifyLotQrPayload(`FXL1:${lotCode}:0000`)).toEqual({ valid: false });
    expect(isPiiFreeQrPayload('FXG1:NguyenVanAn:0912345678')).toBe(false);
  });

  it('generates sequential codes inside a pg_advisory_xact_lock transaction', async () => {
    const tx = {
      $executeRaw: vi.fn().mockResolvedValue(1),
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([{ max_seq: 141 }])
        .mockResolvedValueOnce([{ max_seq: 420 }])
        .mockResolvedValueOnce([{ max_seq: 88 }]),
    };
    const prisma = {
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
        cb(tx),
      ),
    } as unknown as PrismaService;

    const service = new IdentifierGeneratorService(prisma);
    const tenantId = '11111111-1111-1111-1111-111111111111';

    const growerCode = await service.nextGrowerCode(tenantId, 'DLK');
    const plotCode = await service.nextPlotCode(tenantId, 'DLK', 'HTX01');
    const lot = await service.nextLotCodeAndQr(
      tenantId,
      'SEEDLING',
      new Date('2026-01-10T00:00:00Z'),
    );

    expect(growerCode).toBe('GRW-DLK-000142');
    expect(plotCode).toBe('PLT-DLK-HTX01-00421');
    expect(lot.lotCode).toBe('LOT-SDL-2601-00089');
    expect(verifyLotQrPayload(lot.qrCode)).toEqual({
      valid: true,
      lotCode: 'LOT-SDL-2601-00089',
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(3);
  });
});
