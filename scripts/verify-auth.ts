import 'dotenv/config';
import { runLiveAuthVerification } from '../server/authVerification';

async function main() {
  try {
    const results = await runLiveAuthVerification();
    console.log('\n--- OpportunityForUs Authentication Verification Results ---');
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
      'AUTH VERIFICATION FAILED:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    process.exit(1);
  }
}

main();
