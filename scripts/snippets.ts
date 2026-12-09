import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Assembly, Variant } from '../src/engine/snap.ts';
import { applyVariant } from '../src/engine/code.ts';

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
  checkProgram(assembly, interpreter);
  for (const variant of assembly.variants ?? []) {
    try {
      checkProgram(assembly, interpreter, variant);
    } catch (cause) {
      throw new Error(`Variant "${variant.id}": ${cause instanceof Error ? cause.message : cause}`, { cause });
    }
  }
}

function checkProgram(assembly: Assembly, interpreter: Interpreter, variant?: Variant) {
  const { lines, expectedOutput, expectError } = applyVariant(assembly, variant);
  const picture = assembly.dataPicture;
  const prefix = 'DATA_PICTURE_TRACE:';
  const source = lines.map(({ text }) => text);
  if (picture) {
    const captures = assembly.slots.toSorted((a, b) => a.order - b.order).map((slot, index) => ({
      end: lines.findLastIndex(({ slotId }) => slotId === slot.id) + 1, frame: picture.frames[index],
    }));
    for (const { end, frame } of captures.reverse()) {
      source.splice(end, 0, `${'    '.repeat(frame.scope ?? 0)}__picture_values.append(__picture_json.loads(__picture_json.dumps(${frame.watch})))`);
    }
    source.unshift('import json as __picture_json, sys as __picture_sys', '__picture_values = []');
    source.push(`print("${prefix}" + __picture_json.dumps(__picture_values), file=__picture_sys.stderr)`);
  }
  const program = source.join('\n');
  const scratch = mkdtempSync(join(tmpdir(), 'assemblies-snippet-'));
  const result = (() => {
    try {
      const outcome = spawnSync(interpreter.command, [...interpreter.args, '-I', '-X', 'utf8', '-'], {
        cwd: scratch, input: program + '\n', encoding: 'utf8',
        timeout: 5000, maxBuffer: 1024 * 1024, windowsHide: true,
        env: { ...process.env, TMPDIR: scratch, TMP: scratch, TEMP: scratch, PYTHONIOENCODING: 'utf-8' },
      });
      if (!outcome.error && outcome.status === 0 && readdirSync(scratch).length) {
        throw new Error('Python left files in the temporary directory.');
      }
      return outcome;
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  })();
  if (result.error?.code === 'ETIMEDOUT') throw new Error('Python exceeded the 5 second timeout.');
  if (result.error) throw result.error;
  if (expectError) {
    if (result.status === 0) throw new Error('Python unexpectedly succeeded.');
    if (result.status === null || !result.stderr.trim()) throw new Error('Expected a non-zero Python exit with stderr.');
  } else if (result.status !== 0) {
    throw new Error(`Python failed (${result.signal ?? result.status}).\n${result.stderr.trimEnd()}`);
  }
  const normalize = (output: string) =>
    output.replaceAll('\r\n', '\n').replace(/\n$/, '').split('\n').map((line) => line.trimEnd()).join('\n');
  const actual = normalize(result.stdout);
  const expected = normalize(expectedOutput);
  if (actual !== expected) {
    const lines = (prefix: string, value: string) => value.split('\n').map((line) => `${prefix} ${JSON.stringify(line)}`).join('\n');
    throw new Error(`Output differs (- expected, + actual):\n${lines('-', expected)}\n${lines('+', actual)}`);
  }
  if (picture) {
    const trace = result.stderr.split(/\r?\n/).find((line) => line.startsWith(prefix));
    assert.ok(trace, 'Missing data picture trace.');
    assert.deepEqual(JSON.parse(trace.slice(prefix.length)),
      variant?.pictureValues ?? picture.frames.map(({ value }) => value), 'Data picture trace differs from the lesson.');
  }
}
