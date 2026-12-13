const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { escapeHtml } = require('../lib/escape');
const { analyze } = require('../lib/personal-diagram');
const { getDesign, resolveDesignNameForInput } = require('../lib/designs');
const esc = text => escapeHtml(String(text || '')).replace(/\n/g, '<br>');
const fail = message => { throw new Error(`Personal diagram content_fit: ${message}; split the explanation or shorten only with permission to compress. Font size and content were preserved.`); };

function tensionEdgeText(g, a, b) {
  return g.rs.find(r => r.from === g.ns[a].id && r.to === g.ns[b].id)?.label || '';
}

function tensionHorizontal(g) {
  const [a, b, c] = g.order;
  const labels = [];
  const leftLabel = tensionEdgeText(g, a, c);
  const rightLabel = tensionEdgeText(g, b, c);
  if (leftLabel) labels.push({ text: leftLabel, x: 220, y: 174, w: 122, h: 46, align: 'center' });
  if (rightLabel) labels.push({ text: rightLabel, x: 630, y: 174, w: 122, h: 46, align: 'center' });
  return {
    name: 'tension-horizontal',
    boxes: [
      { i: a, x: 0, y: 125, w: 216, h: 210, vcenter: true },
      { i: c, x: 346, y: 115, w: 280, h: 230, role: 'target', vcenter: true },
      { i: b, x: 756, y: 125, w: 216, h: 210, vcenter: true },
    ],
    lines: [
      { points: [[224, 230], [336, 230]], arrow: true },
      { points: [[748, 230], [636, 230]], arrow: true },
    ],
    labels,
  };
}

function tensionConverge(g) {
  const [a, b, c] = g.order;
  const labels = [];
  const leftLabel = tensionEdgeText(g, a, c);
  const rightLabel = tensionEdgeText(g, b, c);
  if (leftLabel) labels.push({ text: leftLabel, x: 0, y: 192, w: 276, h: 46, align: 'right' });
  if (rightLabel) labels.push({ text: rightLabel, x: 696, y: 192, w: 276, h: 46, align: 'left' });
  return {
    name: 'tension-converge',
    boxes: [
      { i: a, x: 0, y: 6, w: 446, h: 156, vcenter: true },
      { i: b, x: 526, y: 6, w: 446, h: 156, vcenter: true },
      { i: c, x: 186, y: 266, w: 600, h: 190, role: 'target' },
    ],
    lines: [
      { points: [[250, 170], [360, 258]], arrow: true },
      { points: [[722, 170], [612, 258]], arrow: true },
    ],
    labels,
  };
}

function tensionStacked(g) {
  const [a, b, c] = g.order;
  const labels = [];
  const topLabel = tensionEdgeText(g, a, c);
  const bottomLabel = tensionEdgeText(g, b, c);
  if (topLabel) labels.push({ text: topLabel, x: 508, y: 112, w: 464, h: 42, align: 'left' });
  if (bottomLabel) labels.push({ text: bottomLabel, x: 508, y: 308, w: 464, h: 42, align: 'left' });
  return {
    name: 'tension-stacked',
    boxes: [
      { i: a, x: 0, y: 0, w: 972, h: 108, vcenter: true },
      { i: c, x: 0, y: 158, w: 972, h: 144, role: 'target', vcenter: true },
      { i: b, x: 0, y: 352, w: 972, h: 108, vcenter: true },
    ],
    lines: [
      { points: [[486, 112], [486, 152]], arrow: true },
      { points: [[486, 348], [486, 308]], arrow: true },
    ],
    labels,
  };
}

// Geometry is a contract-specific reservation, never an inferred topic template.
function candidates(g) {
  const { kind, ns, order, children, root } = g;
  if (kind === 'tension') {
    return [tensionHorizontal(g), tensionConverge(g), tensionStacked(g)];
  }
  const boxes = [], lines = [], labels = [];
  const box = (i,x,y,w,h=110) => boxes.push({i,x,y,w,h});
  const line = (points, arrow=false) => lines.push({points,arrow});
  const label = (text,x,y,w,h=46) => { if (text) labels.push({text,x,y,w,h}); };
  const edgeText = (a,b) => g.rs.find(r => r.from === ns[a].id && r.to === ns[b].id)?.label || '';
  const shared = g.rs[0]?.label;
  if (kind === 'exchange') {
    const [a,b,c] = order;
    box(a,0,45,235,175); box(b,737,45,235,175); box(c,0,300,972,135);
    label(edgeText(a,b),245,0,482,50); line([[245,65],[727,65]],true);
    label(edgeText(b,a),245,140,482,50); line([[727,205],[245,205]],true);
    label(edgeText(b,c),0,245,972,45); line([[0,295],[972,295]]);
  } else if (kind === 'convergence') {
    const src = order.slice(0,-1), rows = Math.ceil(src.length / 2), height = 322 / rows;
    src.forEach((i,k) => box(i,(k%2)*500,Math.floor(k/2)*height,472,height-6));
    label(shared,280,322,412); line([[16,338],[16,368],[956,368],[956,338]]);
    box(order.at(-1),0,384,972,72); boxes.at(-1).inline=true;
  } else if (kind === 'cycle') {
    const coords = order.length === 4 ? [[0,0],[652,0],[652,290],[0,290]] : [[0,0],[652,0],[326,290]];
    order.forEach((i,k) => box(i,...coords[k],320,135));
    line([[340,60],[632,60]],true);
    if (order.length === 4) {
      line([[812,145],[812,275]],true); line([[632,355],[340,355]],true); line([[160,275],[160,145]],true);
      label(edgeText(order[0],order[1]),335,0,302); label(edgeText(order[1],order[2]),490,185,300);
      label(edgeText(order[2],order[3]),335,390,302); label(edgeText(order[3],order[0]),180,185,300);
    } else {
      line([[812,145],[812,240],[486,240],[486,275]],true); line([[306,355],[160,355],[160,145]],true);
      label(edgeText(order[0],order[1]),335,0,302); label(edgeText(order[1],order[2]),490,175,300); label(edgeText(order[2],order[0]),180,185,300);
    }
  } else if (kind === 'timeline') {
    // The first candidate uses horizontal slots; measured overflow selects rows.
    if (ns.length <= 3) {
      const w = 972/ns.length;
      order.forEach((i,k) => box(i,k*w+8,75,w-16,250));
      line([[20,55],[952,55]]); order.forEach((_,k)=>line([[k*w+w/2,48],[k*w+w/2,63]])); label(shared,0,365,972);
    } else return [timelineRows(g)];
  } else {
    // Allocate every subtree its own horizontal interval. Deep long labels fail
    // rather than borrowing another subtree's space and obscuring parentage.
    const leaves = i => children[i].length ? children[i].reduce((n,c) => n+leaves(c),0) : 1;
    const depth = i => children[i].length ? 1+Math.max(...children[i].map(depth)) : 1;
    const levels = depth(root); if (levels > 4) fail('hierarchy exceeds four levels');
    const step = 400/levels;
    const place = (i,left,width,level) => {
      const y = level*step; box(i,left+8,y,width-16,step-26);
      let offset=left;
      for (const c of children[i]) {
        const cw = width*leaves(c)/leaves(i), cy=(level+1)*step;
        line([[left+width/2,y+step-20],[left+width/2,cy-10],[offset+cw/2,cy-10],[offset+cw/2,cy-2]]);
        place(c,offset,cw,level+1); offset+=cw;
      }
    }; place(root,0,972,0); label(shared,0,410,972);
  }
  const result = {boxes,lines,labels,name:kind};
  return kind === 'timeline' ? [result,timelineRows(g)] : [result];
}
function timelineRows(g) {
  const step=420/g.order.length;
  return {name:'timeline-vertical',boxes:g.order.map((i,k)=>({i,x:0,y:k*step,w:972,h:step-10,row:true})),lines:[{points:[[245,0],[245,410]]},...g.order.map((_,k)=>({points:[[238,k*step+22],[252,k*step+22]]}))],labels:g.rs[0]?.label?[{text:g.rs[0].label,x:0,y:420,w:972,h:40}]:[]};
}
function css(design) {
  const fonts=pathToFileURL(path.resolve(__dirname,'../../assets/fonts')).href;
  return `@import url('${fonts}/local-fonts.css');:root{--bg:${design.canvas};--surface-1:${design.surface1};--surface-2:${design.surface2};--accent:${design.accent};--ink:${design.ink};--ink-muted:${design.inkMuted};--hairline:${design.hairline}}*{box-sizing:border-box}html,body{margin:0;width:1080px;background:var(--bg);color:var(--ink);font-family:var(--font-body)}.page{width:1080px;height:720px;padding:36px 54px;position:relative}h1{font-family:var(--font-serif);font-size:46px;line-height:1.25;font-weight:400;margin:0;padding-left:20px;border-left:2px solid var(--accent)}.stage{position:absolute;left:54px;top:140px;width:972px;height:460px}.node{position:absolute;text-align:center}.node[data-role="target"]{background:var(--surface-1);border:1px solid var(--hairline);border-top:2px solid var(--accent);border-radius:6px;padding:14px 22px}.node h2{font-family:var(--font-serif);font-size:40px;line-height:1.25;font-weight:400;margin:0;white-space:pre-line;word-break:normal;overflow-wrap:normal}.node p{font-size:36px;line-height:1.28;margin:8px 0 0;color:var(--ink-muted);white-space:pre-line}.row{display:grid;grid-template-columns:220px 1fr;gap:48px;text-align:left;align-items:start}.row h2{text-align:right;color:var(--accent)}.row p{margin:0}.edge-label{position:absolute;font-family:var(--font-label);font-size:30px;line-height:1.3;text-align:center;white-space:pre-line;color:var(--ink-muted)}.qualification{position:absolute;left:54px;top:620px;width:972px;border-top:1px solid var(--hairline);padding-top:12px;font-size:36px;line-height:1.3;margin:0;color:var(--ink-muted)}svg{position:absolute;inset:0;width:972px;height:460px}.wire{fill:none;stroke:var(--ink-muted);stroke-width:2}.measure{position:static!important;margin-bottom:10px}.probe{display:inline-block;white-space:pre;font-size:36px;line-height:1.28}.probe.probe-title{font-family:var(--font-serif);font-size:40px;line-height:1.25}.probe.probe-edge{font-family:var(--font-label);font-size:30px;line-height:1.3}.probe.title{font-size:46px}.measure h1{width:972px}`;
}
function nodeHtml(n,b,measureId='') {
  const roleAttr = b.role ? ` data-role="${b.role}"` : '';
  const inlineStyle = b.inline ? 'display:flex;justify-content:center;gap:24px;align-items:baseline;' : '';
  const vcenterStyle = !measureId && b.vcenter ? `height:${b.h}px;display:flex;flex-direction:column;justify-content:center;` : '';
  return `<div class="node${b.row?' row':''}${measureId?' measure':''}"${roleAttr}${measureId?` data-measure-id="${measureId}"`:''} style="left:${b.x}px;top:${b.y}px;width:${b.w}px;${inlineStyle}${vcenterStyle}"><h2>${esc(n.label)}</h2>${n.note?`<p>${esc(n.note)}</p>`:''}</div>`;
}
function documentHtml(styles,body) { return `<!doctype html><html><head><meta charset="utf-8"><style>${styles}</style></head><body>${body}</body></html>`; }
function render(input,htmlPath,ctx = {}) {
  const g=analyze(input), plans=candidates(g), design=getDesign(resolveDesignNameForInput(input,'stripe')), styles=css(design)+'h1.measure{width:972px}';
  if (typeof ctx.measure !== 'function') fail('browser measurement adapter is required');
  const qualification=[input.sentence,input.subtitle,input.caption].filter(Boolean).join(' · ');
  const credit=[input.source,input.brand_name].filter(Boolean).join(' · ');
  const hasCredit=Boolean(credit||input.logo);
  let probes='<h1 class="measure" data-measure-id="heading">'+esc(input.formula)+'</h1><p class="qualification measure" data-measure-id="footer">'+esc(qualification)+'</p>';
  if(hasCredit) probes+=`<div class="measure" data-measure-id="credit" style="width:${input.logo?920:972}px;font-size:24px;line-height:1.3">${esc(credit)}</div>`;
  const tokens = text => String(text||'').match(/[A-Za-z0-9_]+|[^\s]/gu)||[];
  plans.forEach((p,k)=>{
    p.boxes.forEach((b,j)=>{
      probes+=nodeHtml(g.ns[b.i],b,`p${k}n${j}`);
      tokens(g.ns[b.i].label).forEach((t,z)=>{probes+=`<span class="probe probe-title" data-measure-id="p${k}n${j}w${z}">${esc(t)}</span>`;});
      tokens(g.ns[b.i].note).forEach((t,z)=>{probes+=`<span class="probe" data-measure-id="p${k}n${j}v${z}">${esc(t)}</span>`;});
    });
    p.labels.forEach((l,j)=>{
      probes+=`<div class="edge-label measure" style="width:${l.w}px;text-align:${l.align||'center'}" data-measure-id="p${k}e${j}">${esc(l.text)}</div>`;
      tokens(l.text).forEach((t,z)=>{probes+=`<span class="probe probe-edge" data-measure-id="p${k}e${j}w${z}">${esc(t)}</span>`;});
    });
  });
  const measurePath=htmlPath.replace(/\.html$/i,'')+'.measure.html';
  fs.writeFileSync(measurePath,documentHtml(styles,probes));
  const m=ctx.measure({htmlPath:measurePath,captureWidth:1080,captureHeight:720,fullpage:false});
  const height=(id,max)=>Number.isFinite(m?.[id]?.height)&&m[id].height<=max+0.5;
  if (!height('heading',90)||!height('footer',hasCredit?64:76)|| (hasCredit&&!height('credit',32))) fail('heading or qualification exceeds its reserved area');
  const chosen=plans.find((p,k)=>p.boxes.every((b,j)=>{
    const n=g.ns[b.i];
    const innerW=b.role==='target'?b.w-44:b.w;
    const widths=(text,prefix,limit)=>tokens(text).every((_,z)=>Number.isFinite(m?.[prefix+z]?.width)&&m[prefix+z].width<=limit);
    return height(`p${k}n${j}`,b.h)&&widths(n.label,`p${k}n${j}w`,b.row?220:innerW)&&widths(n.note,`p${k}n${j}v`,b.row?704:innerW);
  })&&p.labels.every((l,j)=>{
    const widths=(text,prefix,limit)=>tokens(text).every((_,z)=>Number.isFinite(m?.[prefix+z]?.width)&&m[prefix+z].width<=limit);
    return height(`p${k}e${j}`,l.h||46)&&widths(l.text,`p${k}e${j}w`,l.w);
  }));
  if (!chosen) fail('labels, notes or subtrees exceed the available width/height');
  const lines=chosen.lines.map(l=>`<polyline class="wire" points="${l.points.map(p=>p.join(',')).join(' ')}"${l.arrow?' marker-end="url(#tip)"':''}/>`).join('');
  const body=`<div class="page" data-card-mode="article-diagram" data-personal-layout="${g.kind}" data-personal-orientation="${chosen.name}"><h1>${esc(input.formula)}</h1><div class="stage"><svg aria-hidden="true" viewBox="0 0 972 460"><defs><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M1 1 L8 5 L1 9" fill="none" stroke="${design.inkMuted}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>${lines}</svg>${chosen.boxes.map(b=>nodeHtml(g.ns[b.i],b)).join('')}${chosen.labels.map(l=>`<div class="edge-label" style="left:${l.x}px;top:${l.y}px;width:${l.w}px;text-align:${l.align||'center'}">${esc(l.text)}</div>`).join('')}</div><p class="qualification">${esc(qualification)}</p>${hasCredit?`<footer class="colophon" style="position:absolute;left:54px;top:684px;width:972px;display:flex;gap:16px;align-items:center;font-size:24px;line-height:1.3">${input.logo?`<img style="height:28px;width:auto" alt="logo" src="${esc(pathToFileURL(path.resolve(input.logo)).href)}">`:""}<span>${esc(credit)}</span></footer>`:""}</div>`;
  fs.writeFileSync(htmlPath,documentHtml(styles,body));
  return {htmlPath,captureWidth:1080,captureHeight:720,fullpage:false};
}
module.exports={render,candidates};
