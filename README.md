# action-demo

一个最小的 GitCode Actions Node.js CI 演示。每次向 `main` 分支推送代码或创建 Pull Request 时，流水线都会在全新的 Runner 中安装依赖并运行测试。

## 本地运行

```bash
npm ci
npm test
```

示例代码位于 `src/add.js`，测试位于 `tests/add.test.js`，使用 Node.js 内置的 `node:test`。

## CI 流程

Workflow 文件是 `.gitcode/workflows/ci.yml`，执行顺序如下：

```text
push / pull_request
  -> 检出仓库代码
  -> 配置 Node.js 20
  -> npm ci
  -> npm test
```

首次使用时，需要确认仓库已启用 Actions：

1. 登录 GitCode，打开 [Actions 设置](https://gitcode.com/m0_56712298/action-demo/setting/actions)。
2. 选择“启用 Actions”并保存。
3. 再次推送提交，或在 [Actions 页面](https://gitcode.com/m0_56712298/action-demo/actions)手动运行 Workflow。

推送提交即可触发：

```bash
git push origin main
```

## 查看流水线

查询运行记录：

```bash
gitcode actions run list -R m0_56712298/action-demo --format table
```

拿到运行记录中的 `run-id` 后，可以继续查看 Job 和日志：

```bash
gitcode actions job list <run-id> -R m0_56712298/action-demo --format table
gitcode actions job log <run-id> <job-id> -R m0_56712298/action-demo
```
