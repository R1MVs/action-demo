# GitHub CI 镜像设计

## 目标

在保留 GitCode 为主仓和协作真相源的前提下，使用 GitHub 镜像仓运行 GitHub Actions。开发分支通过一条 Git 命令推送到两端，并以相同 commit SHA 绑定 GitCode PR 与 GitHub CI 证据。

## 仓库职责

| 平台 | 仓库 | 职责 |
|------|------|------|
| GitCode | `m0_56712298/action-demo` | 主仓；代码、PR、评审和合并的真相源 |
| GitHub | `R1MVs/action-demo` | CI 镜像；GitHub PR 仅用于触发和展示 CI |

GitHub 的 PR、Issue、仓库设置和 Secrets 不回写 GitCode。GitHub CI 通过不代表 GitHub PR 可以独立合并；最终合并仍发生在 GitCode。

## Git 远端与单命令双推

本地保留两个用途明确的远端：

- `origin`：从 GitCode fetch，并可单独推送 GitCode。
- `github`：从 GitHub fetch，并可单独推送 GitHub。
- `publish`：fetch URL 指向 GitCode，同时配置 GitCode 和 GitHub 两个 `pushurl`。

日常发布当前分支使用：

```bash
git push publish <branch>
```

Git 会依次向两个 `pushurl` 推送，因此该操作不是原子事务。如果第一端成功、第二端失败，命令返回失败，流程暂停；修复认证或网络问题后再次执行相同命令即可收敛。

`publish` 只同步显式推送的 refs。它不自动同步所有分支和 tag，也不使用可能传播删除操作的 `git push --mirror`。tag 必须显式推送。

## 一致性校验

双推成功后，以本地 HEAD 和两个远端 branch SHA 为准进行校验：

```text
local HEAD
   ├── GitCode refs/heads/<branch>
   └── GitHub  refs/heads/<branch>
```

三者 SHA 必须完全相同。任一远端缺少分支或 SHA 不一致时，不创建 CI 证据，也不进入自检完成状态。

## GitHub Actions

标准 workflow 位于 `.github/workflows/ci.yml`，监听目标为 `main` 的 `pull_request`，并保留 `workflow_dispatch` 供诊断使用。日常 CI 使用最小权限 `contents: read`。

`test` Job 在 `ubuntu-latest` 上依次执行：

1. `actions/checkout`
2. `actions/setup-node`，Node.js 20 和 npm cache
3. `npm ci`
4. `npm test`

现有 `.gitcode/workflows/ci.yml` 保留为 GitCode Actions 实验记录，但在当前个人仓未获 Actions 能力时，不作为质量门禁证据。

## 触发流程

```text
本地测试通过
  -> git push publish <branch>
  -> 校验两端 branch SHA
  -> 创建/更新 GitCode PR（评审与合并）
  -> 创建/更新 GitHub PR（仅触发 CI）
  -> gh run watch / gh pr checks
  -> 将 run URL、SHA、Job 状态和结论纳入 GitCode PR 自检
```

GitHub 仓首次创建时，先用当前 GitCode `main` 初始化 GitHub `main`，再从功能分支通过 GitHub PR 引入 workflow，以验证 `pull_request` 触发路径。

## CI 证据

最小证据包含：

- GitCode PR URL 或编号
- 两端一致的 head commit SHA
- GitHub Actions run ID 和 URL
- `test` Job 状态
- 最终结论 `success` 或 `failure`
- 失败时的根因和修复记录

CI 仍在运行或结论失败时，不得宣称开发完成。GitHub Actions 不替代本地 `npm ci`、`npm test` 和人工评审。

## 失败恢复

- 双推部分失败：重新执行 `git push publish <branch>`，再校验 SHA。
- GitHub PR 未触发：确认 workflow 位于 PR head、目标分支为 `main`，并用 `gh pr checks` 查询。
- CI 失败：使用 `gh run view <run-id> --log-failed` 获取日志，本地复现并修复，再次双推。
- GitHub 不可达：记录具体错误，CI 证据缺失期间不得进入自检完成状态。

## 验收标准

1. GitHub 存在公开仓库 `R1MVs/action-demo`，默认分支为 `main`。
2. `origin`、`github` 和 `publish` 的职责与配置符合本设计。
3. 一条 `git push publish <branch>` 将同一 commit 推到 GitCode 和 GitHub。
4. 两端远端 branch SHA 与本地 HEAD 完全一致。
5. GitHub PR 自动触发 `.github/workflows/ci.yml`。
6. Actions Run 成功，日志显示 `npm ci` 和全部测试通过。
7. README 说明双推、SHA 校验、CI 监控与平台职责边界。
