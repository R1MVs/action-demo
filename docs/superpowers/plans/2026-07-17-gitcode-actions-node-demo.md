# GitCode Actions Node.js Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个由 GitCode Actions 自动执行 `npm ci` 和 `npm test` 的最小 Node.js CI 演示。

**Architecture:** 业务代码只包含一个纯函数，测试使用 Node.js 内置测试运行器。GitCode Workflow 在独立 Runner 中检出仓库、配置 Node.js、安装锁定依赖并执行与本地相同的测试命令。

**Tech Stack:** Node.js 20、`node:test`、npm、GitCode Actions、Shell

---

## 文件结构

- `src/add.js`：提供被测试的 `add` 函数。
- `tests/add.test.js`：验证正常数值和负数相加。
- `package.json`：定义 ESM 模块和 `npm test` 命令。
- `package-lock.json`：锁定 npm 安装输入，供 `npm ci` 使用。
- `.gitcode/workflows/ci.yml`：定义 GitCode Actions CI 流程。
- `README.md`：说明本地测试、触发方式与 CLI 查看命令。

### Task 1: 建立失败测试

**Files:**
- Create: `package.json`
- Create: `tests/add.test.js`

- [ ] **Step 1: 创建最小 npm 配置**

```json
{
  "name": "action-demo",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test"
  },
  "engines": {
    "node": ">=20"
  }
}
```

- [ ] **Step 2: 编写引用尚不存在实现的测试**

```js
import assert from "node:assert/strict";
import test from "node:test";

import { add } from "../src/add.js";

test("两个正数相加", () => {
  assert.equal(add(2, 3), 5);
});

test("包含负数的加法", () => {
  assert.equal(add(-4, 1), -3);
});
```

- [ ] **Step 3: 运行测试并确认先失败**

Run: `npm test`

Expected: FAIL，输出包含 `ERR_MODULE_NOT_FOUND` 和 `src/add.js`。

- [ ] **Step 4: 提交失败测试**

```bash
git add package.json tests/add.test.js
git commit -m "test: 添加加法函数测试"
```

### Task 2: 实现加法函数并锁定安装输入

**Files:**
- Create: `src/add.js`
- Create: `package-lock.json`
- Test: `tests/add.test.js`

- [ ] **Step 1: 编写最小实现**

```js
export function add(left, right) {
  return left + right;
}
```

- [ ] **Step 2: 生成 package-lock.json**

Run: `npm install --package-lock-only`

Expected: 命令退出码为 0，并创建 `package-lock.json`。

- [ ] **Step 3: 使用 CI 安装方式验证锁文件**

Run: `npm ci`

Expected: 命令退出码为 0。

- [ ] **Step 4: 运行测试并确认通过**

Run: `npm test`

Expected: 2 个测试通过，0 个测试失败。

- [ ] **Step 5: 提交实现**

```bash
git add src/add.js package-lock.json
git commit -m "feat: 实现加法函数"
```

### Task 3: 添加 GitCode Actions Workflow 与使用说明

**Files:**
- Create: `.gitcode/workflows/ci.yml`
- Modify: `README.md`

- [ ] **Step 1: 创建 CI Workflow**

```yaml
name: Node.js CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:

jobs:
  test:
    runs-on: [ubuntu-latest, x64, small]
    steps:
      - name: 检出仓库代码
        uses: checkout
      - name: 配置 Node.js
        uses: setup-node
        with:
          node-version: "20"
          cache: npm
      - name: 安装依赖
        run: npm ci
      - name: 运行测试
        run: npm test
```

- [ ] **Step 2: 更新 README**

README 需说明：项目目的、`npm ci`、`npm test`、Workflow 文件位置、`push` 触发方式，以及以下 CLI 命令：

```bash
gitcode actions run list -R m0_56712298/action-demo --format table
gitcode actions job list <run-id> -R m0_56712298/action-demo --format table
gitcode actions job log <run-id> <job-id> -R m0_56712298/action-demo
```

- [ ] **Step 3: 检查工作区格式与测试**

Run: `git diff --check && npm test`

Expected: `git diff --check` 无输出，2 个测试通过。

- [ ] **Step 4: 提交 Workflow 和文档**

```bash
git add .gitcode/workflows/ci.yml README.md
git commit -m "ci: 添加 GitCode Actions Node.js 流水线"
```

### Task 4: 推送并验证远程流水线

**Files:**
- Verify: `.gitcode/workflows/ci.yml`

- [ ] **Step 1: 推送 main 分支**

Run: `git push origin main`

Expected: 推送成功，并由 `push` 事件创建 Workflow Run；也可以在 Actions 页面手动触发。

- [ ] **Step 2: 查询最新 Run**

Run: `gitcode actions run list -R m0_56712298/action-demo --branch main --format table`

Expected: 显示名为 `Node.js CI` 的最新 Run 及其 Run ID。

- [ ] **Step 3: 等待 Run 结束并查看 Job**

Run: `gitcode actions run view <run-id> -R m0_56712298/action-demo`

Expected: 最终状态为 `COMPLETED`；若失败，继续查询 Job 和日志。

- [ ] **Step 4: 获取 Job 与日志**

```bash
gitcode actions job list <run-id> -R m0_56712298/action-demo --format table
gitcode actions job log <run-id> <job-id> -R m0_56712298/action-demo
```

Expected: 日志包含 `npm ci`、`npm test` 和 2 个测试通过的信息。

- [ ] **Step 5: 最终验证仓库状态**

Run: `git status --short --branch`

Expected: `main` 与 `origin/main` 同步，工作区无未提交文件。
