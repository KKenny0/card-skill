# Visual Review 审核准则

格式与分数计算规则见 `schemas/visual-review.json`（复制 receipt 的哈希字段与 `metaphor_required`；0–5 整数评分，均值 ×2 ≥ 8.0 且无 blocker 方为 `pass`）。候选已过 `check-output`，审核专注于机器无法判断的语义与构图质量。

## 先判意，后打分

1. **对照可见画面与来源意图**：对比来源、编辑意图、`render_contract` 与实际 PNG（含 360px/320px 缩图）。先确认所选模式实际渲染哪些字段，再判断内容是否缺失（例如 `article-diagram` 渲染 `formula`、`sentence` 与关系图，不渲染 `title`，缺失非渲染字段不是缺陷）。
2. **不可见不算交付**：保留在 hidden 字段或未渲染输入里的条件/例外不计入交付；把反例、被推翻初始观点或有条件判断改写成无条件肯定标题，属于 `meaning-loss` blocker，高风格分不可抵消。
3. **语义完整性 Blocker**：纯排版任务擅自改写文字（`unauthorized-edit`）、丢失改变判断的条件/否定/例外/不确定性（`meaning-loss`）、强加来源不支持的因果或数值关系（`unsupported-relation`）、缺少必要解释（`missing-explanation`）。
4. **阅读顺序与减法检查**：核对阅读起点、同级信息是否保持同等视觉权重，并追问“删掉这条线/框/底色/图片会损失什么信息？”。多卡序列一次只审当前 `artifact_index`，不把兄弟卡内容误报为本图缺失。
5. **封面系列专项**：Paper Wilderness 封面还须对照 `master.png` 与浅色最终合成背景（不只看透明预览），检查主体在 320px 下可辨、边缘无灰褐雾层、红标与地形视角保持系列一致。
