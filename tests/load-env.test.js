import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadLocalEnv } from '../server/loadEnv.js';

test('loads project .env without overriding existing environment variables', () => {
  const directory = mkdtempSync(join(tmpdir(), 'pixel-cat-env-'));
  const names = ['PIXEL_CAT_ENV_TEST', 'PIXEL_CAT_ENV_EXISTING', 'PIXEL_CAT_ENV_EMPTY'];
  const previous = names.map((name) => [name, process.env[name]]);

  try {
    writeFileSync(join(directory, '.env'), [
      'PIXEL_CAT_ENV_TEST=from-file',
      'PIXEL_CAT_ENV_EXISTING=from-file',
      'PIXEL_CAT_ENV_EMPTY=from-file',
      '',
    ].join('\n'));

    delete process.env.PIXEL_CAT_ENV_TEST;
    process.env.PIXEL_CAT_ENV_EXISTING = 'from-process';
    process.env.PIXEL_CAT_ENV_EMPTY = '';
    loadLocalEnv(directory);

    assert.equal(process.env.PIXEL_CAT_ENV_TEST, 'from-file');
    assert.equal(process.env.PIXEL_CAT_ENV_EXISTING, 'from-process');
    assert.equal(process.env.PIXEL_CAT_ENV_EMPTY, '');
  } finally {
    for (const [name, value] of previous) {
      if (value == null) delete process.env[name];
      else process.env[name] = value;
    }
    rmSync(directory, { recursive: true, force: true });
  }
});

test('does nothing when project .env is absent', () => {
  const directory = mkdtempSync(join(tmpdir(), 'pixel-cat-env-'));
  try {
    loadLocalEnv(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
