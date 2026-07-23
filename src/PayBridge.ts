import { probe } from './discovery.js';
import { NoSupportedProtocolError } from './types.js';
import type { PaymentIntent, PaymentReceipt, ProtocolAdapter } from './types.js';

/**
 * Main entrance point for executing cross-protocol AI payments.
 * Probes target URLs, detects protocol support, and delegates payment execution to registered adapters.
 */
export class PayBridge {
  private adapters: ProtocolAdapter[];

  constructor(adapters: ProtocolAdapter[]) {
    if (adapters.length === 0) {
      throw new Error('PayBridge requires at least one registered adapter (e.g., X402Adapter, AP2Adapter).');
    }
    this.adapters = adapters;
  }

  /**
   * Executes payment for the given intent. Probes the merchant endpoint, selects a matching adapter, and returns a normalized receipt.
   */
  async pay(intent: PaymentIntent): Promise<PaymentReceipt> {
    const probeResult = await probe(intent.url);
    const adapter = this.adapters.find((a) => a.supports(probeResult));

    if (!adapter) {
      throw new NoSupportedProtocolError(intent.url);
    }

    return adapter.pay(intent, probeResult);
  }

  /**
   * Probes a merchant URL and returns the name of the supported payment protocol, without executing payment.
   */
  async detect(url: string): Promise<string | undefined> {
    const probeResult = await probe(url);
    return this.adapters.find((a) => a.supports(probeResult))?.name;
  }
}
