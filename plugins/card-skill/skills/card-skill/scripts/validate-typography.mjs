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
const { validate } = require('./lib/schema');
const { KENNY_TONE_PALETTES } = require('./lib/designs');

function wcagContrastRatio(hex1, hex2) {
  const lum = hex => {
    const clean = hex.replace('#', '');
    const [r, g, b] = [0, 2, 4].map(offset => {
      const s = parseInt(clean.slice(offset, offset + 2), 16) / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [l1, l2] = [lum(hex1), lum(hex2)].sort((a, b) => b - a);
  return (l1 + 0.05) / (l2 + 0.05);
}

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

    const typographicDir = path.join(dir, 'typographic-reg'); fs.mkdirSync(typographicDir);
    const typographicOuts = posterRenderer.render({
      mode: 'poster',
      tone: 'warm',
      title: '排版细节回归检验',
      subtitle: '验证数字量词、专名保护、编号对齐与续卡接近性',
      cards: [
        {
          body: [{
            type: 'items',
            entries: [
              { label: '28 原型', text: '一次处理 3,000 个单元格后，再在 Google Flights 里核对 2.1 米间距的座位说明。' },
              { label: '31 文档', text: '200\nms' },
              { label: '33 离线', text: '编号前缀采用等宽字体，确保三行中文标签起点对齐。' },
            ],
          }],
        },
        {
          title: '续卡标题接近性',
          body: [{
            type: 'items',
            entries: [
              { label: '01 规则', text: '页眉到续卡标题的距离大于标题到首条内容的距离。' },
              { label: '02 校验', text: '同时保证正文与左栏维持同一条首行基线。' },
            ],
          }],
        },
      ],
    }, typographicDir);

    const coverHeroPath = path.join(ROOT, 'assets/cover-series/paper-wilderness/cooperation.png');
    const coverContract = {
      mode: 'poster',
      tone: 'warm',
      title: 'Google 2026 年度技巧',
      subtitle: '70 条官方技巧里筛出 22 条，可直接照抄入口与问法',
      cards: [
        {
          kind: 'cover',
          body: [
            { type: 'media', path: coverHeroPath, alt: '系列主视觉插图' },
            {
              type: 'items',
              entries: [
                { label: '02', text: '办公填表与邮件' },
                { label: '03', text: '文档网页联动' },
                { label: '04', text: '讲义自测建模' },
                { label: '05', text: '原型与本地模型' },
                { label: '06', text: '机票行程找店' },
                { label: '07-08', text: '账单改图防骗' },
              ],
            },
          ],
        },
        { title: '办公填表与邮件', body: [{ type: 'paragraph', text: '第二卡正文内容用于满足多卡系列约束。' }] },
        { title: '文档网页联动', body: [{ type: 'paragraph', text: '第三卡正文内容用于满足多卡系列约束。' }] },
      ],
    };
    assert.equal(validate(coverContract).valid, true, `valid cover contract rejected: ${JSON.stringify(validate(coverContract).errors)}`);
    assert.equal(validate({ ...coverContract, cards: coverContract.cards.slice(0, 2) }).valid, false, 'kind=cover must reject <3 cards');
    assert.equal(validate({ ...coverContract, subtitle: '' }).valid, false, 'kind=cover must reject empty subtitle');
    assert.equal(validate({
      ...coverContract,
      cards: [
        { body: [{ type: 'paragraph', text: '普通首卡' }] },
        { ...coverContract.cards[0] },
        coverContract.cards[2],
      ],
    }).valid, false, 'kind=cover must reject non-first card');
    assert.equal(validate({
      ...coverContract,
      cards: [
        { kind: 'intro', body: coverContract.cards[0].body },
        coverContract.cards[1],
        coverContract.cards[2],
      ],
    }).valid, false, 'unknown card.kind must be rejected');
    assert.equal(validate({
      ...coverContract,
      cards: [
        {
          kind: 'cover',
          body: [
            ...coverContract.cards[0].body,
            { type: 'paragraph', text: '不允许额外段落' },
          ],
        },
        coverContract.cards[1],
        coverContract.cards[2],
      ],
    }).valid, false, 'kind=cover must reject extra body element types');
    assert.equal(validate({
      ...coverContract,
      cards: [
        {
          kind: 'cover',
          body: [
            { type: 'media', path: coverHeroPath, alt: '系列主视觉插图' },
            { type: 'items', entries: [{ label: '02', text: '仅一条' }] },
          ],
        },
        coverContract.cards[1],
        coverContract.cards[2],
      ],
    }).valid, false, 'kind=cover must reject roadmap with <2 entries');
    assert.equal(validate({
      ...coverContract,
      cards: [
        {
          kind: 'cover',
          body: [
            { type: 'media', path: coverHeroPath, alt: '系列主视觉插图' },
            {
              type: 'items',
              entries: [
                { label: '02', text: '一' },
                { label: '03', text: '二' },
                { label: '04', text: '三' },
                { label: '05', text: '四' },
                { label: '06', text: '五' },
                { label: '07', text: '六' },
                { label: '08', text: '七' },
              ],
            },
          ],
        },
        coverContract.cards[1],
        coverContract.cards[2],
      ],
    }).valid, false, 'kind=cover must reject roadmap with >6 entries');

    const coverDir = path.join(dir, 'series-cover'); fs.mkdirSync(coverDir);
    const coverOuts = posterRenderer.render(coverContract, coverDir);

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
      ['poster-typographic[0]', typographicOuts[0]],
      ['poster-typographic[1]', typographicOuts[1]],
      ['poster-series-cover[0]', coverOuts[0]],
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

    const coverCheck = runCheck(coverOuts[0].htmlPath, {
      width: coverOuts[0].captureWidth,
      height: coverOuts[0].captureHeight,
      fullpage: coverOuts[0].fullpage,
    });
    assert.equal(coverCheck.report?.pass, true, `series cover failed check-output: ${JSON.stringify(coverCheck.report?.issues)}`);
    assert.deepEqual(coverCheck.report?.issues || [], [], `series cover must have 0 errors and 0 warnings: ${JSON.stringify(coverCheck.report?.issues)}`);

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
    const reportBodyLines = await readVisualLines(page, '.item p:last-child');
    for (const blockLines of reportBodyLines) {
      for (let i = 0; i < blockLines.length - 1; i += 1) {
        const boundary = `${blockLines[i].slice(-1)}${blockLines[i + 1].slice(0, 1)}`;
        assert.notEqual(boundary, '重复', `reading-report split word 重/复 across lines: ${JSON.stringify(blockLines)}`);
        assert.notEqual(boundary, '编织', `reading-report split word 编/织 across lines: ${JSON.stringify(blockLines)}`);
      }
    }

    await page.goto(pathToFileURL(typographicOuts[0].htmlPath).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const typoLines = await readVisualLines(page, '.item p:last-child');
    assert.ok(typoLines[0].some(line => line.includes('3,000 个')), `expected "3,000 个" unbroken on one line: ${JSON.stringify(typoLines[0])}`);
    assert.ok(typoLines[0].some(line => line.includes('2.1 米')), `expected "2.1 米" unbroken on one line: ${JSON.stringify(typoLines[0])}`);
    assert.ok(typoLines[0].some(line => line.replace(/\u00a0/g, ' ').includes('Google Flights')), `expected "Google Flights" unbroken on one line: ${JSON.stringify(typoLines[0])}`);
    assert.deepEqual(typoLines[1], ['200', 'ms'], `expected explicit newline in "200\\nms" preserved: ${JSON.stringify(typoLines[1])}`);
    const labelCjkSpread = await page.evaluate(() => {
      const labels = [...document.querySelectorAll('.field-notes .item .label .label-text')];
      const lefts = labels.map(el => el.getBoundingClientRect().left);
      return Math.max(...lefts) - Math.min(...lefts);
    });
    assert.ok(labelCjkSpread <= 0.5, `expected numbered label CJK start X spread <= 0.5px, got ${labelCjkSpread}`);

    await page.goto(pathToFileURL(typographicOuts[1].htmlPath).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const proximity = await page.evaluate(() => {
      const header = document.querySelector('.field-notes .header');
      const h2 = document.querySelector('.field-notes .reading-card-title');
      const item1 = document.querySelector('.field-notes .item-group .item p:last-child');
      return {
        headerToH2: h2.getBoundingClientRect().top - header.getBoundingClientRect().bottom,
        h2ToItem1: item1.getBoundingClientRect().top - h2.getBoundingClientRect().bottom,
      };
    });
    assert.ok(proximity.headerToH2 > proximity.h2ToItem1, `expected headerToH2 (${proximity.headerToH2}) > h2ToItem1 (${proximity.h2ToItem1})`);

    await page.goto(pathToFileURL(coverOuts[0].htmlPath).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const coverMetrics = await page.evaluate(() => {
      const h1 = document.querySelector('.series-cover-poster .title-area h1');
      const bodyContent = document.querySelector('.series-cover-poster .body-content');
      let lastContentBottom = 0;
      for (const el of bodyContent.querySelectorAll('*')) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          lastContentBottom = Math.max(lastContentBottom, rect.bottom);
        }
      }
      return {
        h1FontSize: parseFloat(getComputedStyle(h1).fontSize),
        lastContentBottom,
      };
    });
    assert.ok(coverMetrics.h1FontSize >= 72, `expected series cover h1 >= 72px, got ${coverMetrics.h1FontSize}`);
    assert.ok(coverMetrics.lastContentBottom <= 1364, `expected series cover lastContentBottom <= 1364px, got ${coverMetrics.lastContentBottom}`);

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

    for (const [label, out] of [
      ['poster.json', posterOut],
      ['reading-report.json', reportOut],
      ['reading-notes.json', notesOut],
    ]) {
      await page.goto(pathToFileURL(out.htmlPath).href, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const rhythm = await page.evaluate(() => {
        const card = document.querySelector('.card');
        const titleArea = card.querySelector('.title-area');
        const body = card.querySelector('.body-content');
        const lastTitleEl = titleArea?.lastElementChild;
        const firstBodyChild = body?.firstElementChild;
        const firstContentEl = firstBodyChild?.classList.contains('item-group')
          ? firstBodyChild.querySelector('.item p, .item .label')
          : firstBodyChild;
        const titleToBodyGap = lastTitleEl && firstContentEl
          ? firstContentEl.getBoundingClientRect().top - lastTitleEl.getBoundingClientRect().bottom
          : null;
        const items = [...card.querySelectorAll('.item-group .item')];
        let intraGap = null;
        if (items.length >= 2) {
          intraGap = items[1].querySelector('p:last-child').getBoundingClientRect().top
            - items[0].querySelector('p:last-child').getBoundingClientRect().bottom;
        } else {
          const quote = card.querySelector('.reading-quote');
          const thought = card.querySelector('.reading-thought');
          if (quote && thought) {
            intraGap = thought.getBoundingClientRect().top - quote.getBoundingClientRect().bottom;
          }
        }
        return {
          hasRhythm: card.classList.contains('field-notes-rhythm'),
          paddingTop: getComputedStyle(card).paddingTop,
          scrollHeight: card.scrollHeight,
          titleToBodyGap,
          intraGap,
        };
      });
      assert.equal(rhythm.hasRhythm, true, `${label} must carry field-notes-rhythm`);
      assert.equal(rhythm.paddingTop, '116px', `${label} field-notes-rhythm paddingTop drifted: ${rhythm.paddingTop}`);
      assert.ok(rhythm.scrollHeight <= 1441, `${label} overflowed 1440px: ${rhythm.scrollHeight}`);
      assert.ok(rhythm.titleToBodyGap > rhythm.intraGap, `${label} titleToBodyGap (${rhythm.titleToBodyGap}) must exceed intraGap (${rhythm.intraGap})`);
    }

    for (const [idx, out] of fieldOuts.entries()) {
      const html = fs.readFileSync(out.htmlPath, 'utf8');
      assert.doesNotMatch(html, /class="card[^">]*field-notes-rhythm/, `multi-card poster-field-notes[${idx}] must not carry field-notes-rhythm`);
    }

    const warmTone = KENNY_TONE_PALETTES.tone_warm;
    const reflectiveTone = KENNY_TONE_PALETTES.tone_reflective;
    assert.ok(wcagContrastRatio(warmTone.accent, warmTone.canvas) >= 5.5, 'tone_warm accent WCAG contrast must be >= 5.5');
    assert.ok(wcagContrastRatio(reflectiveTone.accent, reflectiveTone.canvas) >= 4.5, 'tone_reflective accent WCAG contrast must be >= 4.5');
    assert.ok(wcagContrastRatio(reflectiveTone.inkMuted, reflectiveTone.canvas) >= 4.5, 'tone_reflective inkMuted WCAG contrast must be >= 4.5');
    assert.ok(wcagContrastRatio(reflectiveTone.accent, reflectiveTone.inkMuted) >= 1.5, 'tone_reflective accent vs inkMuted luminance contrast must be >= 1.5');

    console.log('Typography regression tests passed: wide-body/short-label orphan detection, explicit-break exclusion, adaptive label layouts, sparse single-card rhythm, WCAG tone contrast, poster/reading-report/reading-notes/long/whiteboard/infograph/sketchnote acceptance.');
  } finally {
    if (browser) await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await verifyTypography();
}
