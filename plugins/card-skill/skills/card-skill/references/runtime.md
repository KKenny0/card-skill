# 安装与运行时维护

- **安装完整性**：完整安装目录须包含 `scripts/card.js`、`scripts/check-output.mjs`、`assets/`、`schemas/`、`references/`。禁止仅安装裸 `SKILL.md`；缺失时按宿主方式重装完整包（Codex: `codex plugin marketplace add KKenny0/card-skill && codex plugin add card-skill@card-skill`；Claude: `claude plugin marketplace add KKenny0/card-skill && claude plugin install card-skill@card-skill`；通用: `npx skills add KKenny0/card-skill/plugins/card-skill/skills/card-skill -a codex -g -y`）。
- **依赖修复**：运行前检查依赖缺失时，在技能目录执行 `node scripts/setup-runtime.mjs && node scripts/setup-runtime.mjs --check` 后重试（不计入一次内容/视觉修订预算）；报告安装失败而不旁路输出检查。
- **更新检查与自动更新**：CLI 内部已做更新防抖，不要在每次渲染前手动重复检查；仅在预览尚未触发 CLI 时跑一次 `node scripts/check-update.mjs` 并转达提示。在 Visual Review 与本地交付完成后再运行 `node scripts/check-update.mjs --auto-update`（Claude Code 走其原生 `claude plugin update`），不在任务中途切换安装版本。可用 `CARD_SKILL_DISABLE_UPDATE_CHECK=1` 或 `CARD_SKILL_DISABLE_AUTO_UPDATE=1` 关闭。
