# CardBench 与评测规程

## 局部维护与版本发布门禁

- 改动行为、Schema、renderer 或技能指令后，运行 `npm run package-skill && npm run lint && npm test && npm run smoke && git diff --check` 并检查镜像 diff。
- `VERSION` 变更时，按作用域重建并核对画廊（`npm run gallery:update && npm run gallery:check`），然后重新打包。若维护者明确限定为单一模式发版（如仅 `long` / `infograph` / `comic`），可按对应 `--mode` 范围校验画廊并单独出具 scoped 报告，禁止宣称其余保留哈希的 PNG 也经过了重渲验证。
- 改视觉规则或调色板须人工检查真实 PNG：调色板改动需查四家默认 tone 加至少一个显式 `design`；`article-diagram` 需查全部六类布局、密集边界与淘汰路径报错。`npm test` 仅证明 L0 确定性契约，不涉及模型调用。

## 模型评测与证据口径

- `npm run eval:discovery` 探测单技能发现、参考按需加载与确认点判断，不证明多技能竞争或最终 PNG 质量；声明读取路径后须核对观测命令日志才算实读。
- `npm run eval:fresh`（L1，26 个规划病例）与 `npm run eval:cardbench`（L2-agent-critic，30 个含强制修订与真实 PNG Critic 的病例）采用 `prompt_profile: skill-routed-v1` 在隔离临时安装中运行，禁止与旧版 coached prompt 报告直接混比。
- **工作流与作用域约束**：`--list-cases` 为纯本地只读操作，无需委派或额外确认。模型评测须由独立低成本执行器**串行**跑病例与 Critic（不并行调用模型），局部 `--case` / `--from` 运行不可覆盖 `evals/cardbench-results.json`，部分中断报告不能冒充完整发版证据。
- **L1/L2/L3 诚实边界**：`L2-agent-critic` 永远不等于 `l2_maintainer_judgment`（须维护者看图）或 `l3_real_user_evidence`；未测指标保持 `null`。静态必现词只检查可见渲染字段（不含 CSS/注释/隐藏 DOM），`content-*` 回归必须人工对照原稿、条件否定、同级权重与公式前提，不可只看静态通过。
