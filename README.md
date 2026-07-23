# agent-pay-bridge

**One interface for AI agent payments — across x402, AP2, and ACP.**

![status](https://img.shields.io/badge/x402-working-brightgreen) ![status](https://img.shields.io/badge/AP2-scaffolded-yellow) ![status](https://img.shields.io/badge/ACP-scaffolded-yellow) ![license](https://img.shields.io/badge/license-MIT-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)

Right now, if you're building an agent that needs to pay for something, you have to pick a side: implement Coinbase's **x402** (HTTP-native, on-chain), Google's **AP2** (mandate-based), or OpenAI+Stripe's **ACP** (Shared Payment Token) — and hope the merchant you're talking to speaks the same one. They usually don't.

`agent-pay-bridge` gives you one call:

```ts
const receipt = await bridge.pay({
  url: 'https://paid-api.example.com/generate',
  maxAmount: '1000000', // 1 USDC, 6-decimal base units
  currency: 'USDC',
});
```

It probes the merchant, figures out which protocol they speak, and routes the payment through the matching adapter. Your agent code never needs to know or care which one it was.

## Table of contents

- [Status](#status)
- [How it works](#how-it-works)
- [Quick start](#quick-start)
- [Usage](#usage)
- [Adding a new protocol](#adding-a-new-protocol)
- [Roadmap](#roadmap)
- [Why this exists](#why-this-exists)
- [Contributing](#contributing)
- [License](#license)

## Status

| Protocol | Status |
|---|---|
| **x402** | Fully implemented — challenge → sign → settle, verified end-to-end against a mock server (see `src/__tests__/x402.test.ts`) |
| **AP2** | Scaffolded — builds valid Intent/Cart/Payment mandates, returns `pending` until wired to a live processor |
| **ACP** | Scaffolded — models the Shared Payment Token request shape, returns `pending` until wired to a live processor |

x402 is implemented first because it's the only one of the three with a fully open, testable spec today — no gatekeeper approval needed to build against it.

## How it works

```
Agent
  │
  │ bridge.pay({ url, maxAmount, currency })
  ▼
PayBridge
  │
  │ 1. probe(url)  →  GET the resource, capture status/headers/body
  ▼
Adapter selection
  │
  │ 2. ask each registered adapter: supports(probeResult)?
  ▼
Matched adapter (x402 / AP2 / ACP)
  │
  │ 3. pay(intent, probeResult) — protocol-specific flow
  ▼
Normalized PaymentReceipt
  { protocol, status, amountPaid, currency, settlementRef, raw }
```

## Quick start

```bash
git clone https://github.com/dragon486/AgentPayBridge.git
cd AgentPayBridge
npm install
npm test          # runs the real end-to-end x402 test against a mock server
npm run build      # compiles to dist/
npm run example    # runs examples/basic-usage.ts
```

## Usage

```ts
import { PayBridge, X402Adapter, DemoSigner } from './src/index.js';

const bridge = new PayBridge([new X402Adapter(new DemoSigner())]);

const receipt = await bridge.pay({
  url: 'https://your-x402-merchant.example.com/resource',
  maxAmount: '1000000',
  currency: 'USDC',
});

console.log(receipt);
// { protocol: 'x402', status: 'settled', amountPaid: '1000000', currency: 'USDC', settlementRef: '0x...', raw: {...} }
```

**Before this touches real funds:** swap `DemoSigner` for a real wallet signer (viem, ethers, or a KMS-backed signer). `DemoSigner` produces a non-cryptographic fake signature for local testing only — it is not safe to use with real money.

## Adding a new protocol

Every protocol implements the same interface:

```ts
interface ProtocolAdapter {
  readonly name: ProtocolName;
  supports(probe: ProbeResult): boolean;
  pay(intent: PaymentIntent, probe: ProbeResult): Promise<PaymentReceipt>;
}
```

Write one adapter, register it with `PayBridge`, and it's live — the core (`PayBridge`, `discovery`, `types`) never changes.

## Roadmap

- [ ] Real EVM signer implementation (viem-based) as an optional adapter dependency
- [ ] Wire `AP2Adapter` to a live processor once one is publicly testable
- [ ] Wire `ACPAdapter` to Stripe's ACP integration once available
- [ ] Add a discovery cache so repeated calls to the same merchant skip the probe
- [ ] Publish to npm once the AP2/ACP adapters have real settlement paths
- [ ] Optional hosted gateway mode for merchants who'd rather point DNS than import an SDK

## Why this exists

Agentic commerce has three protocols competing for the same job, each backed by different platform players, with no dominant standard yet. That fragmentation is exactly the window where a small, credible interop layer is useful — to agent builders now, and potentially to the protocol teams themselves later. This repo is the opening move, not the finished product.

## Contributing

Issues and PRs welcome, especially:
- Real settlement paths for the AP2 and ACP adapters
- Additional x402 payment schemes beyond `exact`
- A real (non-demo) signer implementation

## License

MIT
