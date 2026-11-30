import { spawnSync } from 'node:child_process';

const suites = ['browser'];
if ((process.env.BROWSER || 'chromium') === 'chromium') {
  suites.push('journeys', 'lingua-browser', 'lingua-japanese-browser', 'field-trips-browser');
}
for (const suite of suites) {
  const run = spawnSync(process.execPath, ['tests/' + suite + '.mjs'], { stdio: 'inherit' });
  if (run.status !== 0) process.exit(run.status || 1);
}
