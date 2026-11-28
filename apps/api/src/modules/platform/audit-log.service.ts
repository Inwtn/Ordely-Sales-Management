import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

export interface AuditEntry {
  readonly organizationId: string;
  readonly actorUserId: string | null;
  readonly action: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly data?: Prisma.InputJsonValue;
  /** Pedido a que o fato pertence, para montar o histórico dele. */
  readonly orderId?: string;
}

/** Recebe o cliente da transação em curso, para o registro valer junto com a operação. */
export interface AuditWriter {
  auditEvent: { create(args: { data: AuditEntry }): PromiseLike<unknown> };
}

@Injectable()
export class AuditLog {
  async record(writer: AuditWriter, entry: AuditEntry): Promise<void> {
    await writer.auditEvent.create({ data: entry });
  }
}
