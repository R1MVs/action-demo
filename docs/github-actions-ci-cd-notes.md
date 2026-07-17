# GitHub Actions、Runner 与 CI/CD 学习笔记

## 1. 先区分几个概念

### CI

CI（Continuous Integration，持续集成）是把代码变更频繁合入共享分支，并自动执行构建、测试、lint 等检查。

它主要回答：

- 这次改动能否编译？
- 自动化测试是否通过？
- 是否破坏已有功能？
- 是否满足基本代码质量要求？

### CD

CD 有两种常见含义：

- Continuous Delivery（持续交付）：自动生成可发布制品，但是否发布到生产环境通常由人工确认。
- Continuous Deployment（持续部署）：通过全部门禁后自动部署到生产环境。

CI/CD 描述的是软件交付流程，不限定必须使用哪一个平台。GitHub Actions、GitLab CI、Jenkins 和 GitCode/AtomGit Action 都可以实现 CI/CD。

### GitHub Actions

GitHub Actions 是 GitHub 提供的自动化编排平台。仓库中的 YAML 文件定义 workflow，GitHub 负责监听事件、解析 workflow、调度 job、收集日志和展示结果。

一个 workflow 的主要层级是：

```text
Event
  -> Workflow
    -> Job
      -> Step
        -> run 命令 / uses Action
```

- **Event**：触发条件，例如 `push`、`pull_request` 或手动触发。
- **Workflow**：一个完整自动化流程，文件位于 `.github/workflows/`。
- **Job**：一组在同一台 runner 上执行的 steps。
- **Step**：一个命令或一个可复用 Action。
- **Action**：封装好的可复用步骤，例如 `actions/checkout`。
- **Runner**：真正执行 job、命令和代码的机器。

严格来说，`Action` 不是虚拟机，也不是整个 CI。它只是 job 中的可复用执行单元。

## 2. Action 和代码到底运行在哪里

### GitHub 托管 Runner

下面的配置表示把 `test` job 交给 GitHub 托管的 Ubuntu runner：

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - run: npm test
```

运行过程是：

1. GitHub 收到 PR 等事件。
2. GitHub Actions 服务解析 workflow。
3. GitHub 为 job 分配一台匹配 `runs-on` 的 runner。
4. runner 下载仓库代码和所需 Action。
5. `uses:` Action 和 `run:` 命令都在 runner 上执行。
6. runner 把日志、状态和制品信息传回 GitHub。
7. job 结束后，GitHub 托管 VM 被销毁。

除单 CPU 的 `ubuntu-slim` 外，标准 GitHub-hosted runner 通常是 GitHub 为每个 job 新建的临时虚拟机。Linux 和 Windows runner 主要运行在 Azure，macOS runner 运行在 GitHub 的 macOS 云环境。

同一 job 的 steps 共享 runner 文件系统，所以 checkout 后可以继续 build 和 test。不同 job 通常运行在不同 runner 上，不能依赖本地文件直接传递数据；需要使用 artifact、cache 或外部存储。

### Self-hosted Runner

也可以把自己的物理机、云服务器、GPU 服务器或 NPU 服务器注册为 self-hosted runner：

```text
GitHub 负责事件、编排和日志
  -> job 被派发到自己的机器
  -> 自己的机器执行命令并回传结果
```

这种方式下，硬件、驱动、操作系统、隔离、扩缩容和费用都由使用者负责。

## 3. 为什么 GitHub 愿意免费提供计算资源

GitHub 当前对公开仓库使用标准 GitHub-hosted runner 免费；私有仓库按账号套餐提供一定的免费分钟和存储额度，超出后计费。self-hosted runner 不收取 GitHub Actions 执行分钟费用，但机器本身仍由使用者购买或租用。

可以把它理解为分层的产品和生态策略：

- 公开仓库的 CI 降低了开源协作门槛，增强 GitHub 的代码托管生态。
- 标准 runner 的规格、并发、单次运行时长和使用方式受到平台限制，免费不等于无限占用资源。
- 私有仓库超额用量、larger runner、GPU runner、存储和企业能力形成付费部分。
- GitHub 可以通过大规模资源池、临时 VM 和自动调度提高整体利用率。

因此更准确的说法是：公开仓库的**标准 runner 计费分钟免费**，而不是 GitHub 无条件提供任意数量、任意规格、任意时长的机器。

## 4. 需要 GPU 或 NPU 怎么办

### 方案一：GitHub-hosted GPU larger runner

GitHub 提供 GPU larger runner。当前官方规格包含 NVIDIA Tesla T4，但 larger runner：

- 仅面向符合条件的 GitHub Team / Enterprise Cloud 组织或企业；
- 按实际运行分钟收费；
- 公开仓库的标准 runner 免费政策不覆盖 larger runner；
- 可以通过 runner group 控制哪些仓库可使用。

它适合希望 GitHub 管理 VM 生命周期，又能接受付费规格和平台限制的团队。

### 方案二：Self-hosted GPU Runner

把已有 GPU 主机或租用的 GPU 云服务器注册为 runner，并分配自定义标签：

```yaml
jobs:
  gpu-test:
    runs-on: [self-hosted, linux, x64, gpu]
    steps:
      - uses: actions/checkout@v7
      - run: nvidia-smi
      - run: python -m pytest tests/gpu
```

机器必须提前安装正确的 GPU 驱动、CUDA、容器运行时和项目依赖。

### 方案三：Self-hosted NPU Runner

GitHub 当前没有通用的标准 NPU hosted runner 标签。使用 Ascend 等 NPU 时，通常需要准备自己的 NPU 机器，安装厂商驱动、运行时和 SDK，然后注册 self-hosted runner 并设置标签：

```yaml
jobs:
  npu-test:
    runs-on: [self-hosted, linux, arm64, npu]
    steps:
      - uses: actions/checkout@v7
      - name: 检查 NPU 环境
        run: npu-smi info
      - name: 运行 NPU 测试
        run: ./scripts/test-npu.sh
```

标签必须与实际 runner 注册时的标签一致。架构也应按真实机器选择，例如 `x64` 或 `arm64`。

### 方案四：CI 只做调度，计算任务交给外部平台

对于昂贵、耗时或需要大规模并行的训练任务，可以让 GitHub Actions：

1. 完成 lint、单元测试和轻量构建；
2. 调用云厂商、Kubernetes、Slurm 或内部训练平台 API；
3. 轮询任务状态；
4. 把结果和模型评估报告写回 PR。

这种模式避免让一个 Actions job 长时间占用 runner，也更容易管理训练资源和成本。

## 5. GPU/NPU Runner 的安全注意事项

Self-hosted runner 不是每次都自动得到一台全新、干净的机器。尤其不要让不可信的 fork PR 随意在长期在线的 GPU/NPU runner 上执行，因为 PR 代码可能：

- 读取机器上的残留文件或凭据；
- 修改驱动、工具链和系统状态；
- 持续占用昂贵硬件；
- 攻击内网或其他基础设施。

生产环境至少应考虑：

- 使用 runner group 限制仓库和 workflow 访问范围；
- 不向不可信 PR 暴露 Secrets；
- 优先使用一次一机、任务结束即销毁的 ephemeral runner；
- 为 job 设置 timeout 和并发上限；
- 使用独立服务账号和最小权限；
- 清理工作目录、容器、进程和设备状态；
- 将训练与生产部署权限分离。

规模较大时，可以使用 Actions Runner Controller（ARC）在 Kubernetes 中按需创建和销毁 self-hosted runners。

## 6. 如何选择 Runner

| 场景 | 推荐方式 | 费用与责任 |
|------|----------|------------|
| 公开项目的普通 build/test | 标准 GitHub-hosted runner | 标准 runner 免费，GitHub 维护机器 |
| 私有项目的普通 CI | 标准 GitHub-hosted runner | 有套餐额度，超出后计费 |
| 更高 CPU/内存或托管 GPU | GitHub larger runner | 按分钟收费，GitHub 维护机器 |
| 已有 GPU/NPU 或需要内网 | Self-hosted runner | GitHub 不收执行分钟费，自行承担机器和运维成本 |
| 大规模训练或专用调度 | Actions + 外部计算平台 | Actions 负责门禁和调度，计算平台负责重任务 |

## 7. 本仓库的实际流程

本仓库的 workflow 位于 `.github/workflows/ci.yml`：

```text
GitHub PR
  -> pull_request 事件
  -> GitHub Actions 调度 test job
  -> ubuntu-latest 临时 VM
  -> checkout
  -> setup-node 20
  -> npm ci
  -> npm test
  -> 状态和日志回传 GitHub
  -> Run 结果作为 GitCode PR 的 CI 证据
```

这里实现的是 CI，还没有部署步骤，因此不能称为完整 CD。以后增加制品发布或部署 job 后，才进入持续交付或持续部署范围。

## 8. 一句话总结

```text
CI/CD 是流程；GitHub Actions 是编排平台；
Workflow 描述流程；Job 是调度单位；
Action 是可复用步骤；Runner 是真正执行代码的机器。
```

普通 CI 可以使用 GitHub 临时云端 VM。需要 GPU 时可选付费 GPU larger runner 或自托管 GPU；需要 NPU 时通常使用自托管 NPU runner，或者让 Actions 调度外部计算平台。

## 参考资料

- [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- [GitHub Actions billing and usage](https://docs.github.com/en/actions/concepts/billing-and-usage)
- [GitHub Actions runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing)
- [Larger runners](https://docs.github.com/en/actions/reference/runners/larger-runners)
- [Self-hosted runners](https://docs.github.com/en/actions/concepts/runners/self-hosted-runners)
- [Choosing the runner for a job](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job)
- [Using self-hosted runners in a workflow](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/use-in-a-workflow)
- [AtomGit Action 产品总览](https://docs.gitcode.com/docs/help/home/org_project/pipeline/overview/)
- [AtomGit Runner 管理](https://docs.gitcode.com/docs/help/home/org_project/pipeline/runner-management/)
