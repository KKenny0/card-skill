#!/usr/bin/env node

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { REQUIRED_ENTRIES } from './package-skill.mjs';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function walkFiles(baseDir, relPrefix = '') {
  const files = [];
  if (!fs.existsSync(baseDir)) return files;
  const stat = fs.lstatSync(baseDir);
  if (!stat.isDirectory()) {
    return [relPrefix.replaceAll(path.sep, '/')];
  }
  for (const entry of fs.readdirSync(baseDir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.DS_Store') continue;
    const abs = path.join(baseDir, entry.name);
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...walkFiles(abs, rel));
    } else if (entry.isFile()) {
      files.push(rel);
    }
  }
  return files;
}

/**
 * Verify that plugins/card-skill/skills/card-skill/ is a complete, byte-identical
 * mirror of REQUIRED_ENTRIES in the repository root with zero missing or orphan files.
 */
export function verifyMirrorParity(rootDir = ROOT, entries = REQUIRED_ENTRIES) {
  const skillRoot = path.join(rootDir, 'plugins', 'card-skill', 'skills', 'card-skill');
  assert.ok(fs.existsSync(skillRoot), `Packaged mirror is missing: ${path.relative(rootDir, skillRoot)}`);

  const expectedFiles = [];
  for (const entry of entries) {
    const abs = path.join(rootDir, entry);
    assert.ok(fs.existsSync(abs), `Missing required root entry: ${entry}`);
    expectedFiles.push(...walkFiles(abs, entry));
  }
  expectedFiles.sort();

  const mirrorFiles = walkFiles(skillRoot).sort();
  const expectedSet = new Set(expectedFiles);
  const mirrorSet = new Set(mirrorFiles);

  const missingInMirror = expectedFiles.filter(file => !mirrorSet.has(file));
  const orphanInMirror = mirrorFiles.filter(file => !expectedSet.has(file));
  assert.deepEqual(missingInMirror, [], `Packaged mirror is missing files: ${missingInMirror.join(', ')}`);
  assert.deepEqual(orphanInMirror, [], `Packaged mirror has stale orphan files: ${orphanInMirror.join(', ')}`);

  for (const rel of expectedFiles) {
    const rootBytes = fs.readFileSync(path.join(rootDir, rel));
    const mirrorBytes = fs.readFileSync(path.join(skillRoot, rel));
    assert.equal(
      Buffer.compare(rootBytes, mirrorBytes),
      0,
      `Packaged mirror differs from root at ${rel}; run npm run package-skill`,
    );
  }
  return expectedFiles.length;
}

/**
 * Verify version synchronization and plugin manifest invariants across root and mirror.
 */
export function verifyVersionAndManifests(rootDir = ROOT) {
  const version = fs.readFileSync(path.join(rootDir, 'VERSION'), 'utf8').trim();
  assert.match(version, /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/, `VERSION is not valid semver: ${version}`);

  const packageJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert.equal(packageJson.version, version, 'package.json version does not match VERSION');

  const skillPath = path.join(rootDir, 'SKILL.md');
  if (fs.existsSync(skillPath)) {
    const skillText = fs.readFileSync(skillPath, 'utf8');
    const skillVersion = skillText.match(/^version:\s*"([^"]+)"/m)?.[1];
    assert.equal(skillVersion, version, 'SKILL.md frontmatter version does not match VERSION');
  }

  const pluginRoot = path.join(rootDir, 'plugins', 'card-skill');
  const skillRoot = path.join(pluginRoot, 'skills', 'card-skill');
  const packagedVersion = fs.readFileSync(path.join(skillRoot, 'VERSION'), 'utf8').trim();
  const packagedPkg = JSON.parse(fs.readFileSync(path.join(skillRoot, 'package.json'), 'utf8'));
  assert.equal(packagedVersion, version, 'packaged VERSION does not match root VERSION');
  assert.equal(packagedPkg.version, version, 'packaged package.json version does not match VERSION');

  const pluginJson = JSON.parse(fs.readFileSync(path.join(pluginRoot, '.codex-plugin', 'plugin.json'), 'utf8'));
  assert.equal(pluginJson.name, 'card-skill', 'plugin.json name must be card-skill');
  assert.equal(pluginJson.version, version, 'plugin.json version does not match VERSION');
  assert.equal(pluginJson.skills, './skills/', 'plugin.json skills path must be ./skills/');

  const agentsMarket = JSON.parse(fs.readFileSync(path.join(rootDir, '.agents', 'plugins', 'marketplace.json'), 'utf8'));
  const agentsEntry = agentsMarket.plugins?.find(item => item.name === 'card-skill');
  assert.ok(agentsEntry, '.agents/plugins/marketplace.json is missing card-skill entry');
  assert.equal(agentsEntry.source?.path, './plugins/card-skill', '.agents marketplace source.path drifted');

  const claudeMarket = JSON.parse(fs.readFileSync(path.join(rootDir, '.claude-plugin', 'marketplace.json'), 'utf8'));
  const claudeEntry = claudeMarket.plugins?.find(item => item.name === 'card-skill');
  assert.equal(claudeMarket.name, 'card-skill', '.claude-plugin/marketplace.json name drifted');
  assert.ok(claudeEntry, '.claude-plugin/marketplace.json is missing card-skill entry');
  assert.equal(claudeEntry.version, version, '.claude-plugin/marketplace.json version does not match VERSION');
  assert.equal(claudeEntry.source, './plugins/card-skill', '.claude-plugin marketplace source drifted');
  assert.deepEqual(claudeEntry.skills, ['./skills/'], '.claude-plugin marketplace skills drifted');
  assert.equal(claudeEntry.strict, false, '.claude-plugin marketplace strict must be false');
}

function assertStringEnumTypes(node, fileLabel, jsonPath = fileLabel, parentKey = '') {
  if (Array.isArray(node)) {
    node.forEach((item, index) => assertStringEnumTypes(item, fileLabel, `${jsonPath}[${index}]`, parentKey));
    return;
  }
  if (!node || typeof node !== 'object') return;
  if (
    Array.isArray(node.enum)
    && node.enum.length > 0
    && node.enum.every(item => typeof item === 'string')
    && parentKey !== 'propertyNames'
  ) {
    assert.equal(node.type, 'string', `${jsonPath} has string enum without "type": "string"`);
  }
  for (const [key, value] of Object.entries(node)) {
    assertStringEnumTypes(value, fileLabel, `${jsonPath}.${key}`, key);
  }
}

/**
 * Verify public JSON Schemas match runtime validation constants and routing enums.
 */
export function verifySchemaRuntimeParity(rootDir = ROOT) {
  const {
    SCHEMAS,
    LONG_BODY_TYPES,
    WHITEBOARD_STEP_TYPES,
    POSTER_BODY_TYPES,
    POSTER_VARIANTS,
    EDITORIAL_ASPECTS,
    EDITORIAL_USES,
  } = require(path.join(rootDir, 'scripts', 'lib', 'schema.js'));
  const { TONE_PALETTE_NAMES } = require(path.join(rootDir, 'scripts', 'lib', 'designs.js'));
  const { CONTENT_TYPES, ARGUMENT_STRUCTURES, TARGET_MODES } = require(path.join(rootDir, 'scripts', 'lib', 'mode-selector.js'));

  const expectedTones = Object.keys(TONE_PALETTE_NAMES).sort();
  const modeNames = Object.keys(SCHEMAS).sort();

  for (const mode of modeNames) {
    const schemaPath = path.join(rootDir, 'schemas', `${mode}.json`);
    assert.ok(fs.existsSync(schemaPath), `Missing public schema file: schemas/${mode}.json`);
    const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
    assertStringEnumTypes(schema, `schemas/${mode}.json`);
    const toneProp = schema.properties?.tone || schema.properties?.editorial_tone;
    if (toneProp?.enum) {
      assert.deepEqual([...toneProp.enum].sort(), expectedTones, `schemas/${mode}.json tone enum drifted from designs.js`);
    }
  }

  const jobSchema = JSON.parse(fs.readFileSync(path.join(rootDir, 'schemas', 'visual-job.json'), 'utf8'));
  assertStringEnumTypes(jobSchema, 'schemas/visual-job.json');
  const reviewSchemaPath = path.join(rootDir, 'schemas', 'visual-review.json');
  if (fs.existsSync(reviewSchemaPath)) {
    assertStringEnumTypes(JSON.parse(fs.readFileSync(reviewSchemaPath, 'utf8')), 'schemas/visual-review.json');
  }
  assert.deepEqual(
    [...jobSchema.$defs.visual_plan.properties.content_type.enum].sort(),
    [...CONTENT_TYPES].sort(),
    'schemas/visual-job.json content_type enum drifted from mode-selector.js',
  );
  assert.deepEqual(
    [...jobSchema.$defs.visual_plan.properties.argument_structure.enum].sort(),
    [...ARGUMENT_STRUCTURES].sort(),
    'schemas/visual-job.json argument_structure enum drifted from mode-selector.js',
  );
  for (const target of TARGET_MODES.keys()) {
    assert.ok(
      jobSchema.properties.publish_target.enum.includes(target),
      `schemas/visual-job.json publish_target is missing TARGET_MODES key "${target}"`,
    );
  }
  assert.deepEqual(
    [...jobSchema.properties.decision.properties.mode.enum].sort(),
    [...modeNames, 'mixed'].sort(),
    'schemas/visual-job.json decision.mode enum drifted from schema.js modes',
  );
  assert.deepEqual(
    [...jobSchema.properties.decision.properties.tone.enum].sort(),
    expectedTones,
    'schemas/visual-job.json decision.tone enum drifted from designs.js',
  );

  const editorialSchema = JSON.parse(fs.readFileSync(path.join(rootDir, 'schemas', 'editorial-image.json'), 'utf8'));
  assert.deepEqual([...editorialSchema.properties.aspect.enum].sort(), [...EDITORIAL_ASPECTS].sort(), 'editorial-image.json aspect enum drifted');
  assert.deepEqual([...editorialSchema.properties.use.enum].sort(), [...EDITORIAL_USES].sort(), 'editorial-image.json use enum drifted');
  assert.equal(editorialSchema.properties.cover_series?.const, 'paper-wilderness', 'editorial-image.json cover_series const drifted');

  const posterSchema = JSON.parse(fs.readFileSync(path.join(rootDir, 'schemas', 'poster.json'), 'utf8'));
  assert.deepEqual([posterSchema.properties.variant.const], [...POSTER_VARIANTS], 'poster.json variant drifted');
  assert.deepEqual(
    [...posterSchema.properties.cards.items.properties.body.items.properties.type.enum].sort(),
    [...POSTER_BODY_TYPES].sort(),
    'poster.json body item type enum drifted',
  );
  const bodyItems = posterSchema.properties.cards.items.properties.body.items;
  const declaredBodyProps = new Set(Object.keys(bodyItems.properties || {}));
  for (const branch of bodyItems.allOf || []) {
    for (const key of branch?.then?.propertyNames?.enum || []) {
      assert.ok(declaredBodyProps.has(key), `schemas/poster.json allOf propertyNames includes undeclared body property "${key}"`);
    }
  }

  const longSchema = JSON.parse(fs.readFileSync(path.join(rootDir, 'schemas', 'long.json'), 'utf8'));
  const longTypes = longSchema.properties.body.items.oneOf.map(branch => branch.properties.type.const).sort();
  assert.deepEqual(longTypes, [...LONG_BODY_TYPES].sort(), 'long.json body types drifted from schema.js');

  const whiteboardSchema = JSON.parse(fs.readFileSync(path.join(rootDir, 'schemas', 'whiteboard.json'), 'utf8'));
  const whiteboardTypes = whiteboardSchema.properties.steps.items.oneOf.map(branch => branch.properties.type.const).sort();
  assert.deepEqual(whiteboardTypes, [...WHITEBOARD_STEP_TYPES].sort(), 'whiteboard.json step types drifted from schema.js');
}

/**
 * Verify renderer seam discipline and offline isolation boundaries.
 */
export function verifyRendererBoundaries(rootDir = ROOT) {
  const cardJs = fs.readFileSync(path.join(rootDir, 'scripts', 'card.js'), 'utf8');
  assert.match(cardJs, /renderer\.renderAttempts/, 'scripts/card.js must delegate retry ladders to renderer.renderAttempts');
  assert.match(cardJs, /renderer\.isSalvageableError/, 'scripts/card.js must delegate retryability to renderer.isSalvageableError');
  const catchBlocks = cardJs.match(/catch\s*\([^)]*\)\s*\{[^}]*\}/g) || [];
  for (const block of catchBlocks) {
    if (block.includes('isSalvageableError')) {
      assert.doesNotMatch(block, /error\.message|content_fit|overflow/i, 'scripts/card.js must not inspect error.message for salvage decisions');
    }
  }

  const renderersDir = path.join(rootDir, 'scripts', 'renderers');
  for (const entry of fs.readdirSync(renderersDir)) {
    if (!/\.(?:js|mjs)$/.test(entry)) continue;
    const code = fs.readFileSync(path.join(renderersDir, entry), 'utf8');
    assert.doesNotMatch(
      code,
      /require\s*\(\s*['"](?:node:)?https?['"]\s*\)|from\s+['"](?:node:)?https?['"]|\bfetch\s*\(/,
      `Renderer ${entry} must remain offline (no HTTP/fetch access)`,
    );
    assert.doesNotMatch(
      code,
      /process\.env\.(?:[A-Z0-9_]*(?:API_KEY|TOKEN|SECRET)|WEREAD_|OPENAI_|ANTHROPIC_|GEMINI_)/,
      `Renderer ${entry} must not access provider credentials or auth env vars`,
    );
  }
}

/**
 * Verify agent-facing markdown docs and READMEs contain no broken relative repo links or retired bypass recipes.
 */
export function verifyDocIntegrity(rootDir = ROOT) {
  const docs = [];
  for (const top of ['AGENTS.md', 'SKILL.md', 'llms.txt', 'README.md', 'README.zh-CN.md', 'assets/cover-series/paper-wilderness/README.md']) {
    const abs = path.join(rootDir, top);
    if (fs.existsSync(abs)) docs.push(abs);
  }
  const refsDir = path.join(rootDir, 'references');
  if (fs.existsSync(refsDir)) {
    for (const name of fs.readdirSync(refsDir)) {
      if (name.endsWith('.md')) docs.push(path.join(refsDir, name));
    }
  }

  const linkRe = /(?:\[[^\]]+\]\(([^)#?\s]+)(?:#[^)\s]*)?\)|<a\b[^>]*\bhref="([^"#?\s]+)(?:#[^"\s]*)?"|`((?:references|schemas|scripts|assets|docs)\/[A-Za-z0-9._/-]+)`)/g;
  for (const docPath of docs) {
    const relDoc = path.relative(rootDir, docPath).replaceAll(path.sep, '/');
    const content = fs.readFileSync(docPath, 'utf8');

    if (relDoc === 'SKILL.md') {
      assert.doesNotMatch(content, /gpt-5\.6-terra|medium reasoning/, 'SKILL.md must not hard-code a host-specific model');
    }
    if (relDoc.startsWith('references/')) {
      assert.doesNotMatch(content, /node\s+assets\/capture4k\.js/, `${relDoc} contains banned direct capture4k.js delivery bypass`);
      assert.doesNotMatch(content, /否则使用(?:既有|现有)\s*motif\s*\/\s*Studio|uses the existing motif \/ Studio workflow/, `${relDoc} recommends retired cover_motif fallback`);
    }

    for (const match of content.matchAll(linkRe)) {
      const target = match[1] || match[2] || match[3];
      if (!target || /^(?:https?:|mailto:)/.test(target) || /[{<*>]/.test(target)) continue;
      const isRelativeLink = Boolean(match[1] || match[2]);
      const baseDir = isRelativeLink && !/^(?:references|schemas|scripts|assets|docs)\//.test(target)
        ? path.dirname(docPath)
        : rootDir;
      const resolved = path.resolve(baseDir, target);
      assert.ok(fs.existsSync(resolved), `${relDoc} links to missing local path "${target}"`);
    }
  }
}

function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'card-skill-lint-test-'));
  try {
    // 1. assertStringEnumTypes catches string enum missing type: string
    assert.throws(
      () => assertStringEnumTypes({ properties: { align: { enum: ['left', 'center'] } } }, 'test.json'),
      /without "type": "string"/,
    );
    assertStringEnumTypes({ properties: { schema_version: { enum: [1, 2, 3] } } }, 'test.json');
    assertStringEnumTypes({ propertyNames: { enum: ['type', 'path'] } }, 'test.json');

    // 2. verifyDocIntegrity catches broken links in README/SKILL and banned capture4k bypass
    const docRoot = path.join(tmp, 'docs-broken');
    fs.mkdirSync(path.join(docRoot, 'references'), { recursive: true });
    fs.writeFileSync(path.join(docRoot, 'README.md'), 'See [missing](references/missing.md)\n', 'utf8');
    assert.throws(() => verifyDocIntegrity(docRoot), /missing local path "references\/missing\.md"/);

    fs.writeFileSync(path.join(docRoot, 'README.md'), 'Clean readme\n', 'utf8');
    fs.writeFileSync(path.join(docRoot, 'references', 'mode-bad.md'), 'Run `node assets/capture4k.js out.html`\n', 'utf8');
    assert.throws(() => verifyDocIntegrity(docRoot), /banned direct capture4k\.js delivery bypass/);

    // 3. verifyMirrorParity catches stale mirror file
    const mirrorRoot = path.join(tmp, 'mirror-bad');
    fs.mkdirSync(path.join(mirrorRoot, 'plugins', 'card-skill', 'skills', 'card-skill'), { recursive: true });
    fs.writeFileSync(path.join(mirrorRoot, 'VERSION'), '0.22.0\n', 'utf8');
    fs.writeFileSync(path.join(mirrorRoot, 'plugins', 'card-skill', 'skills', 'card-skill', 'VERSION'), '0.21.0\n', 'utf8');
    assert.throws(() => verifyMirrorParity(mirrorRoot, ['VERSION']), /Packaged mirror differs/);

    console.log('Lint self-test passed.');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  if (process.argv.includes('--self-test')) {
    selfTest();
    return;
  }
  const mirroredCount = verifyMirrorParity(ROOT);
  verifyVersionAndManifests(ROOT);
  verifySchemaRuntimeParity(ROOT);
  verifyRendererBoundaries(ROOT);
  verifyDocIntegrity(ROOT);
  console.log(`Repo lint passed (${mirroredCount} mirrored files, versions, schemas, renderer boundaries, doc integrity).`);
}

const isEntry = process.argv[1]
  && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));

if (isEntry) {
  main();
}
