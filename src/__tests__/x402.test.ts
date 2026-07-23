import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { PayBridge } from '../PayBridge.js';
import { X402Adapter } from '../adapters/x402.js';
import { DemoSigner } from '../signing.js';

describe('x402 end-to-end flow against a mock merchant server', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const paymentHeader = req.headers['x-payment'];

      if (!paymentHeader) {
        res.writeHead(402, { 'content-type': 'application/json' });
        res.end(
          JSON.stringify({
            x402Version: 1,
            accepts: [
              {
                scheme: 'exact',
                network: 'base-sepolia',
                maxAmountRequired: '1000000',
                resource: '/generate',
                payTo: '0xMERCHANT000000000000000000000000000000',
                asset: 'USDC',
                maxTimeoutSeconds: 300,
              },
            ],
          })
        );
        return;
      }

      const settlement = { transaction: '0xFAKE_TX_HASH', network: 'base-sepolia' };
      res.writeHead(200, {
        'content-type': 'application/json',
        'x-payment-response': Buffer.from(JSON.stringify(settlement)).toString('base64'),
      });
      res.end(JSON.stringify({ result: 'here is your paid resource' }));
    });

    await new Promise<void>((resolve) => server.listen(0, resolve));
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(() => {
    server.close();
  });

  it('detects x402 support via the 402 challenge', async () => {
    const bridge = new PayBridge([new X402Adapter(new DemoSigner())]);
    const detected = await bridge.detect(`${baseUrl}/generate`);
    expect(detected).toBe('x402');
  });

  it('completes payment and returns a normalized receipt', async () => {
    const bridge = new PayBridge([new X402Adapter(new DemoSigner())]);
    const receipt = await bridge.pay({
      url: `${baseUrl}/generate`,
      maxAmount: '1000000',
      currency: 'USDC',
    });

    expect(receipt.protocol).toBe('x402');
    expect(receipt.status).toBe('settled');
    expect(receipt.settlementRef).toBe('0xFAKE_TX_HASH');
  });

  it('throws when no requirement fits the budget', async () => {
    const bridge = new PayBridge([new X402Adapter(new DemoSigner())]);
    await expect(
      bridge.pay({ url: `${baseUrl}/generate`, maxAmount: '100', currency: 'USDC' })
    ).rejects.toThrow();
  });
});
