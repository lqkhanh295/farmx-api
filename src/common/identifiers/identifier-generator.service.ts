import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  buildGrowerQrPayload,
  buildLotQrPayload,
  formatGrowerCode,
  formatLotCode,
  formatPlotCode,
  normalizeCodeSegment,
} from './identifier.constants.js';
import type { LotInputType } from './identifier.constants.js';

type QueryClient = Pick<Prisma.TransactionClient, '$queryRaw' | '$executeRaw'>;

@Injectable()
export class IdentifierGeneratorService {
  constructor(private readonly prisma: PrismaService) {}

  private async runWithLock<T>(
    lockKey: string,
    work: (tx: QueryClient) => Promise<T>,
    externalTx?: QueryClient,
  ): Promise<T> {
    const execute = async (client: QueryClient): Promise<T> => {
      await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
      return work(client);
    };
    if (externalTx) {
      return execute(externalTx);
    }
    return this.prisma.$transaction((tx) => execute(tx));
  }

  async nextGrowerCode(
    tenantId: string,
    provinceCode: string,
    tx?: QueryClient,
  ): Promise<string> {
    const prov = normalizeCodeSegment(provinceCode, 2, 6, 'provinceCode');
    const prefix = `GRW-${prov}-`;
    const lockKey = `${tenantId}:${prefix}`;

    return this.runWithLock(
      lockKey,
      async (client) => {
        const rows = await client.$queryRaw<Array<{ max_seq: number | null }>>`
          SELECT MAX(CAST(split_part(grower_code, '-', 3) AS INT)) AS max_seq
          FROM growers
          WHERE tenant_id = ${tenantId}::uuid
            AND grower_code LIKE ${`${prefix}%`}
        `;
        const nextSeq = Number(rows[0]?.max_seq ?? 0) + 1;
        return formatGrowerCode(prov, nextSeq);
      },
      tx,
    );
  }

  async nextPlotCode(
    tenantId: string,
    provinceCode: string,
    coopCode: string,
    tx?: QueryClient,
  ): Promise<string> {
    const prov = normalizeCodeSegment(provinceCode, 2, 6, 'provinceCode');
    const coop = normalizeCodeSegment(coopCode, 3, 10, 'coopCode');
    const prefix = `PLT-${prov}-${coop}-`;
    const lockKey = `${tenantId}:${prefix}`;

    return this.runWithLock(
      lockKey,
      async (client) => {
        const rows = await client.$queryRaw<Array<{ max_seq: number | null }>>`
          SELECT MAX(CAST(split_part(plot_code, '-', 4) AS INT)) AS max_seq
          FROM plots
          WHERE tenant_id = ${tenantId}::uuid
            AND plot_code LIKE ${`${prefix}%`}
        `;
        const nextSeq = Number(rows[0]?.max_seq ?? 0) + 1;
        return formatPlotCode(prov, coop, nextSeq);
      },
      tx,
    );
  }

  async nextLotCodeAndQr(
    tenantId: string,
    inputType: LotInputType,
    issuedAt: Date = new Date(),
    tx?: QueryClient,
  ): Promise<{ lotCode: string; qrCode: string }> {
    const typeTag = inputType === 'SEEDLING' ? 'SDL' : 'FRT';
    const yy = String(issuedAt.getUTCFullYear()).slice(-2);
    const mm = String(issuedAt.getUTCMonth() + 1).padStart(2, '0');
    const prefix = `LOT-${typeTag}-${yy}${mm}-`;
    const lockKey = `${tenantId}:${prefix}`;

    return this.runWithLock(
      lockKey,
      async (client) => {
        const rows = await client.$queryRaw<Array<{ max_seq: number | null }>>`
          SELECT MAX(CAST(split_part(lot_code, '-', 4) AS INT)) AS max_seq
          FROM input_lots
          WHERE tenant_id = ${tenantId}::uuid
            AND lot_code LIKE ${`${prefix}%`}
        `;
        const nextSeq = Number(rows[0]?.max_seq ?? 0) + 1;
        const lotCode = formatLotCode(inputType, issuedAt, nextSeq);
        return { lotCode, qrCode: buildLotQrPayload(lotCode) };
      },
      tx,
    );
  }

  generateGrowerQr(): string {
    return buildGrowerQrPayload();
  }
}
