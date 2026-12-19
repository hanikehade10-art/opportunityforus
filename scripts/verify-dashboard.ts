import 'dotenv/config';
import { runLiveDashboardVerification } from '../server/dashboardVerification';

async function main() {
  try {
    const results = await runLiveDashboardVerification();
    console.log('\n--- OpportunityForUs Dashboard & Saved Items Verification ---');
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
      'DASHBOARD VERIFICATION FAILED:',
      err instanceof Error ? err.message : 'Unknown error'
    );
    process.exit(1);
  }
}

main();
