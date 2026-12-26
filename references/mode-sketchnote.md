# Sketchnote：漫游札记（wandering-notes）

契约定义见 `schemas/sketchnote.json`。属于 Studio 模式（需 `composition_required: true`、`content_html`、`custom_css`），renderer 自动注入 `assets/sketchnote-wandering-notes.css` 与 `assets/sketchnote_template.html`。

## 叙事与意象变化

- **内容先行**：开篇建立具体问题或处境，后续展现来源支持的认识转向，并保留转向后仍成立的边界。来源没有“失败经验”或固定站数时不得编造，也不禁止标题早早点明概念。
- **意象承担认知变化**：选可反复识别的物件，让它的状态/位置/围合变化直接对应理解变化（如保留未解决压力或未打开的门，不能粉饰为“问题已解决”）。若删去意象毫无损失或需大量文字标签才看得懂，应检查是否为无效装饰或改用 `article-diagram`。
- **节奏与留白**：依认识线索组织自然长度段落，不用等大网格切分摘要。不靠压小字号或隐藏条件缩短长度。

## 排版与断行（360px 审查）

- 共享 CSS 提供 `.head`、`.k`、`.scene`、`.pause`、`.demand`、`.quiet`、`.pivot`、`.question`、`.line`、`.ending`、`.open`、`.muted` 与短语/数字单位防断行 `.whole`/`.nowrap-unit`，并启用标题 `balance`、正文 `pretty`、中英混排 `text-autospace: normal`、等宽数字 `tabular-nums` 与行内代码 `0.85em` 视觉对齐。
- 中文默认自然换行；短问句不强插 `<br>`；长问句按完整分句断行而非机械按逗号折行；避免英文术语或谓语落成残短尾行；`.whole`/`.nowrap-unit` 仅用于实测放得下的短语或数字单位。绝对定位 SVG/插图须在父框预留空间并与每行文字实际矩形无交集，须查看全图及 360px / 320px 缩略图确认。
