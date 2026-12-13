# 开源工具与仓库路由适配器

用于将开源仓库、Release、README、命令行文档、界面截图或基准测试转为 PNG 卡片；仅分析代码或改写 README 不触发本技能。先读 [source-material](source-material.md)。

## 1. 原型识别与口吻

| 原型 | 典型结构角色 | 默认口吻 |
|---|---|---|
| `launch` | judgment → evidence → capability → case（需 ≥3 类强现时证据才用 4 卡） | `editorial` |
| `cli` | problem/input → command/control → output/use | `documentary` |
| `ui-product` | scenario → interface-proof → workflow → result | `editorial` / `documentary` |
| `library-api` | contract → minimal-example → integration-boundary | `documentary` |
| `research-benchmark` | claim → data → caveat | `documentary` |
| `infra-system` | boundary → components → operational-consequence | `documentary` |

CLI / 库 / 基础设施默认用纪录片口吻（说清输入、命令、输出、适用边界），不用空洞口号掩盖缺失证据。Landing hero 图不能替代能力证明；star 数、性能与版本声明须有当前主证据。

## 2. 自适应卡数与证据过滤

- **按独立当前主证据职责决定张数**：1 个职责 → 1 张；2 → 2 张；3 → 3 张；≥ 4 → 至多 4 张。不同时叠发“单卡+总览+系列”，不重复同一结论/截图凑数；用户指定张数但证据不足时，交付不重复上限并报告缺口。
- **时效复核**：核对可见产品名与当前官方文档一致，淘汰旧名/历史过期截图（如保留在 `source_units` 中须标为 `stale`/`unusable` 并写原因，禁止被任何 artifact 或 card 引用）。命令须逐字保留包名、参数与版本限定符。

## 3. Poster 规划建议

- 多卡系列放进一个 `poster` output，共用编号与骨架；每张卡的标题作精炼短标签，完整陈述放入正文。
- 界面/输出截图可用 `poster` `media`；可执行命令优先使用原生 `command` 块（也可配合 `data_row`/`paragraph` 交代参数说明）而不用装饰性终端截图；2–5 步短流程优先用原生 `process` 块。
- 保持 Quiet Paper 基底，仅借用克制的当前来源色调/节奏线索，禁止克隆其他技能模板或 CSS。
