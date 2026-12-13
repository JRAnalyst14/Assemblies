import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const root = 'docs/design/run-b';
const samples = [
  ...[390, 1280, 1536].map((width) => ({ width, route: 'home', state: 'page', label: 'Home' })),
  ...[
    ['masala-chai', 'Cook · Recipe canvas'],
    ['cardio-intervals', 'Move · Interval strip'],
    ['push-pull-legs', 'Move · Timeline canvas'],
    ['web-page-loads', 'Systems · Linked canvas'],
    ['https-handshake', 'Systems · Message lanes'],
    ['python-strings', 'Code · Data picture'],
    ['hydraulic-disc-brake', 'Machines · Exploded drawing'],
    ['how-sign-languages-work', 'Communication · Sign recipe'],
    ['isl-fingerspelling-note', 'Communication · Handshape tiles'],
  ].map(([route, label]) => ({ width: 1280, route, state: 'empty', label })),
];
const browser = await chromium.launch({ channel: process.env.ASSEMBLIES_BROWSER_CHANNEL || undefined });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const phase of ['before', 'after']) {
    const folder = join(root, phase, 'highlights');
    await mkdir(folder, { recursive: true });
    for (const { width, route, state } of samples) {
      const source = await readFile(join(root, phase, String(width), route, state + '.jpg'));
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.setContent('<style>body{margin:0}</style><img alt="" src="data:image/jpeg;base64,' +
        source.toString('base64') + '">');
      await page.evaluate(() => document.images[0].decode());
      await page.screenshot({ path: join(folder, route + '-' + width + '.png') });
    }
  }
} finally {
  await browser.close();
}

await writeFile(join(root, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8">' +
  '<title>Assemblies design foundation · Run B</title><h1>Assemblies design foundation · Run B</h1>' +
  '<p><a href="before/index.html">Full before sweep</a> · <a href="after/index.html">Full after sweep</a> · ' +
  '<a href="report.md">Results</a> · <a href="../copy.md">Copy for review</a></p>' +
  '<h2>Viewport comparisons</h2><ul>' + samples.map(({ route, label, width }) => '<li>' + label + ' · ' + width +
    'px <a href="before/highlights/' + route + '-' + width + '.png">Before</a> ' +
    '<a href="after/highlights/' + route + '-' + width + '.png">After</a></li>').join('') + '</ul></html>');
