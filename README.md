# BuildLens

![BuildLens](showcase/cover.svg)

[English](README.en.md) · [架构、开发与路线图](DEVELOPMENT.md) · [自动测试](https://github.com/wenjun-uni/buildlens-research/actions/workflows/checks.yml) · [操作动图](showcase/demo.gif) · [发布版本](https://github.com/wenjun-uni/buildlens-research/releases)

从一个具体麻烦出发，查公开资料，比较别人做过的工具，再写下可验证的小实验。例如，会议结束后，谁来区分已经承诺的任务和仍在讨论的提议？可以先在研究台查找现有做法，再用灵感雷达设计一份可交给同事试用的样稿。

![BuildLens · 示例画面](showcase/preview.png)

<details>
<summary>展开查看实际操作</summary>

查看本地案例并进行报价试算。

![展开查看实际操作](showcase/demo.gif)

</details>

仓库保留两套可以分别运行的界面。建议先从 **Desktop 3.2** 开始。

| 目录 | 适合的任务 | 本地地址 |
| --- | --- | --- |
| [desktop](desktop/) | 按需求查询案例，检查来源，整理研究报告或报价试算 | [打开研究台](http://127.0.0.1:4337/) |
| [ideas](ideas/) | 收集日常问题，对比案例、记录证据和设计验证计划 | [打开灵感雷达](http://127.0.0.1:4320/preview) |

## 安装与启动

面向 macOS，建议使用 Node.js 22.13 以上的 22.x 版本、npm 10 和近期版本的 Chrome。下载仓库并解压，在根目录打开终端。

### Desktop 3.2

```sh
cd desktop
npm ci
npm run build
npm start
```

浏览器访问 `http://127.0.0.1:4337/`。打开「研究首页」，输入一个场景，在报告中核对建议所引用的原文。修改源文件后重新构建并重启。

### Ideas 1.5

另开终端，从仓库根目录执行。

```sh
cd ideas
npm ci
npm run build
npm start
```

浏览器访问 `http://127.0.0.1:4320/preview`。该入口启用本机预览。打开「痛点本」记下一个例子，再到「灵感雷达」或「方案工坊」继续。Node 的 SQLite 实验性提示属于运行时提示。

两套服务都在前台运行，按 Ctrl+C 停止。只在自己的电脑使用，请勿通过隧道、端口转发或反向代理公开本机预览入口。

## 数据与联网

- 基础目录、关键词检索和案例界面可在本机运行。浏览器设置、导入材料和研究记录可能保存在网站存储或本机应用数据目录。不要用真实客户资料测试。
- 两个服务分别在 `~/Library/Application Support/BuildLens Atlas Public/` 和 `~/Library/Application Support/BuildLens Ideas Public/` 保存运行状态。Ideas 使用本地 SQLite 数据库和独立密钥文件。请妥善保管，勿提交到代码仓库。
- 打开原文、刷新动态或主动连接第三方模型时会访问网络。模型请求可能发送问题和选定资料并产生费用。请只使用自己有权发送的内容。没有附带任何服务密钥。
- 本版本未附带生产配置、用户库、邀请入口、原版分享工具、模型权重和批量采集库。语义排序已关闭，保留本地词项匹配。灵感雷达内的订阅页用于功能演示。

## 数据来源与验证

Desktop 提供 650 条带来源链接的精选参考记录。Ideas 使用缩减后的开源工具样本和示例图，YC 索引默认为空。公开资料来自不同时间，使用前请核实原文。第三方软件和索引的授权说明分别见 [Desktop](desktop/THIRD-PARTY-NOTICES.txt) 和 [Ideas](ideas/THIRD-PARTY-NOTICES.txt)。

已在 Apple Silicon Mac、Node.js 22.23 环境用锁定依赖分别完成构建，并在隔离目录与临时端口验证两个首页能在 Chrome 中显示。未连接付费模型或验证外部信息源。

## 相关项目

[BuildLens New Tab](https://github.com/wenjun-uni/buildlens-new-tab) · [Learn by Building](https://github.com/wenjun-uni/learn-by-building) · [作品目录](https://github.com/wenjun-uni/wenjun-uni)

## 许可范围

本项目的原创代码采用 [MIT 许可](LICENSE)。上游代码、第三方数据、素材和商标分别遵循原有条款。
