import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TARGETS, artifactName, parseTargets, readPackageJson } from '../../scripts/lib/config.mjs';
import { createManifest, mergeManifest, validateManifest } from '../../scripts/lib/manifest.mjs';
import { createZip, readZip } from '../../scripts/lib/zip.mjs';
import { listSourceFiles } from '../../scripts/build.mjs';

const { version } = readPackageJson();

describe('manifest generation', () => {
  it('merges objects deeply, appends arrays and drops $comment keys', () => {
    const merged = mergeManifest(
      { a: [1, 2], o: { x: 1 }, keep: true },
      { $comment: 'c', a: [2, 3], o: { y: 2 } }
    );
    assert.deepEqual(merged, { a: [1, 2, 3], o: { x: 1, y: 2 }, keep: true });
  });

  for (const [target, { flavour }] of Object.entries(TARGETS)) {
    it(`produces a valid ${target} manifest`, () => {
      const m = createManifest(flavour, version);
      assert.equal(m.version, version);
      assert.deepEqual(validateManifest(m, { flavour, version }), []);
    });
  }

  it('keeps Chromium-only settings out of Firefox and vice versa', () => {
    const ff = createManifest('firefox', version);
    const cr = createManifest('chromium', version);
    assert.ok(ff.browser_specific_settings.gecko.id);
    assert.ok(!ff.optional_permissions.includes('system.display'));
    assert.ok(!('browser_specific_settings' in cr));
    assert.ok(cr.optional_permissions.includes('system.display'));
  });

  it('rejects unexpected permissions and version mismatches', () => {
    const m = createManifest('chromium', version);
    m.permissions.push('tabs');
    m.host_permissions = ['<all_urls>'];
    const errors = validateManifest(m, { flavour: 'chromium', version: '9.9.9' });
    assert.ok(errors.some((e) => e.includes('"tabs"')));
    assert.ok(errors.some((e) => e.includes('host_permissions')));
    assert.ok(errors.some((e) => e.includes('does not match')));
  });

  it('keeps package.json version in X.Y.Z format', () => {
    assert.match(version, /^\d+\.\d+\.\d+$/);
  });
});

describe('packaging', () => {
  it('creates deterministic zips that round-trip', () => {
    const entries = [
      { name: 'b.txt', data: Buffer.from('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb') },
      { name: 'a/x.json', data: Buffer.from('{"a":1}') },
      { name: 'empty', data: Buffer.alloc(0) }
    ];
    const z1 = createZip(entries);
    const z2 = createZip([...entries].reverse());
    assert.ok(z1.equals(z2), 'same input in any order gives identical bytes');
    const back = readZip(z1);
    assert.deepEqual(back.map((e) => e.name), ['a/x.json', 'b.txt', 'empty']);
    assert.equal(back[1].data.toString(), entries[0].data.toString());
  });

  it('refuses unsafe entry names', () => {
    assert.throws(() => createZip([{ name: '../evil', data: Buffer.from('x') }]));
    assert.throws(() => createZip([{ name: '/abs', data: Buffer.from('x') }]));
  });

  it('detects corrupted archives', () => {
    const z = createZip([{ name: 'a.txt', data: Buffer.from('hello world hello world hello world') }]);
    const corrupted = Buffer.from(z);
    corrupted[40] ^= 0xff;
    assert.throws(() => readZip(corrupted));
  });

  it('only packages runtime files from src', () => {
    const files = listSourceFiles();
    assert.ok(files.includes('popup.html'));
    assert.ok(files.includes('viewer.html'));
    assert.ok(files.includes('js/shared/platform.js'));
    assert.ok(!files.includes('manifest.json'), 'manifest is generated per target');
    assert.ok(files.every((f) => !/\.(map|md|psd)$/.test(f) && !f.split('/').some((p) => p.startsWith('.'))));
  });

  it('names artifacts consistently', () => {
    assert.equal(artifactName('firefox', '1.2.3'), 'extract-colors-firefox-v1.2.3.zip');
    assert.deepEqual(parseTargets([]), Object.keys(TARGETS));
    assert.deepEqual(parseTargets(['edge']), ['edge']);
    assert.throws(() => parseTargets(['safari']));
  });

  it('references only files that exist in src', () => {
    const html = readFileSync(new URL('../../src/popup.html', import.meta.url), 'utf8');
    const files = new Set(listSourceFiles());
    for (const [, ref] of html.matchAll(/(?:src|href)="(?!https?:|#)([^"]+)"/g)) {
      assert.ok(files.has(ref.replace(/^\.\//, '')), `popup.html references missing file ${ref}`);
    }
  });
});

describe('release notes', () => {
  it('extracts the changelog section of the current version', async () => {
    const { extractReleaseNotes } = await import('../../scripts/release-notes.mjs');
    const changelog = readFileSync(new URL('../../CHANGELOG.md', import.meta.url), 'utf8');
    const notes = extractReleaseNotes(changelog, version);
    assert.ok(notes && notes.length > 20, `CHANGELOG.md needs a section for ${version}`);
    assert.equal(extractReleaseNotes('## [1.0.0]\nx\n## [0.9.0]\ny', '1.0.0'), 'x');
    assert.equal(extractReleaseNotes('## [1.0.0]\nx', '2.0.0'), null);
  });
});
