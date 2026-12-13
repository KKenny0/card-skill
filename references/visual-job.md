# Visual Job v3 合同指南

完整字段与版本规则见 `schemas/visual-job.json` 与 `scripts/lib/visual-job.js`；本指南只说明易错的语义约束。新自然语言任务统一使用 `schema_version: 3`。

## 最小 V3 骨架

```json
{
  "schema_version": 3,
  "job_id": "tool-cli-route",
  "publish_target": "social-series",
  "source": { "kind": "normalized-adapter", "language": "en" },
  "source_units": [
    { "id": "input", "excerpt": "Repository files are the input.", "evidence": { "kind": "claim", "strength": "primary", "freshness": "current" } },
    { "id": "command", "excerpt": "npx example-tool@latest", "evidence": { "kind": "command", "strength": "primary", "freshness": "current" } },
    { "id": "output", "excerpt": "One inspectable artifact is produced.", "evidence": { "kind": "output", "strength": "primary", "freshness": "current" } }
  ],
  "decision": {
    "mode": "poster",
    "tier": "stable",
    "tone": "technical",
    "selection_source": "taxonomy",
    "reason": "Three independent evidence units form one CLI task-flow series."
  },
  "outputs": [{
    "id": "cli-series",
    "artifacts": [
      { "artifact_index": 1, "id": "input-card", "basename": "tool-1.png", "role": "problem", "source_unit_ids": ["input"], "transformation": "compress", "visual_plan": { "core_message": "Start with repository files.", "content_type": "mechanism", "argument_structure": "sequence", "visual_metaphor": null, "layout_strategy": "input-led documentary card", "visual_hierarchy": ["input proof", "scope"], "avoid_patterns": ["generic hero", "invented metric"] } },
      { "artifact_index": 2, "id": "command-card", "basename": "tool-2.png", "role": "command", "source_unit_ids": ["command"], "transformation": "preserve", "visual_plan": { "core_message": "Run the documented command.", "content_type": "mechanism", "argument_structure": "sequence", "visual_metaphor": null, "layout_strategy": "command-led documentary card", "visual_hierarchy": ["exact command", "control"], "avoid_patterns": ["rewritten command", "terminal decoration"] } },
      { "artifact_index": 3, "id": "output-card", "basename": "tool-3.png", "role": "output", "source_unit_ids": ["output"], "transformation": "compress", "visual_plan": { "core_message": "Inspect the generated artifact.", "content_type": "mechanism", "argument_structure": "sequence", "visual_metaphor": null, "layout_strategy": "output-led documentary card", "visual_hierarchy": ["output proof", "use"], "avoid_patterns": ["stale screenshot", "testimonial"] } }
    ],
    "render_contract": {
      "mode": "poster", "tone": "technical", "title": "From repository to artifact",
      "cards": [
        { "body": [{ "type": "heading", "text": "Known input" }] },
        { "body": [{ "type": "heading", "text": "Exact command" }, { "type": "paragraph", "text": "npx example-tool@latest" }] },
        { "body": [{ "type": "heading", "text": "Inspectable output" }] }
      ]
    }
  }]
}
```

## 关键约束（容易做错的点）

- **`outputs[]` 与 `artifacts[]` 分工**：仅当单个 `render_contract` 实际产生多张图（如多卡 `poster`）时共用一个 output；不同画幅或不同 mode 必须拆为独立 output，且每个 output 内的 `artifact_index` 从 1 重新计数。
- **独立主证据**：每个 artifact 须引用至少一个 `primary` + `current` 且未被其他 artifact 占用的证据（去重基于媒体 SHA-256 或规范化文本，改 ID 或拆同一张图不能凭空造证据）。`stale`/`unknown`/`unusable` 只能留在 `source_units` 中说明拒绝理由，禁止被 artifact 引用。
- **封面与 `cover_art`**：封面插画是概念视觉资源而非来源证据，保持文章事实留在 `source_units`。`cover_art` 无可用素材或生图能力时直接停止，不回退到已退休的 `cover_motif` 或方版适配。
- **禁止泄露内部标签**：可见画面文本必须表达内容本身，不得把 `BLOG HERO`、mode 名或 `visual_plan` 词汇写进卡片可见区域（除非原文固有）。
- **严格走候选发布链**：v2/v3 只通过 `render-job.mjs --candidate` 渲染，人工查看 PNG 并写入 `.review.json` 后通过 `publish-reviewed-job.mjs --expected-candidate-sha256` 本地发布；不得对 v2/v3 使用 `--allow-legacy-v1`。
