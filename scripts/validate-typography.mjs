#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const posterRenderer = require('./renderers/poster');
const longRenderer = require('./renderers/long');
const whiteboardRenderer = require('./renderers/whiteboard');
const studioRenderer = require('./renderers/studio-composition');

function runCheck(htmlPath, { width = 1080, height = 1440, fullpage = false } = {}) {
  const args = [
    path.join(ROOT, 'scripts', 'check-output.mjs'),
    '--html', htmlPath,
    '--width', String(width),
    '--height', String(height),
    '--skip-png',
    '--json',
  ];
  if (fullpage) args.push('--fullpage');
  const res = spawnSync(process.execPath, args, { encoding: 'utf8' });
  const report = res.stdout ? JSON.parse(res.stdout) : null;
  return { status: res.status, report, stderr: res.stderr };
}

function readVisualLines(page, selector) {
  return page.locator(selector).evaluateAll(elements => elements.map(el => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const chars = [];
    let node;
    while ((node = walker.nextNode())) {
      for (let i = 0; i < node.nodeValue.length; i += 1) {
        const ch = node.nodeValue[i];
        if (!ch || /[\r\n\t]/.test(ch)) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const rect = [...range.getClientRects()].find(r => r.width > 0 || r.height > 0);
        if (rect) chars.push({ ch, top: rect.top, left: rect.left });
      }
    }
    range.detach();
    const fontSize = parseFloat(getComputedStyle(el).fontSize) || 36;
    const tol = Math.max(3, fontSize * 0.18);
    const lines = [];
    for (const item of chars.sort((a, b) => a.top - b.top || a.left - b.left)) {
      let line = lines.find(c => Math.abs(c.top - item.top) <= tol);
      if (!line) {
        line = { top: item.top, chars: [] };
        lines.push(line);
      }
      line.chars.push(item);
      line.top = (line.top + item.top) / 2;
    }
    return lines
      .sort((a, b) => a.top - b.top)
      .map(line => line.chars.sort((a, b) => a.left - b.left).map(c => c.ch).join('').trim());
  }));
}

export async function verifyTypography() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'card-typography-'));
  const fontUrl = pathToFileURL(path.join(ROOT, 'assets', 'fonts', 'local-fonts.css')).href;
  let browser;

  try {
    const failWideBody = path.join(dir, 'fail-wide-body.html');
    fs.writeFileSync(failWideBody, `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
      @import url('${fontUrl}');
      * { box-sizing: border-box; }
      body { margin: 0; width: 1080px; height: 600px; padding: 60px; background: #f5f0e8; color: #2c2418; font-family: var(--font-body); }
      p { width: 714px; font-size: 38px; line-height: 1.55; margin: 0; text-wrap: wrap; }
    </style></head><body><p>许多模型交换证据，逐步收敛为稳定的判断。</p></body></html>`, 'utf8');
    const failWideCheck = runCheck(failWideBody, { width: 1080, height: 600 });
    assert.equal(failWideCheck.report?.pass, false, 'checker must reject full-width (>540px) CJK orphan line');
    assert.ok(failWideCheck.report.issues.some(i => i.code === 'text_line_break_bad'), 'expected text_line_break_bad for wide body orphan');

    const failShortLabel = path.join(dir, 'fail-short-label.html');
    fs.writeFileSync(failShortLabel, `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
      @import url('${fontUrl}');
      * { box-sizing: border-box; }
      body { margin: 0; width: 1080px; height: 600px; padding: 60px; background: #f5f0e8; color: #2c2418; font-family: var(--font-body); }
      .item { display: grid; grid-template-columns: 156px 1fr; gap: 20px; }
      .label { font-family: var(--font-label); font-size: 36px; line-height: 1.5; }
      p { font-size: 40px; line-height: 1.6; margin: 0; }
    </style></head><body><div class="item"><div class="label">从哪里开始</div><p>新皮层由大量相似的皮层柱组成，重复结构提示它们共享一种通用计算。</p></div></body></html>`, 'utf8');
    const failLabelCheck = runCheck(failShortLabel, { width: 1080, height: 600 });
    assert.equal(failLabelCheck.report?.pass, false, 'checker must reject <6-char label CJK orphan line');
    assert.ok(failLabelCheck.report.issues.some(i => i.code === 'text_line_break_bad'), 'expected text_line_break_bad for short label orphan');

    const passExplicit = path.join(dir, 'pass-explicit-break.html');
    fs.writeFileSync(passExplicit, `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
      @import url('${fontUrl}');
      * { box-sizing: border-box; }
      body { margin: 0; width: 1080px; height: 600px; padding: 60px; background: #f5f0e8; color: #2c2418; font-family: var(--font-body); }
      p { font-size: 40px; line-height: 1.6; margin: 0 0 24px; white-space: pre-line; }
      blockquote { margin: 0; padding-left: 24px; border-left: 3px solid #87463f; }
      blockquote p { font-family: var(--font-serif); }
    </style></head><body><p>显式换行测试\n末。</p><blockquote><p>引文显式断行<br>止。</p></blockquote></body></html>`, 'utf8');
    const passExplicitCheck = runCheck(passExplicit, { width: 1080, height: 600 });
    assert.equal(passExplicitCheck.report?.pass, true, `explicit line breaks triggered false positive: ${JSON.stringify(passExplicitCheck.report?.issues)}`);

    const posterJob = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/gallery/jobs/poster.json'), 'utf8'));
    const reportJob = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/gallery/jobs/reading-report.json'), 'utf8'));
    const notesJob = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/gallery/jobs/reading-notes.json'), 'utf8'));
    const longJob = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/gallery/jobs/long.json'), 'utf8'));
    const whiteboardJob = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/gallery/jobs/whiteboard.json'), 'utf8'));
    const fieldNotesFixture = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/fixtures/poster-field-notes.json'), 'utf8'));
    const infographA2a = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/fixtures/infograph-comparison-notes/a2a.json'), 'utf8'));
    const sketchnoteA2a = JSON.parse(fs.readFileSync(path.join(ROOT, 'evals/fixtures/sketchnote-wandering-notes/a2a.json'), 'utf8'));

    const posterDir = path.join(dir, 'poster'); fs.mkdirSync(posterDir);
    const reportDir = path.join(dir, 'report'); fs.mkdirSync(reportDir);
    const notesDir = path.join(dir, 'notes'); fs.mkdirSync(notesDir);
    const fieldDir = path.join(dir, 'field'); fs.mkdirSync(fieldDir);
    const stackedDir = path.join(dir, 'stacked'); fs.mkdirSync(stackedDir);

    const [posterOut] = posterRenderer.render(posterJob.outputs[0].render_contract, posterDir);
    const [reportOut] = posterRenderer.render(reportJob.outputs[0].render_contract, reportDir);
    const [notesOut] = posterRenderer.render(notesJob.outputs[0].render_contract, notesDir);
    const fieldOuts = posterRenderer.render(fieldNotesFixture, fieldDir);
    const [stackedOut] = posterRenderer.render({
      mode: 'poster',
      tone: 'warm',
      title: '较长标签上下布局验收',
      subtitle: '当同组最长标签超过六字时自动切换',
      cards: [{
        body: [{
          type: 'items',
          entries: [
            { label: '跨系统协作边界约定', text: '标签较长时改为上下排布，不挤占正文行宽，保持手机端可读。' },
            { label: 'API Rate Limit 规则', text: '中英混排按实宽估算，超过阈值同样切换为上下布局。' },
          ],
        }],
      }],
    }, stackedDir);

    const [mixed] = posterRenderer.render({
      mode: 'poster',
      title: '混排与手动断行',
      cards: [{ body: [{ type: 'items', entries: [
        { label: 'WWW测试', text: '响应时间 200 ms' },
        { label: 'WWWWWW', text: '200\nms' },
      ] }] }],
    }, dir);

    const longHtml = path.join(dir, 'long.html');
    const longOut = longRenderer.render(longJob.outputs[0].render_contract, longHtml);
    const wbHtml = path.join(dir, 'whiteboard.html');
    const wbOut = whiteboardRenderer.render(whiteboardJob.outputs[0].render_contract, wbHtml);
    const infoHtml = path.join(dir, 'infograph-a2a.html');
    const infoOut = studioRenderer.render(infographA2a.outputs[0].render_contract, infoHtml);
    const sketchHtml = path.join(dir, 'sketchnote-a2a.html');
    const sketchOut = studioRenderer.render(sketchnoteA2a.outputs[0].render_contract, sketchHtml);

    for (const [label, out] of [
      ['poster.json', posterOut],
      ['reading-report.json', reportOut],
      ['reading-notes.json', notesOut],
      ['poster-field-notes[0]', fieldOuts[0]],
      ['poster-field-notes[1]', fieldOuts[1]],
      ['poster-stacked', stackedOut],
      ['long.json', longOut],
      ['whiteboard.json', wbOut],
      ['infograph-a2a.json', infoOut],
      ['sketchnote-a2a.json', sketchOut],
    ]) {
      const check = runCheck(out.htmlPath, {
        width: out.captureWidth,
        height: out.captureHeight,
        fullpage: out.fullpage,
      });
      assert.equal(check.report?.pass, true, `${label} failed check-output: ${JSON.stringify(check.report?.issues)}`);
    }

    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1080, height: 1440 } });

    await page.goto(pathToFileURL(posterOut.htmlPath).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const posterBodyLines = await readVisualLines(page, '.item p:last-child');
    assert.equal(posterBodyLines.length, 3);
    assert.deepEqual(posterBodyLines[2], ['许多模型交换证据，', '逐步收敛为稳定的判断。']);

    await page.goto(pathToFileURL(reportOut.htmlPath).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const reportLabelLines = await readVisualLines(page, '.item .label');
    assert.deepEqual(reportLabelLines, [['从哪里开始'], ['中间发生什么'], ['最后如何判断']], `reading-report labels wrapped unexpectedly: ${JSON.stringify(reportLabelLines)}`);

    await page.goto(pathToFileURL(stackedOut.htmlPath).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const stackedLayout = await page.locator('.item-group').getAttribute('data-label-layout');
    assert.equal(stackedLayout, 'stacked');

    await page.goto(pathToFileURL(mixed.htmlPath).href);
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(await readVisualLines(page, '.item .label'), [['WWW测试'], ['WWWWWW']]);
    assert.deepEqual(await readVisualLines(page, '.item p'), [['响应时间 200 ms'], ['200', 'ms']]);
    assert.equal(await page.locator('.nowrap-unit').textContent(), '200 ms');
    const positions = await page.locator('.item p').evaluateAll(items => items.map(item => item.getBoundingClientRect().left));
    assert.equal(positions[0], positions[1]);

    await page.goto(pathToFileURL(longOut.htmlPath).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const longMetrics = await page.evaluate(() => {
      const p = document.querySelector('.body-content > p');
      const h2 = document.querySelector('h2');
      const note = document.querySelector('.layer-card.note-note');
      return {
        bodyFontSize: parseFloat(getComputedStyle(p).fontSize),
        h2BorderBottom: getComputedStyle(h2).borderBottomWidth,
        noteBorderTop: getComputedStyle(note).borderTopWidth,
      };
    });
    assert.ok(longMetrics.bodyFontSize >= 39 && longMetrics.bodyFontSize <= 42, `long body size out of 39-42px: ${longMetrics.bodyFontSize}`);
    assert.equal(longMetrics.h2BorderBottom, '0px', 'long h2 should not carry redundant bottom hairline');
    assert.equal(longMetrics.noteBorderTop, '0px', 'long note layer-card should not carry redundant top hairline');

    console.log('Typography regression tests passed: wide-body/short-label orphan detection, explicit-break exclusion, adaptive label layouts, poster/reading-report/reading-notes/long/whiteboard/infograph/sketchnote acceptance.');
  } finally {
    if (browser) await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await verifyTypography();
}
