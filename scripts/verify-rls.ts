import 'dotenv/config';
import { runLiveRlsVerification } from '../server/rlsVerification';

async function main() {
  try {
    const results = await runLiveRlsVerification();
    console.log(
      '\n--- OpportunityForUs RLS & Database Security Test Results ---'
    );
    let allPassed = true;
    for (const r of results) {
      if (!r.passed) allPassed = false;
      console.log(`[${r.passed ? 'PASS' : 'FAIL'}] ${r.name} (${r.detail})`);
    }
    if (!allPassed) {
      process.exit(1);
    }
  } catch (err) {
    console.error(
      'SKIPPED OR FAILED LIVE RLS TEST:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    process.exit(1);
  }
}

main();
