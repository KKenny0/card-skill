# Codex 对话预览

Codex 对话预览是渲染前的决策面（仅用于支持对话内交互卡片的 Codex 桌面环境），不是第 10 个 mode，也不替代 schema、renderer、截图、`check-output` 与 PNG 审核链。

## 触发与降级

- 仅在用户明确说“给几个方向”“先选风格”“换一批”或“先别出图”时启用；普通出图直接选最强方向渲染。存在多个合理方案本身不触发等待。
- CLI、IDE、其他宿主或预览失败时，复用同一份 `Card Decision Brief.candidates` 输出文字列表（含 `label`、`why`、`risk`），不得因为预览不可用而取消用户显式要求的等待确认。

## 交互与回传契约

- 先构建仅含当前任务必要信息的 `Card Decision Brief`（`content_anchor`、`publish_task`、`route`、2–3 个带唯一 `id` 的候选——或服从用户 2–5 个要求）。每个候选含自然语言 `label`、可渲染字段、一句 `why`、一句 `risk` 与规范化 `render_contract`。
- 采用“轻量选择器 + 单一主预览 + 选中详情 + 单一确认动作”结构：首屏默认选中第 1 项并立即可读主预览（不自动出图）；选择器只放短标签且支持换行/键盘操作，禁止把多行说明放进 `.btn`/`.btn-block` 或并排放置 3 个富文本卡片；主题感知主预览使用宿主 CSS 变量（320–736px 始终单一全宽主预览）。预览内严禁 `fetch`/XHR/WebSocket。
- 若主预览画出了默认 scaffold 不具备的对象/关系（或 `use` 为 `in-article`/`metaphor`），对应 `render_contract` 必须写入 `composition_required: true`；主流程拿到后生成 `content_html` 与 `custom_css` 再渲染，禁止删改此标记退回通用图形。
- 用户确认后通过 `await window.openai.sendFollowUpMessage({ prompt, title })` 回传精简后的选择并进入 Visual Job v3 候选链（或使用“回复：用 2”纯文字降级）；预览线程文件不写入 `card-skill` 仓库，也不展示账号凭证、书籍 ID 或无关品牌占位。
