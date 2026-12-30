# BuildLens · 开发指南

[使用说明](README.md) · [English](README.en.md)

## 运行路径

```mermaid
flowchart TD
    A["具体问题"] --> B["Desktop 研究首页"] --> C["本地案例和来源核对"] --> D["研究报告"]
    A --> E["Ideas 痛点本"] --> F["灵感雷达与案例比较"] --> G["验证计划"]
```

两个目录分别安装、构建和启动。`desktop/build.mjs` 构建研究台，`desktop/server/research.ts` 承载研究逻辑，`desktop/src/Report.tsx` 展示结果。Ideas 使用 `ideas/demo/preview.ts` 提供预览，`ideas/src/Evidence.tsx` 呈现证据。图中两条路径是用户可选的工作方式，两个服务无需共享数据库。

## 怎样验证改动

1. 在 macOS 上用 Node.js 22.13 以上的 22.x 版本进入 `desktop/` 运行 `npm ci`、`npm run build` 和 `npm start`。从 4337 端口检索一个样例，检查报告和引用能对应。
2. 另开终端在 `ideas/` 中运行相同命令，打开 4320 端口的 `/preview`，用虚构问题走完记录和方案设计流程。
3. 修改任一服务后只重建和重启对应目录。分别验证来源为空、没有模型密钥时的表现。不使用客户资料测试。

## 后续计划

- 在案例卡片中加入最后核实日期和来源失效提示。
- 为两套预览各建立一组可重复运行的离线查询样例。
