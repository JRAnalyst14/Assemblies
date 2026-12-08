import { spawnSync } from 'node:child_process';
import type { Assembly } from '../src/engine/snap.ts';
import { canonicalSlots } from '../src/engine/code.ts';

interface Interpreter { command: string; args: string[] }

export function findPython(): Interpreter {
  for (const [command, ...args] of [['python3'], ['python'], ['py', '-3']]) {
    const result = spawnSync(command, [...args, '--version'], { encoding: 'utf8', timeout: 5000, windowsHide: true });
    if (result.status === 0 && /^Python 3\./.test((result.stdout || result.stderr).trim())) {
      return { command, args };
    }
  }
  throw new Error('Python 3 was not found. Tried python3, python, and py -3.');
}

export function checkSnippet(assembly: Assembly, interpreter: Interpreter): void {
  const program = canonicalSlots(assembly.slots).flatMap(({ code }) => code ?? []).join('\n');
  const result = spawnSync(interpreter.command, [...interpreter.args, '-I', '-X', 'utf8', '-'], {
    input: program + '\n', encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024, windowsHide: true,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });
  if (result.error?.code === 'ETIMEDOUT') throw new Error('Python exceeded the 5 second timeout.');
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(`Python failed (${result.signal ?? result.status}).\n${result.stderr.trimEnd()}`);
  }
  const normalize = (output: string) =>
    output.replaceAll('\r\n', '\n').replace(/\n$/, '').split('\n').map((line) => line.trimEnd()).join('\n');
  const actual = normalize(result.stdout);
  const expected = normalize(assembly.expectedOutput ?? '');
  if (actual !== expected) {
    const lines = (prefix: string, value: string) => value.split('\n').map((line) => `${prefix} ${JSON.stringify(line)}`).join('\n');
    throw new Error(`Output differs (- expected, + actual):\n${lines('-', expected)}\n${lines('+', actual)}`);
  }
}
