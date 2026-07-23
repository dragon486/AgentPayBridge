import type { PaymentIntent, PaymentReceipt, ProtocolAdapter, ProbeResult } from '../types.js';

/**
 * Protocol adapter for Google AP2 (Agent Payments Protocol).
 * Builds authorization mandates (Intent, Cart, and Payment mandates) for agentic commerce transactions.
 */
export class AP2Adapter implements ProtocolAdapter {
  readonly name = 'ap2' as const;

  supports(probe: ProbeResult): boolean {
    const body = probe.body as Record<string, unknown> | undefined;
    return probe.headers['x-ap2-supported'] === 'true' || Boolean(body && 'ap2Version' in body);
  }

  async pay(intent: PaymentIntent, _probe: ProbeResult): Promise<PaymentReceipt> {
    const intentMandate = {
      mandateType: 'intent' as const,
      naturalLanguageDescription: intent.memo ?? `Purchase from ${intent.url}`,
      maxAmount: intent.maxAmount,
      currency: intent.currency,
      issuedAt: new Date().toISOString(),
    };

    const cartMandate = {
      mandateType: 'cart' as const,
      merchantUrl: intent.url,
      amount: intent.maxAmount,
      currency: intent.currency,
      basedOn: intentMandate,
    };

    const paymentMandate = {
      mandateType: 'payment' as const,
      agentPresent: true,
      cart: cartMandate,
    };

    // TODO: submit `paymentMandate` to a real AP2-compatible processor and
    // await settlement instead of returning `pending`.
    return {
      protocol: 'ap2',
      status: 'pending',
      amountPaid: '0',
      currency: intent.currency,
      settlementRef: 'not-submitted-scaffold-only',
      raw: { intentMandate, cartMandate, paymentMandate },
    };
  }
}
