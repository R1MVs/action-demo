# GitCode Actions Node.js Demo 设计

## 目标

创建一个最小但完整的 Node.js CI 演示。代码推送到 GitCode 的 `main` 分支后，GitCode Actions 自动检出代码、配置 Node.js、安装依赖并运行测试。

## 仓库与目录

- 远程仓库：`m0_56712298/action-demo`
- 可见性：Public
- 本地目录：`/data/wkr/demo/action-demo`
- 默认分支：`main`

```text
action-demo/
├── .gitcode/workflows/ci.yml
├── docs/superpowers/specs/
├── src/add.js
├── tests/add.test.js
├── package.json
├── package-lock.json
└── README.md
```

## 实现

`src/add.js` 导出一个简单的加法函数。`tests/add.test.js` 使用 Node.js 内置的 `node:test` 和 `node:assert` 验证正常数值与负数输入，不引入第三方测试框架。

`package.json` 提供 `npm test` 命令，并提交 `package-lock.json`，使 CI 使用 `npm ci` 获得可重复安装结果。

`.gitcode/workflows/ci.yml` 监听 `main` 分支的 `push` 和 Pull Request，使用 GitCode 托管 Runner，依次执行 checkout、setup-node、`npm ci` 和 `npm test`。

## 数据流

```text
git push
  -> GitCode 读取 .gitcode/workflows/ci.yml
  -> Runner 检出 repo_workspace
  -> setup-node 配置 Node.js
  -> npm ci 安装锁定依赖
  -> npm test 执行 tests/add.test.js
  -> GitCode 保存 Job 状态和日志
```

## 错误处理

- 本地测试未通过时不推送。
- Workflow 失败时通过 `gitcode actions` 获取 Run、Job 和日志定位失败步骤。
- 若 GitCode Runner 或 Action 名称与官方文档示例不一致，以实际日志为准做最小修正。
- 不删除或覆盖远程已有内容；所有改动通过普通 Git 提交保留历史。

## 验证标准

1. `npm test` 在本地通过。
2. Workflow YAML 位于 `.gitcode/workflows/ci.yml`。
3. 提交推送到 `main` 后产生新的 GitCode Actions Run。
4. Run 最终状态成功，测试 Job 日志可通过 CLI 查询。
5. README 说明如何在本地运行测试和查看流水线。
