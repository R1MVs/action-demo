# GitHub CI Mirror Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 GitCode `action-demo` 同步到公开 GitHub 镜像仓，并通过一条 push 命令向两端发布同一 commit，由 GitHub PR 自动触发 Node.js CI。

**Architecture:** GitCode `origin` 是代码、PR 和合并真相源，GitHub `github` 只承载 CI。聚合远端 `publish` 配置两个 `pushurl`，一条命令依次推送两端；远端 SHA 一致后，GitHub PR 触发 Actions，运行结果作为 GitCode PR 的自检证据。

**Tech Stack:** Git、GitCode CLI、GitHub CLI、GitHub Actions、Node.js 20、npm、`node:test`

---

## 文件结构

- `.github/workflows/ci.yml`：定义 GitHub PR 的 Node.js CI。
- `.gitcode/workflows/ci.yml`：保留现有 GitCode Actions 实验配置，不作为当前 CI 门禁。
- `README.md`：说明双平台职责、单命令双推、SHA 校验和 CI 查看方式。
- `docs/superpowers/specs/2026-07-17-github-ci-mirror-design.md`：已确认的设计基线。
- `docs/superpowers/plans/2026-07-17-github-ci-mirror.md`：本实施计划。

### Task 1: 创建 GitHub 镜像并配置聚合远端

**Files:**
- Verify: `.git/config`

- [ ] **Step 1: 创建空的公开 GitHub 仓库**

```bash
gh repo create R1MVs/action-demo \
  --public \
  --description "GitCode 主仓的 GitHub Actions CI 镜像" \
  --disable-issues \
  --disable-wiki
```

Expected: 输出 `https://github.com/R1MVs/action-demo`，仓库可见性为 `PUBLIC`。

- [ ] **Step 2: 添加独立 GitHub 远端**

```bash
git remote add github https://github.com/R1MVs/action-demo.git
```

Expected: `git remote get-url github` 输出 GitHub 仓库 URL。

- [ ] **Step 3: 添加带两个 push URL 的聚合远端**

```bash
git remote add publish https://gitcode.com/m0_56712298/action-demo.git
git remote set-url --add --push publish https://gitcode.com/m0_56712298/action-demo.git
git remote set-url --add --push publish https://github.com/R1MVs/action-demo.git
```

Expected: `git remote get-url --all --push publish` 依次输出 GitCode 和 GitHub URL。

- [ ] **Step 4: 用一条命令初始化两端 main**

```bash
git push publish main
```

Expected: GitCode `main` 和 GitHub `main` 都指向本地 `main`。

- [ ] **Step 5: 校验 main 的三个 SHA**

```bash
LOCAL_SHA=$(git rev-parse main)
GITCODE_SHA=$(git ls-remote origin refs/heads/main | awk '{print $1}')
GITHUB_SHA=$(git ls-remote github refs/heads/main | awk '{print $1}')
test "$LOCAL_SHA" = "$GITCODE_SHA"
test "$LOCAL_SHA" = "$GITHUB_SHA"
```

Expected: 两个 `test` 均以状态码 0 结束。

### Task 2: 添加 GitHub Actions Workflow

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: 从同步后的 main 创建 CI 分支**

```bash
git switch -c ci/github-actions
```

Expected: 当前分支为 `ci/github-actions`。

- [ ] **Step 2: 创建最小权限的 PR Workflow**

创建 `.github/workflows/ci.yml`：

```yaml
name: GitHub CI

on:
  pull_request:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: 检出仓库代码
        uses: actions/checkout@v7
      - name: 配置 Node.js
        uses: actions/setup-node@v7
        with:
          node-version: "20"
          cache: npm
      - name: 安装依赖
        run: npm ci
      - name: 运行测试
        run: npm test
```

- [ ] **Step 3: 检查 Workflow 基本结构**

```bash
rg -n 'pull_request|contents: read|actions/checkout@v7|actions/setup-node@v7|npm ci|npm test' .github/workflows/ci.yml
git diff --check
```

Expected: 六项关键配置均出现，`git diff --check` 无输出。

### Task 3: 更新双平台使用说明

**Files:**
- Modify: `README.md`

- [ ] **Step 1: 将 README 更新为以下完整内容**

```markdown
# action-demo

一个最小的 Node.js CI 演示。GitCode 是代码、PR 和合并的主仓，GitHub 镜像仓负责运行 GitHub Actions。

## 本地运行

\`\`\`bash
npm ci
npm test
\`\`\`

示例代码位于 \`src/add.js\`，测试位于 \`tests/add.test.js\`，使用 Node.js 内置的 \`node:test\`。

## 仓库职责

- GitCode：\`m0_56712298/action-demo\`，主仓和 PR 真相源。
- GitHub：\`R1MVs/action-demo\`，CI 镜像。
- \`.gitcode/workflows/ci.yml\`：GitCode Actions 实验配置；当前不作为 CI 门禁。
- \`.github/workflows/ci.yml\`：实际运行的 GitHub Actions CI。

## 同时推送两端

\`publish\` 远端包含 GitCode 和 GitHub 两个 push URL。推送当前分支：

\`\`\`bash
git push publish "$(git branch --show-current)"
\`\`\`

该命令依次推送两端，不是原子事务。任一端失败时重新执行，并在进入 CI 前确认两端 SHA 一致：

\`\`\`bash
BRANCH=$(git branch --show-current)
LOCAL_SHA=$(git rev-parse HEAD)
GITCODE_SHA=$(git ls-remote origin "refs/heads/$BRANCH" | awk '{print $1}')
GITHUB_SHA=$(git ls-remote github "refs/heads/$BRANCH" | awk '{print $1}')
test "$LOCAL_SHA" = "$GITCODE_SHA"
test "$LOCAL_SHA" = "$GITHUB_SHA"
\`\`\`

这只同步显式推送的 Git refs，不同步 PR、Issue、设置或 Secrets，也不使用 \`git push --mirror\`。

## CI 流程

向 GitCode \`main\` 提交 PR，同时在 GitHub 创建同源分支到 \`main\` 的 PR。GitHub PR 自动执行：

\`\`\`text
pull_request
  -> actions/checkout@v7
  -> actions/setup-node@v7 (Node.js 20)
  -> npm ci
  -> npm test
\`\`\`

查看并等待 CI：

\`\`\`bash
gh pr checks --repo R1MVs/action-demo --watch
gh run list --repo R1MVs/action-demo --branch "$(git branch --show-current)" --limit 1
\`\`\`

CI 证据至少包含 GitCode PR、两端一致的 commit SHA、GitHub run URL、Job 状态和最终结论。CI 运行中或失败时不得标记自检完成。
```

- [ ] **Step 2: 校验文档命令与实际远端配置一致**

```bash
rg -n 'publish|git ls-remote|R1MVs/action-demo|gh pr checks|不得标记自检完成' README.md
git remote get-url --all --push publish
```

Expected: README 包含双推、SHA 校验和 CI 门禁说明；远端输出两个 push URL。

### Task 4: 本地验证、提交并双推功能分支

**Files:**
- Test: `package-lock.json`
- Test: `tests/add.test.js`
- Commit: `.github/workflows/ci.yml`
- Commit: `README.md`

- [ ] **Step 1: 以 CI 相同方式安装依赖**

```bash
npm ci
```

Expected: 状态码 0，依赖与 `package-lock.json` 一致。

- [ ] **Step 2: 运行本地测试**

```bash
npm test
```

Expected: 2 个测试通过，0 个测试失败。

- [ ] **Step 3: 检查改动并提交**

```bash
git diff --check
git add .github/workflows/ci.yml README.md
git commit -m "ci: 使用 GitHub 镜像运行 CI"
```

Expected: 创建一个包含 workflow、README 和实施计划的提交。

- [ ] **Step 4: 用一条命令推送功能分支到两端**

```bash
git push publish ci/github-actions
```

Expected: GitCode 与 GitHub 都创建 `ci/github-actions`。

- [ ] **Step 5: 校验功能分支 SHA**

```bash
LOCAL_SHA=$(git rev-parse HEAD)
GITCODE_SHA=$(git ls-remote origin refs/heads/ci/github-actions | awk '{print $1}')
GITHUB_SHA=$(git ls-remote github refs/heads/ci/github-actions | awk '{print $1}')
test "$LOCAL_SHA" = "$GITCODE_SHA"
test "$LOCAL_SHA" = "$GITHUB_SHA"
```

Expected: 两个远端 SHA 均等于本地 HEAD。

### Task 5: 创建双 PR 并验证真实 GitHub Actions

**Files:**
- Verify: `.github/workflows/ci.yml`

- [ ] **Step 1: 创建 GitCode 主 PR**

```bash
GITCODE_PR_JSON=$(gitcode pr create \
  -R m0_56712298/action-demo \
  --head ci/github-actions \
  --base main \
  --title "ci: 使用 GitHub 镜像运行 CI" \
  --body "GitCode 为主仓；同一 commit 已推送到 GitHub 镜像，GitHub PR 仅用于触发 CI。" \
  --json)
GITCODE_PR_NUMBER=$(node -e \
  'const value=JSON.parse(process.argv[1]); console.log(value.number ?? value.iid ?? value.id)' \
  "$GITCODE_PR_JSON")
test -n "$GITCODE_PR_NUMBER"
```

Expected: 返回 GitCode PR 编号和 URL。

- [ ] **Step 2: 创建 GitHub CI PR**

```bash
gh pr create \
  --repo R1MVs/action-demo \
  --head ci/github-actions \
  --base main \
  --title "ci: 使用 GitHub 镜像运行 CI" \
  --body "CI-only mirror PR. Review and merge remain on GitCode."
```

Expected: 返回 GitHub PR URL，并触发 `GitHub CI`。

- [ ] **Step 3: 等待 PR 检查完成**

```bash
gh pr checks ci/github-actions --repo R1MVs/action-demo --watch
```

Expected: `test` Job 最终状态为 `pass`。

- [ ] **Step 4: 获取 CI Run 证据**

```bash
RUN_ID=$(gh run list \
  --repo R1MVs/action-demo \
  --branch ci/github-actions \
  --event pull_request \
  --limit 1 \
  --json databaseId \
  --jq '.[0].databaseId')
gh run view "$RUN_ID" \
  --repo R1MVs/action-demo \
  --json url,headSha,status,conclusion,jobs

LOCAL_SHA=$(git rev-parse HEAD)
RUN_URL=$(gh run view "$RUN_ID" --repo R1MVs/action-demo --json url --jq '.url')
RUN_HEAD_SHA=$(gh run view "$RUN_ID" --repo R1MVs/action-demo --json headSha --jq '.headSha')
RUN_CONCLUSION=$(gh run view "$RUN_ID" --repo R1MVs/action-demo --json conclusion --jq '.conclusion')
TEST_CONCLUSION=$(gh run view "$RUN_ID" --repo R1MVs/action-demo --json jobs --jq '.jobs[] | select(.name == "test") | .conclusion')
test "$LOCAL_SHA" = "$RUN_HEAD_SHA"
test "$RUN_CONCLUSION" = "success"
test "$TEST_CONCLUSION" = "success"
```

Expected: `headSha` 等于两端已校验的 SHA，`status` 为 `completed`，`conclusion` 为 `success`，`test` Job 为成功。

- [ ] **Step 5: 将 CI 证据评论到 GitCode PR**

```bash
EVIDENCE=$(node -e '
  const [sha, url, conclusion, test] = process.argv.slice(1);
  console.log([
    "## CI 验证",
    "",
    `- Commit SHA: ${sha}`,
    `- Run URL: ${url}`,
    `- 结论: ${conclusion}`,
    `- Job 状态: test ${test}`,
    "- 本地验证: npm ci、npm test 通过",
  ].join("\n"));
' "$LOCAL_SHA" "$RUN_URL" "$RUN_CONCLUSION" "$TEST_CONCLUSION")
gitcode pr comment "$GITCODE_PR_NUMBER" \
  -R m0_56712298/action-demo \
  --body "$EVIDENCE"
```

Expected: GitCode PR 中出现包含实际 SHA、Run URL 和成功结论的自检评论。

- [ ] **Step 6: 最终检查工作区和远端**

```bash
git status --short --branch
git remote -v
gh pr view ci/github-actions --repo R1MVs/action-demo --json url,state,statusCheckRollup
```

Expected: 工作区干净，三个远端存在，GitHub PR 的 `test` 检查成功。
