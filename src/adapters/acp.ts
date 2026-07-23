import type { PaymentIntent, PaymentReceipt, ProtocolAdapter, ProbeResult } from '../types.js';

/**
 * Protocol adapter for OpenAI & Stripe ACP (Agentic Commerce Protocol).
 * Models Shared Payment Token (SPT) requests for agent-initiated checkouts.
 */
export class ACPAdapter implements ProtocolAdapter {
  readonly name = 'acp' as const;

  supports(probe: ProbeResult): boolean {
    const body = probe.body as Record<string, unknown> | undefined;
    return (
      probe.headers['x-acp-supported'] === 'true' ||
      Boolean(body && 'checkout_session_id' in (body ?? {}))
    );
  }

  async pay(intent: PaymentIntent, _probe: ProbeResult): Promise<PaymentReceipt> {
    const sptRequest = {
      amount: intent.maxAmount,
      currency: intent.currency,
      merchantUrl: intent.url,
      scope: 'single-use' as const,
    };

    // TODO: call a real processor's SPT-minting endpoint, then pass the
    // resulting token to the merchant's ACP checkout endpoint.
    return {
      protocol: 'acp',
      status: 'pending',
      amountPaid: '0',
      currency: intent.currency,
      settlementRef: 'not-submitted-scaffold-only',
      raw: { sptRequest },
    };
  }
}
