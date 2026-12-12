<div align="center">
  <img src="assets/overview.svg" width="100%" alt="Q-Solver · 截图解题，分步讲解，随时回看。" />
  <p><strong>简体中文</strong> · <a href="README_EN.md">English</a></p>
  <p>
    <a href="https://github.com/jym66/Q-solver/releases/tag/v1.0.2"><img alt="Release v1.0.2" src="https://img.shields.io/badge/release-v1.0.2-6554dc?style=flat-square" /></a>
    <a href="https://github.com/jym66/Q-solver/actions/workflows/release.yml"><img alt="Release workflow" src="https://img.shields.io/github/actions/workflow/status/jym66/Q-solver/release.yml?style=flat-square&amp;label=build" /></a>
    <a href="LICENSE"><img alt="CC BY-NC 4.0" src="https://img.shields.io/badge/license-CC%20BY--NC%204.0-187b79?style=flat-square" /></a>
  </p>
</div>

# Q-Solver 桌面截图解题助手

把题目、配图和自己的解答一起截下来，让模型讲解思路，或帮你找出第一处错误。Q-Solver 在桌面浮窗里逐步显示回答，支持数学公式和代码。你可以使用自己的 API Key，也可以连接本机的视觉模型。

| Windows · x64 | macOS · Apple Silicon | macOS · Intel |
| :---: | :---: | :---: |
| [**下载 EXE**](https://github.com/jym66/Q-solver/releases/download/v1.0.2/q-solver-windows-amd64.exe) | [**下载 ZIP · arm64**](https://github.com/jym66/Q-solver/releases/download/v1.0.2/q-solver-macos-arm64.zip) | [**下载 ZIP · amd64**](https://github.com/jym66/Q-solver/releases/download/v1.0.2/q-solver-macos-amd64.zip) |

Windows 下载后直接运行。macOS 解压后将应用移入「应用程序」，首次截图时请在「隐私与安全性」中允许屏幕录制。

## 第一次解题

1. **配置模型**　从首页进入「模型供应商」，选择服务商，填写 API Key。使用 Ollama 或 LM Studio 时，先启动本地服务并加载支持图片的模型。
2. **验证图片输入**　在「模型管理」直接选中刚才的配置，点击「刷新列表」或手填模型 ID。点击「测试图片」，通过后点「保存设置」。
3. **截取题目**　把题目放在主屏幕，点击「截取题目」。也可以在「截图设置」选择窗口区域，把浮窗移到题目上方。点击预览检查小字和公式，每次最多发 3 张。
4. **发送解题**　确认图片后点击「发送解题」。点顶部运行状态，可以看到实际回答的模型、尝试次数、耗时和失败原因。

> [!TIP]
> 想知道自己错在哪一步？选「检查答案」，第一张截图放题目，第二张放你的解题过程。两张一起发送，模型就能对照检查。想自己先做，可以保存一条自定义提示词「只给我下一步提示，先别公布答案」。

## v1.0.2 的连接管理

供应商配置只填一次。三个页面共享同一份列表，切换页面会保留本次编辑，最后点一次「保存设置」即可。旧版单接口配置会自动迁移。

| 设置页 | 在这里可以做什么 |
| --- | --- |
| **模型供应商** | 新增、命名或删除连接，保存地址和密钥。同一家供应商可保存多个账号。 |
| **模型管理** | 在下拉框里选择已有连接，搜索模型或手填 ID，分别测试文本和图片。查看另一条连接不会改变首选项。 |
| **接口顺序** | 直接启用、停用或上下移动已有连接，按需设置每条连接的超时秒数。排在最前的已启用连接是首选。 |

**举个例子**，你可以把「本机视觉模型」放在第一位，把「云端备用」放在第二位。仅保存备用配置不会向它发送截图。启用后，若本机超时、报错或没有返回正文，应用就会把同一道题发给云端。每条连接最多尝试一次，主动停止会结束本题，下一题仍从本机开始。

> [!IMPORTANT]
> 自动切换会向下一家服务重发截图和提示词，可能产生额外费用。若图片只能留在本机，请停用所有远程连接。模型列表、连接测试和 PDF 解析只访问指定接口。

## 常用操作

| 你想做的事 | Windows 默认键 | macOS 固定键 |
| --- | --- | --- |
| 截图并预览 | `F8` | `⌘ 1` |
| 发送解题 | `Ctrl J` | `⌘ J` |
| 移除最后一张截图 | `Ctrl D` | `⌘ D` |
| 上一题 / 下一题 | `F6` / `F7` | `⌘ 4` / `⌘ 5` |
| 隐藏 / 恢复整个窗口 | `F9` | `⌘ 2` |
| 开关鼠标穿透 | `F10` | `⌘ 3` |
| 微调窗口位置 | `Alt + 方向键` | `⌘ ⌥ + 方向键` |
| 上下滚动回答 | `Alt + PgUp / PgDn` | `⌘ ⌥ ⇧ + ↑ / ↓` |

> [!WARNING]
> 没有待发截图时，按 **Ctrl J** 或 **⌘ J** 会立即截图并发送。想先检查屏幕内容，请先用截图键。

隐藏窗口后程序仍在运行。上一题和下一题会在本次运行的记录中循环切换。Windows 可在「通用设置」中重新录制快捷键。

## 按你的习惯调整

- **截图**　调节最长边和压缩质量，在本地预览效果。看不清小字时，先缩小截图范围，再提高画质。
- **提示词**　内置通用解题、分步讲解、简短回答、编程助手、检查答案和翻译。常用要求可以保存成自定义模板。
- **简历解析**　可以直接粘贴文字，或选取不超过 5 MB 的 PDF。点击解析时才会把文件发给指定模型。检查并删去敏感信息后，勾选「解题时附带简历内容」并保存。附带简历时会跳过未获允许的备用接口。

## 接口与排查

应用内置 19 个供应商预设，支持自定义 OpenAI Chat Completions 兼容地址。**「已配置」只代表必要信息已填好**，图片和 PDF 能力取决于具体模型与账号权限。

<details>
<summary><b>模型列表为空，或文本测试通过却无法解题</b></summary>

有些服务不提供 `GET /models`，可直接填写控制台中的模型 ID 或部署名。自定义 Base URL 保留版本路径，去掉末尾的 `/chat/completions`。远程地址需要 HTTPS。本机 Ollama 默认使用 `http://localhost:11434/v1`，LM Studio 使用 `http://localhost:1234/v1`。

选择支持图片输入的模型后再点「测试图片」。如果要发 PDF，还需单独确认文件输入能力。密钥保存在本地配置中，请勿分享配置文件或带密钥的截图。

[查看各供应商的兼容性说明和官方文档](docs/provider-compatibility.md)

</details>

<details>
<summary><b>从源码运行和测试</b></summary>

开发环境使用 Go 1.26、Node.js 22、Wails 2.17.2 和 Vue 3。模型请求使用 `openai-go/v4`。请先安装 [Wails 平台依赖](https://wails.io/docs/gettingstarted/installation/)。

```sh
git clone https://github.com/jym66/Q-solver.git
cd Q-solver
go install github.com/wailsapp/wails/v2/cmd/wails@v2.17.2
wails doctor
cd frontend
npm ci
cd ..
wails dev
```

在项目根目录执行 `go test ./...` 和 `node --test frontend/history.test.mjs` 运行测试。执行 `wails build -tags prod` 打包，产物位于 `build/bin`。

</details>

[实时语音方案调研](docs/realtime-audio.md) 讨论了扬声器音频输入与文本回答的可行性。v1.0.2 未集成音频监听。

---

<div align="center">
  <a href="https://github.com/jym66">jym66</a> · <a href="LICENSE">CC BY-NC 4.0</a> · <a href="https://github.com/jym66/Q-solver/issues">反馈问题</a> · <a href="https://github.com/jym66/Q-solver/releases">历史版本</a>
</div>
