import { Injectable, Logger } from '@nestjs/common';
import {
  type QuoteKind,
  SUPPORTED_CURRENCIES,
  isCurrencyCode,
  isQuoteStale,
  quoteKindsFor,
  withMarkup,
} from '@ordely/domain';
import { PrismaService } from './prisma.service.js';
import type { TenantPrisma } from './tenant-prisma.js';

export interface FetchedQuote {
  readonly currency: string;
  readonly quoteCurrency: string;
  readonly kind: QuoteKind;
  /** Preço de venda: o que a loja paga para comprar a moeda. */
  readonly rate: string;
  readonly quotedAt: Date;
}

export const QUOTE_PROVIDER = 'awesomeapi';

/** Todos os pares que a loja pode escolher (quoteKindsFor), numa só chamada. */
const PAIRS = ['USD-BRL', 'USD-BRLT', 'EUR-BRL', 'EUR-BRLT', 'ARS-BRL', 'CNY-BRL', 'PYG-BRL'];
const TIMEOUT_MS = 4_000;
/** Depois de uma falha da fonte, espera antes de tentar de novo; vale a última cotação. */
const RETRY_AFTER_MS = 5 * 60 * 1000;

const DECIMAL = /^\d+(\.\d+)?$/;

/** Lê a resposta da AwesomeAPI: `{ USDBRL: { code, codein, ask, timestamp }, ... }`. */
export function parseAwesomeQuotes(body: unknown): FetchedQuote[] {
  if (!body || typeof body !== 'object') return [];
  const quotes: FetchedQuote[] = [];
  for (const entry of Object.values(body as Record<string, unknown>)) {
    const { code, codein, ask, timestamp } = (entry ?? {}) as Record<string, unknown>;
    if (typeof code !== 'string' || typeof codein !== 'string') continue;
    if (typeof ask !== 'string' || !DECIMAL.test(ask) || !/[1-9]/.test(ask)) continue;
    const seconds = Number(timestamp);
    if (!Number.isFinite(seconds) || seconds <= 0) continue;
    const tourism = codein.endsWith('T');
    quotes.push({
      currency: code,
      quoteCurrency: tourism ? codein.slice(0, -1) : codein,
      kind: tourism ? 'tourism' : 'commercial',
      rate: withMarkup(ask),
      quotedAt: new Date(seconds * 1000),
    });
  }
  return quotes;
}

/** A fonte das cotações. O endereço é fixo: nada que a loja informe decide para onde vai. */
@Injectable()
export class QuoteFeed {
  async fetch(): Promise<FetchedQuote[]> {
    const response = await fetch(
      `https://economia.awesomeapi.com.br/json/last/${PAIRS.join(',')}`,
      { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { accept: 'application/json' } },
    );
    if (!response.ok) throw new Error(`Quote feed answered ${response.status}`);
    return parseAwesomeQuotes(await response.json());
  }
}

/** Leitor com escopo da loja: só precisa saber se ela usa alguma cotação. */
type RateSettings = Pick<TenantPrisma, 'organization' | 'currencyRate'>;

/**
 * Cotações do dia guardadas no banco, renovadas na leitura quando passam de meia hora
 * (PRODUCT §6.9). Sem agendador: a primeira leitura depois disso busca de novo. Se a fonte
 * falhar, vale a última guardada, com a hora dela.
 */
@Injectable()
export class MarketQuotes {
  private readonly logger = new Logger(MarketQuotes.name);
  private inFlight: Promise<void> | undefined;
  private failedAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly feed: QuoteFeed,
  ) {}

  /**
   * Renova as cotações se a loja usa alguma (toda moeda cotada que ela não digitou: a
   * comercial é o padrão) e as guardadas estão velhas. Nunca falha.
   */
  async ensureFresh(db: RateSettings, now = new Date()): Promise<void> {
    const { baseCurrency: base } = await db.organization.findFirstOrThrow({
      select: { baseCurrency: true },
    });
    if (!isCurrencyCode(base)) return;
    const typed = await db.currencyRate.findMany({
      where: { source: 'manual' },
      select: { currency: true },
    });
    const usesQuotes = SUPPORTED_CURRENCIES.some(
      (code) => quoteKindsFor(code, base).length > 0 && !typed.some((row) => row.currency === code),
    );
    if (!usesQuotes) return;
    const newest = await this.prisma.marketQuote.findFirst({
      orderBy: { fetchedAt: 'desc' },
      select: { fetchedAt: true },
    });
    if (!isQuoteStale(newest?.fetchedAt, now)) return;
    if (now.getTime() - this.failedAt < RETRY_AFTER_MS) return;
    this.inFlight ??= this.refresh(now).finally(() => (this.inFlight = undefined));
    await this.inFlight;
  }

  private async refresh(now: Date): Promise<void> {
    try {
      const quotes = await this.feed.fetch();
      if (quotes.length === 0) throw new Error('The quote feed returned no quotes');
      await this.prisma.$transaction(
        quotes.map((quote) =>
          this.prisma.marketQuote.upsert({
            where: {
              currency_quoteCurrency_kind: {
                currency: quote.currency,
                quoteCurrency: quote.quoteCurrency,
                kind: quote.kind,
              },
            },
            create: { ...quote, provider: QUOTE_PROVIDER, fetchedAt: now },
            update: {
              rate: quote.rate,
              quotedAt: quote.quotedAt,
              provider: QUOTE_PROVIDER,
              fetchedAt: now,
            },
          }),
        ),
      );
      this.failedAt = 0;
    } catch (error) {
      this.failedAt = now.getTime();
      this.logger.warn(`Could not refresh exchange quotes: ${String(error)}`);
    }
  }
}
