import 'dotenv/config';
import { runLiveAdminVerification } from '../server/adminVerification';

async function main() {
  const baseUrl = process.env.VERIFY_BASE_URL?.trim() || 'http://127.0.0.1:3000';
  const report = await runLiveAdminVerification(baseUrl);
  for (const r of report.results) {
    console.log(`${r.pass ? 'PASS' : 'FAIL'} — ${r.name} (${r.detail})`);
  }
  if (!report.allPassed) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Admin verification failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
