# action-demo

一个最小的 Node.js CI 演示。GitCode 是代码、PR 和合并的主仓，GitHub 镜像仓负责运行 GitHub Actions。

## 本地运行

```bash
npm ci
npm test
```

示例代码位于 `src/add.js`，测试位于 `tests/add.test.js`，使用 Node.js 内置的 `node:test`。

## 仓库职责

- GitCode：`m0_56712298/action-demo`，主仓和 PR 真相源。
- GitHub：`R1MVs/action-demo`，CI 镜像。
- `.gitcode/workflows/ci.yml`：GitCode Actions 实验配置；当前不作为 CI 门禁。
- `.github/workflows/ci.yml`：实际运行的 GitHub Actions CI。

## 同时推送两端

Git remote 配置不会随 clone 传播。首次 clone 后配置一次：

```bash
git remote add github https://github.com/R1MVs/action-demo.git
git remote add publish https://gitcode.com/m0_56712298/action-demo.git
git remote set-url --add --push publish https://gitcode.com/m0_56712298/action-demo.git
git remote set-url --add --push publish https://github.com/R1MVs/action-demo.git
```

`publish` 远端包含 GitCode 和 GitHub 两个 push URL。确认配置：

```bash
git remote get-url --all --push publish
```

之后用一条命令推送当前分支：

```bash
git push publish "$(git branch --show-current)"
```

该命令依次推送两端，不是原子事务。任一端失败时重新执行，并在进入 CI 前确认两端 SHA 一致：

```bash
BRANCH=$(git branch --show-current)
LOCAL_SHA=$(git rev-parse HEAD)
GITCODE_SHA=$(git ls-remote origin "refs/heads/$BRANCH" | awk '{print $1}')
GITHUB_SHA=$(git ls-remote github "refs/heads/$BRANCH" | awk '{print $1}')
test "$LOCAL_SHA" = "$GITCODE_SHA"
test "$LOCAL_SHA" = "$GITHUB_SHA"
```

这只同步显式推送的 Git refs，不同步 PR、Issue、设置或 Secrets，也不使用 `git push --mirror`。

## CI 流程

向 GitCode `main` 提交 PR，同时在 GitHub 创建同源分支到 `main` 的 PR。GitHub PR 自动执行：

```text
pull_request
  -> actions/checkout@v7
  -> actions/setup-node@v7 (Node.js 20)
  -> npm ci
  -> npm test
```

查看并等待 CI：

```bash
gh pr checks --repo R1MVs/action-demo --watch
gh run list --repo R1MVs/action-demo --branch "$(git branch --show-current)" --limit 1
```

CI 证据至少包含 GitCode PR、两端一致的 commit SHA、GitHub run URL、Job 状态和最终结论。CI 运行中或失败时不得标记自检完成。
