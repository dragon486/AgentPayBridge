import type { PaymentIntent, PaymentReceipt, ProtocolAdapter, ProbeResult } from '../types.js';
import type { PaymentSigner } from '../signing.js';

/**
 * Protocol adapter for Coinbase x402 (HTTP 402 Payment Required spec).
 * Implements challenge handling, authorization payload construction, and settlement headers.
 */
interface PaymentRequirement {
  scheme: string;
  network: string;
  maxAmountRequired: string;
  resource: string;
  description?: string;
  mimeType?: string;
  payTo: string;
  asset: string;
  maxTimeoutSeconds?: number;
  extra?: Record<string, unknown>;
}

interface PaymentRequiredBody {
  x402Version: number;
  accepts: PaymentRequirement[];
  error?: string;
}

export class X402Adapter implements ProtocolAdapter {
  readonly name = 'x402' as const;

  constructor(
    private signer: PaymentSigner,
    private preferredNetworks: string[] = ['base', 'base-sepolia']
  ) { }

  supports(probe: ProbeResult): boolean {
    if (probe.httpStatus !== 402) return false;
    const body = probe.body as Partial<PaymentRequiredBody> | undefined;
    return Array.isArray(body?.accepts);
  }

  async pay(intent: PaymentIntent, probe: ProbeResult): Promise<PaymentReceipt> {
    const body = probe.body as PaymentRequiredBody;
    const requirement = this.pickRequirement(body.accepts, intent);

    if (!requirement) {
      throw new Error(
        `x402: no PaymentRequirement on a supported network fits budget ` +
        `(${intent.maxAmount} ${intent.currency}) for ${intent.url}`
      );
    }

    const payload = await this.buildPaymentPayload(requirement);
    const xPaymentHeader = Buffer.from(JSON.stringify(payload)).toString('base64');

    const response = await fetch(intent.url, {
      method: 'GET',
      headers: { 'X-PAYMENT': xPaymentHeader },
    });

    if (response.status !== 200) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`x402: settlement rejected (HTTP ${response.status}): ${errBody}`);
    }

    const settlementHeader = response.headers.get('x-payment-response');
    const settlement = settlementHeader
      ? JSON.parse(Buffer.from(settlementHeader, 'base64').toString('utf-8'))
      : null;

    return {
      protocol: 'x402',
      status: 'settled',
      amountPaid: requirement.maxAmountRequired,
      currency: requirement.asset,
      settlementRef: settlement?.transaction ?? settlement?.txHash ?? 'unknown',
      raw: settlement,
    };
  }

  /** Picks the cheapest requirement on a network we support, within budget. */
  private pickRequirement(
    accepts: PaymentRequirement[],
    intent: PaymentIntent
  ): PaymentRequirement | undefined {
    return accepts
      .filter((r) => this.preferredNetworks.includes(r.network))
      .filter((r) => BigInt(r.maxAmountRequired) <= BigInt(intent.maxAmount))
      .sort((a, b) => (BigInt(a.maxAmountRequired) < BigInt(b.maxAmountRequired) ? -1 : 1))[0];
  }

  private async buildPaymentPayload(req: PaymentRequirement) {
    const authorization = {
      from: this.signer.address,
      to: req.payTo,
      value: req.maxAmountRequired,
      validAfter: Math.floor(Date.now() / 1000) - 60,
      validBefore: Math.floor(Date.now() / 1000) + (req.maxTimeoutSeconds ?? 300),
      nonce: crypto.randomUUID(),
    };
    const signature = await this.signer.sign(authorization);

    return {
      x402Version: 1,
      scheme: req.scheme,
      network: req.network,
      payload: { signature, authorization },
    };
  }
}
