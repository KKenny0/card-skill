# Editorial image & Paper Wilderness 封面

契约定义见 `schemas/editorial-image.json`。`tone`/`design` 仅改颜色，不改几何与版式；不自动署名或填充水印。

## Cover：Paper Wilderness（唯一封面系列）

- 所有封面请求（含省略 `use`）统一采用 `use: "cover"`、`cover_series: "paper-wilderness"`、`aspect: "wechat-cover"` 与 `cover_art: { path, alt }`。其他画幅当前不支持，需明确说明边界（不可裁宽图冒充方版）。不与 `cover_motif`、`content_html`、`composition_required: true` 混用。
- **从内容到意象**：先读正文提炼当前主要证据支持的关系，再定意象并保留限制条件（只有标题时须声明仅作标题探索，不脑补正文观点）。保持纸质地形切片、浅俯视角、前景纸层与前左侧单个红色路标；改变内部主体、动作与关系，避免把所有关系机械画成桥或强制小人走山路。`assets/cover-series/paper-wilderness/` 内的 `master.png` 仅作中性参考母版，不可直接当作新封面交付。
- **素材获取与生图**：优先采用用户提供的合适插画；否则调用当前宿主实际可用的生图工具，以 `master.png` 为主参考（最多附一张系列样例指导笔触，不连续编辑旧封面成品），请求透明背景静态本地 PNG。无可用插画或生图能力时停止生产，不回退到 `cover_motif` 或自由构图。
- **生成提示模板**：固定部分如下，附加本篇有依据的「主题场景」与「避免误读」两段（规划文字不得进入画面）：
  > Preserve the reference's paper terrain carrier, shallow elevated perspective, front paper strata and single red marker at front left. Change only the interior scene to express the supplied article relationship. Use clean warm ivory paper, restrained graphite contours and red only on the marker. Keep a readable dominant subject at thumbnail size. No typography, logo, invented facts or documentary reconstruction. Remove decorative scratches, tangled fibers and dense grain. Outside the island must be genuinely transparent: no gray/brown haze, halo, backdrop or drop shadow. Keep the top 8% and four 2% corner squares empty and transparent. Keep any meaningful fog inside the island. Do not copy the example's topic into a different article.
- **验收要点**：在浅色实际底色与 320px 缩略图下人工复核（不能只看透明底工具预览），确认主体与红标可辨、边缘无灰褐雾层或杂线、纸层视角一致，且标题未缩到不可读。

## 正文隐喻与配图（in-article / metaphor）

- `use: "in-article"`（默认 `body-3-2`）或 `"metaphor"`（默认 `blog-hero`）须启用 `composition_required: true` 并提供非空 `content_html` 与 `custom_css`。需要精确箭头与节点关系的解释图应改走 `article-diagram`。
- 编写前先读 [taste](taste.md)。捕获画布 CSS 像素下主解释正文 ≥ 36px，次要标注 ≥ 24px；承载主旨的 caption 视为正文处理，通过预留空间而非缩字适配。
