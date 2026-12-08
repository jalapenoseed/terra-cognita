import { spawnSync } from 'node:child_process';

const suites = ['browser', 'country-run-browser', 'world-tutor-browser'];
if ((process.env.BROWSER || 'chromium') === 'chromium') {
  suites.push('bolivia-fieldwork-browser', 'history-evidence-browser', 'atlas-entry-browser', 'journeys', 'lingua-browser', 'lingua-japanese-browser', 'lingua-sw-ko-browser', 'field-trips-browser', 'audio-browser', 'discoveries-browser');
}
for (const suite of suites) {
  const run = spawnSync(process.execPath, ['tests/' + suite + '.mjs'], { stdio: 'inherit' });
  if (run.status !== 0) process.exit(run.status || 1);
}
