/**
 * Basic usage example.
 *
 * `example.com` obviously isn't a real x402 merchant — swap in a live paid
 * endpoint (or run `npm test`, which spins up a real mock x402 server and
 * exercises the full flow) to see this actually settle a payment.
 */
import { PayBridge, X402Adapter, AP2Adapter, ACPAdapter, DemoSigner } from '../src/index.js';

const bridge = new PayBridge([
  new X402Adapter(new DemoSigner()),
  new AP2Adapter(),
  new ACPAdapter(),
]);

async function main() {
  const target = 'https://example-paid-api.dev/generate';

  const detected = await bridge.detect(target).catch((err) => {
    console.error(`Could not reach ${target}:`, err.message);
    return undefined;
  });

  console.log(`Detected protocol for ${target}:`, detected ?? '(unreachable in this demo)');

  // Uncomment against a real merchant:
  // const receipt = await bridge.pay({
  //   url: target,
  //   maxAmount: '1000000', // 1 USDC in 6-decimal base units
  //   currency: 'USDC',
  //   memo: 'Fetching a generated report for the user',
  // });
  // console.log(receipt);
}

main();
