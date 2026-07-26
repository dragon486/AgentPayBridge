<img src="https://raw.githubusercontent.com/dragon486/AgentPayBridge/main/assets/logo.png" alt="AgentPayBridge Logo" width="320" />

# agent-pay-bridge
**One call. Any agent payment protocol.**

[![npm](https://img.shields.io/npm/v/agent-pay-bridge?color=brightgreen)](https://www.npmjs.com/package/agent-pay-bridge)
[![CI](https://img.shields.io/badge/x402-end--to--end%20tested-brightgreen)](#status)
[![AP2](https://img.shields.io/badge/AP2-scaffolded-yellow)](#status)
[![ACP](https://img.shields.io/badge/ACP-scaffolded-yellow)](#status)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](tsconfig.json)

---

Agentic commerce has **three competing payment protocols** — Coinbase's **x402**, Google's **AP2**, and OpenAI/Stripe's **ACP** — and merchants are picking different ones. If your agent only speaks one, you're dead in the water two-thirds of the time.

`agent-pay-bridge` probes the merchant, figures out which protocol they speak, and routes the payment — all from a single call:

```ts
const receipt = await bridge.pay({
  url: 'https://paid-api.example.com/generate',
  maxAmount: '1000000', // 1 USDC in 6-decimal base units
  currency: 'USDC',
});
// { protocol: 'x402', status: 'settled', amountPaid: '1000000', ... }
```

Your agent never needs to know or care which protocol ran.

---

## Why this exists

| Without `agent-pay-bridge` | With `agent-pay-bridge` |
|---|---|
| Implement x402, AP2, and ACP separately per agent | One `bridge.pay()` call handles all three |
| Update every agent when a new protocol version ships | Update one adapter, all agents benefit |
| `if (merchant.usesX402) { ... } else if (merchant.usesAP2) { ... }` | `await bridge.pay({ url, maxAmount, currency })` |
| Hardcoded protocol choice per deployment | Auto-detects at runtime — no config changes |

The ecosystem has no dominant standard yet. This bridge lets you ship agents today without betting on the winner.

---

## Status

| Protocol | Status | Notes |
|---|---|---|
| **x402** | ✅ Fully implemented | Challenge → sign → settle, end-to-end tested against a real mock server |
| **AP2** | 🟡 Scaffolded | Builds valid Intent / Cart / Payment mandates; returns `pending` until wired to a live processor |
| **ACP** | 🟡 Scaffolded | Models Shared Payment Token request shape; returns `pending` until wired to a live processor |

x402 is implemented first because it's the only one with a fully open, public-testable spec — no gatekeeper approval needed to build against it.

---

## Quick start

```bash
npm install agent-pay-bridge
```

Or clone and run locally:

```bash
git clone https://github.com/dragon486/AgentPayBridge.git
cd AgentPayBridge/agent-pay-bridge
npm install
npm test        # full end-to-end x402 flow against a mock server
npm run build
npm run example
```

---

## Usage

### x402 (fully working today)

```ts
import { PayBridge, X402Adapter, DemoSigner } from 'agent-pay-bridge';

// Swap DemoSigner for a real wallet signer before touching real funds.
const bridge = new PayBridge([new X402Adapter(new DemoSigner())]);

const receipt = await bridge.pay({
  url: 'https://your-x402-merchant.example.com/resource',
  maxAmount: '1000000', // 1 USDC
  currency: 'USDC',
  memo: 'Fetching a generated report',
});

console.log(receipt);
// {
//   protocol: 'x402',
//   status: 'settled',
//   amountPaid: '1000000',
//   currency: 'USDC',
//   settlementRef: '0x...',
//   raw: { ... }
// }
```

### All three protocols registered (auto-detect)

```ts
import { PayBridge, X402Adapter, AP2Adapter, ACPAdapter, DemoSigner } from 'agent-pay-bridge';

const bridge = new PayBridge([
  new X402Adapter(new DemoSigner()),
  new AP2Adapter(),
  new ACPAdapter(),
]);

// bridge.pay() probes the merchant and picks the right protocol automatically.
const receipt = await bridge.pay({
  url: 'https://merchant.example.com/api',
  maxAmount: '500000',
  currency: 'USDC',
});
```

### Protocol detection only (no payment)

```ts
const protocol = await bridge.detect('https://merchant.example.com/api');
console.log(protocol); // 'x402' | 'ap2' | 'acp' | undefined
```

> **⚠️ Real funds warning:** `DemoSigner` produces a non-cryptographic fake signature for local testing only. Before going to mainnet, swap it for a real wallet signer (viem, ethers, or a KMS-backed signer).

---

## How it works

```
Agent
  │
  │  bridge.pay({ url, maxAmount, currency })
  ▼
PayBridge
  │
  │  1. probe(url)  →  GET the resource, capture status / headers / body
  ▼
Adapter selection
  │
  │  2. each adapter: supports(probeResult)?
  ▼
Matched adapter  (X402Adapter | AP2Adapter | ACPAdapter)
  │
  │  3. adapter.pay(intent, probeResult)  — protocol-specific flow
  ▼
Normalized PaymentReceipt
   { protocol, status, amountPaid, currency, settlementRef, raw }
```

Discovery is stateless and synchronous from the adapter's perspective — the bridge handles all the HTTP probing and routing.

---

## Adding a new protocol

Every protocol is one class implementing a two-method interface:

```ts
interface ProtocolAdapter {
  readonly name: ProtocolName;
  supports(probe: ProbeResult): boolean;
  pay(intent: PaymentIntent, probe: ProbeResult): Promise<PaymentReceipt>;
}
```

Write one adapter, register it with `new PayBridge([..., yourAdapter])` — done. The core (`PayBridge`, `discovery`, `types`) never changes.

---

## API reference

### `PayBridge`

| Method | Signature | Description |
|---|---|---|
| `pay` | `(intent: PaymentIntent) => Promise<PaymentReceipt>` | Probes, detects, and executes payment |
| `detect` | `(url: string) => Promise<string \| undefined>` | Probes and returns protocol name without paying |

### `PaymentIntent`

| Field | Type | Required | Description |
|---|---|---|---|
| `url` | `string` | ✅ | Merchant or resource endpoint |
| `maxAmount` | `string` | ✅ | Max spend in base units (e.g. `"1000000"` = 1 USDC) |
| `currency` | `string` | ✅ | ISO code or token symbol (`"USDC"`, `"USD"`) |
| `memo` | `string` | — | Human-readable note for audit trails |
| `metadata` | `Record<string, unknown>` | — | Adapter-specific options |

### `PaymentReceipt`

| Field | Type | Description |
|---|---|---|
| `protocol` | `'x402' \| 'ap2' \| 'acp'` | Protocol that handled the payment |
| `status` | `'settled' \| 'pending' \| 'failed'` | Outcome |
| `amountPaid` | `string` | Actual amount charged (base units) |
| `currency` | `string` | Currency / token |
| `settlementRef` | `string` | Tx hash, mandate ID, or SPT token |
| `raw` | `unknown` | Full protocol response payload |

---

## Roadmap

- [ ] **Real viem-based signer** — production-ready EVM wallet integration
- [ ] **Discovery cache** — skip re-probing the same merchant within a session
- [ ] **Wire AP2Adapter** to a live processor once one is publicly testable
- [ ] **Wire ACPAdapter** to Stripe's ACP endpoint once available
- [ ] **MCP tool wrapper** — expose `bridge.pay` as a Model Context Protocol tool so any MCP-compatible agent framework can use it with zero glue code
- [ ] **Retry + fallback logic** — try next adapter if the first one fails

---

## Contributing

Issues and PRs are very welcome, especially:

- **Real settlement paths** for the AP2 and ACP adapters
- **A viem / ethers signer** implementation (the `PaymentSigner` interface is two methods — it's a small lift)
- **Additional x402 payment schemes** beyond `exact`
- **Tests** for edge cases in adapter selection

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines (coming soon — open an issue in the meantime).

---

## License

MIT © [dragon486](https://github.com/dragon486)
