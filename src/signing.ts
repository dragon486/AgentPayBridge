/**
 * Interface for cryptographic payload signers (e.g. Viem, Ethers, or KMS signers).
 */
export interface PaymentSigner {
  /** Account or wallet address executing the payment */
  address: string;
  /** Signs authorization payload and returns signature string */
  sign(payload: unknown): Promise<string>;
}

/**
 * Mock signer for development and automated testing.
 * Produces deterministic mock signatures. Replace with a production wallet signer before deploying to mainnet.
 */
export class DemoSigner implements PaymentSigner {
  constructor(public address: string = '0xDEMO0000000000000000000000000000000000') { }

  async sign(payload: unknown): Promise<string> {
    const json = JSON.stringify(payload);
    let hash = 0;
    for (let i = 0; i < json.length; i++) {
      hash = (hash * 31 + json.charCodeAt(i)) | 0;
    }
    return `0xDEMOSIG${(hash >>> 0).toString(16)}`;
  }
}
