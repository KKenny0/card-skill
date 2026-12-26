# Whiteboard：推演札记（reasoning-notes）

契约定义见 `schemas/whiteboard.json`。自然语言请求默认使用 `variant: "reasoning-notes"`（结构化输入，不接受 `content_html`/`custom_css`）。保留依据、反例、否定、例外与未知，不用颜色区分逻辑关系，不为了控高度缩字。

## 块布局选择（由来源关系决定，不按节点数猜测）

- `chain`：`stack`（常规递进）、`opposition`（期待与现实/原判断与反例，恰好 3 节点：左、关系词、右，不自动补因果箭头）、`turn`（认知转折）。
- `layers`：`columns`（1–3 栏并列分支）、`boundary`（恰好 2 栏：先内部，后共享边界/过程）。
- `annotation`：`note`（常规旁注）或 `exception`（仅确有跨步优先例外规则时使用）。
- `insight`：本图的有范围判断。所有文本均为纯文本（不写 HTML/Markdown 强调），有嵌套 `depth` 时须把父条件写进可见文字，不能只靠缩进暗示。

## 单图 vs 总览＋局部

- **默认单图**：关系能在一张内连续读完时保持单图，不因长条件或三分支机械拆分。用户指定单张且确实装不下时报告冲突，不静默拆分。
- **何时拆图（`note_page`）**：当共享例外覆盖多阶段、存在跨层回跳或主要用于按问题选路查阅时，拆为同一 Visual Job 内的多个 whiteboard outputs（恰好 1 张 `overview` + 若干 `detail`）。按“能否独立回答一个问题”而非像素高度拆分。
- **可读性边界**：`overview` 只负责选路与异常优先级，不重复局部细节；`detail` 须自包含入口、停止条件与恢复出口，不把不存在的编号写进正文。共享样式启用标题 `balance`、正文 `pretty`、中英混排 `text-autospace: normal`、等宽数字 `tabular-nums` 与行内代码 `0.85em` 视觉对齐；审核须在 360px / 320px 宽度下核对跨页跳转、行长与实际 PNG。
