import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateAssembly } from '../src/engine/validate.ts';

const lesson = validateAssembly(JSON.parse(readFileSync(
  new URL('../content/assemblies/git-workflow.json', import.meta.url), 'utf8')));
const commands = lesson.slots.toSorted((a, b) => a.order - b.order)
  .map(({ accepts }) => lesson.parts.find(({ id }) => id === accepts)!.command ?? '');
assert.equal(commands[0], '', 'The editor step should have no visible command.');
commands[0] = `node -e "require('fs').writeFileSync('notes.txt','A note')"`;
const forms = [
  /^node -e "require\('fs'\)\.writeFileSync\('notes\.txt','[A-Za-z ]+'\)"$/,
  /^git add notes\.txt$/,
  /^git commit -m "[A-Za-z ]+"$/,
  /^git push -u origin main$/,
  /^git pull --ff-only$/,
];
assert.equal(commands.length, forms.length, 'Expected five Git workflow commands.');
for (const [index, form] of forms.entries()) assert.match(commands[index], form);

const temp = mkdtempSync(join(tmpdir(), 'assemblies-git-'));
const remote = join(temp, 'remote.git');
const work = join(temp, 'work');
const teammate = join(temp, 'teammate');
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
Object.assign(env, {
  GIT_CONFIG_GLOBAL: join(temp, 'config'),
  GIT_CONFIG_NOSYSTEM: '1',
  GIT_ALLOW_PROTOCOL: 'file',
  GIT_AUTHOR_NAME: 'Assemblies',
  GIT_AUTHOR_EMAIL: 'assemblies@example.invalid',
  GIT_COMMITTER_NAME: 'Assemblies',
  GIT_COMMITTER_EMAIL: 'assemblies@example.invalid',
});
function run(program: string, args: string[], cwd = work) {
  return execFileSync(program, args, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
}
const git = (...args: string[]) => run('git', args);
function step(index: number) {
  const [program, ...args] = [...commands[index].matchAll(/"([^"]*)"|(\S+)/g)]
    .map(([, quoted, bare]) => quoted ?? bare);
  run(program === 'node' ? process.execPath : program, args);
}

try {
  run('git', ['init', '--bare', '--initial-branch=main', remote], temp);
  run('git', ['init', '--initial-branch=main', work], temp);
  git('remote', 'add', 'origin', remote);

  step(0);
  assert.equal(git('status', '--porcelain'), '?? notes.txt');
  const note = readFileSync(join(work, 'notes.txt'), 'utf8');
  assert.ok(note.length > 0);

  step(1);
  assert.equal(git('status', '--porcelain'), 'A  notes.txt');
  assert.equal(git('show', ':notes.txt'), note);

  step(2);
  assert.equal(git('status', '--porcelain'), '');
  assert.equal(git('show', 'HEAD:notes.txt'), note);
  const commit = git('rev-parse', 'HEAD');

  step(3);
  assert.equal(run('git', ['rev-parse', 'refs/heads/main'], remote), commit);
  assert.equal(git('rev-parse', '--abbrev-ref', '@{upstream}'), 'origin/main');

  run('git', ['clone', remote, teammate], temp);
  const updated = `${note}\nA teammate's update`;
  writeFileSync(join(teammate, 'notes.txt'), updated);
  assert.equal(run('git', ['status', '--porcelain'], teammate), ' M notes.txt');
  run('git', ['commit', '-am', 'Update notes'], teammate);
  run('git', ['push', 'origin', 'main'], teammate);
  assert.equal(git('rev-parse', 'HEAD'), commit);
  assert.equal(readFileSync(join(work, 'notes.txt'), 'utf8'), note);

  step(4);
  assert.equal(git('rev-parse', 'HEAD'), run('git', ['rev-parse', 'refs/heads/main'], remote));
  assert.equal(readFileSync(join(work, 'notes.txt'), 'utf8').replace(/\r\n/g, '\n'), updated);
  assert.equal(git('status', '--porcelain'), '');
  console.log('Checked Git workflow: untracked, staged, committed, pushed and pulled.');
} finally {
  rmSync(temp, { recursive: true, force: true });
}
