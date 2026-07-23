export type ProtocolName = 'x402' | 'ap2' | 'acp';

/**
 * High-level payment request provided by the AI agent.
 */
export interface PaymentIntent {
  /** Target merchant or resource endpoint */
  url: string;
  /** Maximum authorized spending amount formatted as a base-units string to prevent floating-point inaccuracy */
  maxAmount: string;
  /** Currency ISO code or token symbol (e.g., 'USDC', 'USD') */
  currency: string;
  /** Optional human-readable memo for logging and audit trails */
  memo?: string;
  /** Custom metadata for adapter-specific options */
  metadata?: Record<string, unknown>;
}

/**
 * Standardized payment receipt returned across all protocol adapters.
 */
export interface PaymentReceipt {
  protocol: ProtocolName;
  status: 'settled' | 'pending' | 'failed';
  amountPaid: string;
  currency: string;
  /** Settlement reference identifier (on-chain transaction hash, mandate ID, or SPT token) */
  settlementRef: string;
  /** Raw protocol payload for auditing and debugging */
  raw: unknown;
}

/**
 * HTTP discovery snapshot captured during merchant capability detection.
 */
export interface ProbeResult {
  url: string;
  httpStatus: number;
  headers: Record<string, string>;
  body: unknown;
}

/**
 * Abstract interface that every protocol adapter must implement.
 */
export interface ProtocolAdapter {
  readonly name: ProtocolName;
  /** Evaluates whether the adapter can process the merchant based on the probe result */
  supports(probe: ProbeResult): boolean;
  /** Executes protocol-specific payment and returns a unified receipt */
  pay(intent: PaymentIntent, probe: ProbeResult): Promise<PaymentReceipt>;
}

/** Base error class for PayBridge operations */
export class PayBridgeError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'PayBridgeError';
  }
}

/** Thrown when no registered adapter supports the probed merchant endpoint */
export class NoSupportedProtocolError extends PayBridgeError {
  constructor(url: string) {
    super(`No registered adapter supports payment for ${url}`);
    this.name = 'NoSupportedProtocolError';
  }
}

