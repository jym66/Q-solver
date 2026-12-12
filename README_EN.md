<div align="center">
  <img src="assets/overview.svg" width="100%" alt="Q-Solver · Capture a question. Follow the reasoning." />
  <p><a href="README.md">简体中文</a> · <strong>English</strong></p>
  <p>
    <a href="https://github.com/jym66/Q-solver/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/jym66/Q-solver?style=flat-square&amp;color=ffcb6b" /></a>
    <a href="https://github.com/jym66/Q-solver/releases/tag/v1.0.2"><img alt="Release v1.0.2" src="https://img.shields.io/badge/release-v1.0.2-6554dc?style=flat-square" /></a>
    <a href="https://github.com/jym66/Q-solver/actions/workflows/release.yml"><img alt="Release workflow" src="https://img.shields.io/github/actions/workflow/status/jym66/Q-solver/release.yml?style=flat-square&amp;label=build" /></a>
    <a href="LICENSE"><img alt="CC BY-NC 4.0" src="https://img.shields.io/badge/license-CC%20BY--NC%204.0-187b79?style=flat-square" /></a>
  </p>
</div>

# Q-Solver for desktop

Capture a problem, a diagram and your own attempt in one request. Q-Solver streams the answer in a floating window, with formatted equations and code. Bring your own API key or run a vision model locally.

**Stealth mode** keeps the floating window on top while you work. Use click-through to interact with the app underneath, or hide the window entirely.

> [!IMPORTANT]
> This project is licensed under [CC BY-NC 4.0](LICENSE) for personal, non-commercial learning and research only.

| Windows · x64 | macOS · Apple Silicon | macOS · Intel |
| :---: | :---: | :---: |
| [**Download EXE**](https://github.com/jym66/Q-solver/releases/download/v1.0.2/q-solver-windows-amd64.exe) | [**Download ZIP · arm64**](https://github.com/jym66/Q-solver/releases/download/v1.0.2/q-solver-macos-arm64.zip) | [**Download ZIP · amd64**](https://github.com/jym66/Q-solver/releases/download/v1.0.2/q-solver-macos-amd64.zip) |

On Windows, run the downloaded executable. On macOS, unzip the app, move it to Applications and grant Screen Recording access under Privacy & Security when prompted.

## Stealth mode and window controls

- **Screen sharing** · On startup, Q-Solver asks the system to exclude its floating window from captures while keeping it visible on your desktop. Support varies by OS and capture tool. Check the shared preview before relying on it.
- **Hide locally** · Press `F9` on Windows or `⌘ 2` on macOS to hide the entire window. The app keeps running. Press again to restore it.
- **Click-through** · Press `F10` or `⌘ 3` to pass clicks to the app underneath. Press again to interact with Q-Solver.

## Solve your first problem

The interface is in Chinese. The labels below match the buttons in the app.

1. **Connect** · Click **配置模型** on the home screen. Pick a service under **模型供应商** and enter your API key. For Ollama or LM Studio, start the local server and load a vision model first.
2. **Check image support** · Under **模型管理**, select the connection you just added. Click **刷新列表** or enter a model ID. Run **测试图片** and click **保存设置** to save.
3. **Capture** · Put the question on your primary display and click **截取题目**. To capture a smaller area, select window mode under **截图设置** and position the floating window over the question. Click a preview to check small print. Each request can include up to three images.
4. **Send** · Click **发送解题**. Open the status panel at the top to see which model responded, how many attempts it took, elapsed time and any errors.

> [!TIP]
> To find a mistake, choose **检查答案** and send two screenshots together, one of the question and one of your work. To practice without revealing the answer, save a custom prompt such as “Give me just the next hint in English.”

## Managing connections in v1.0.2

All three tabs share one list of connections. Changes appear across the tabs immediately. Click **保存设置** once to keep them. Existing single-connection settings migrate automatically.

| Tab | What you can do |
| --- | --- |
| **模型供应商** · Providers | Add, name or remove connections. Save multiple accounts for one provider. |
| **模型管理** · Models | Pick a saved connection, search models or type an ID. Test text and image input separately. Switching accounts here preserves priority. |
| **接口顺序** · Priority | Enable, disable or reorder existing connections and set individual timeouts. The first enabled connection is the primary. |

For example, put a local vision model first and a cloud account second. Saving the backup alone keeps it inactive. Once enabled, it gets the same question if the local model times out, returns an error or produces no answer. Each connection gets one attempt. Cancelling stops the sequence. The next question starts locally again.

> [!IMPORTANT]
> Failover resends screenshots and prompts and may incur additional charges. Disable all remote connections to keep screenshots on your device. Model discovery, tests and PDF parsing use only the selected endpoint.

## Keyboard shortcuts

| Action | Windows defaults | macOS fixed shortcuts |
| --- | --- | --- |
| Capture and preview | `F8` | `⌘ 1` |
| Send | `Ctrl J` | `⌘ J` |
| Remove last capture | `Ctrl D` | `⌘ D` |
| Previous / next question | `F6` / `F7` | `⌘ 4` / `⌘ 5` |
| Hide / restore the window | `F9` | `⌘ 2` |
| Toggle click-through | `F10` | `⌘ 3` |
| Move the window | `Alt + arrows` | `⌘ ⌥ + arrows` |
| Scroll the answer | `Alt + PgUp / PgDn` | `⌘ ⌥ ⇧ + ↑ / ↓` |

> [!WARNING]
> With an empty queue, **Ctrl J** or **⌘ J** immediately captures and sends the screen area. Use the capture shortcut first to review what you share.

Previous and next cycle through the current session. On Windows, customize shortcuts in **通用设置**.

## Personalize your setup

- **Capture** · Preview image quality locally. For small text, narrow the capture area before increasing the maximum edge length or JPEG quality.
- **Prompts** · Choose general solving, step-by-step explanation, short answer, coding, answer checking or translation. Save custom templates for recurring tasks. Responses default to Simplified Chinese.
- **Résumé** · Paste text or select a PDF up to 5 MB. The app sends the file to the selected model when you start parsing. Review and redact the text, then enable **解题时附带简历内容** and save to include it in questions. Requests with résumé text skip backups without explicit permission.

## Providers and troubleshooting

Q-Solver includes 19 presets and accepts custom OpenAI Chat Completions endpoints. **已配置** means the required fields are filled in. Image and PDF support depend on the specific model and account.

<details>
<summary><b>Missing models or failed image requests</b></summary>

Some services omit `GET /models`. Enter the model ID or deployment name manually. For a custom Base URL, keep the version path and omit the trailing `/chat/completions`. Remote connections require HTTPS. Ollama defaults to `http://localhost:11434/v1` and LM Studio to `http://localhost:1234/v1`.

Run **测试图片** with a vision model. Verify PDF support separately. Keys are stored in local configuration. Keep configuration files and screenshots containing keys private.

[Provider notes and documentation links (Chinese)](docs/provider-compatibility.md)

</details>

<details>
<summary><b>Run from source and test</b></summary>

Use Go 1.26, Node.js 22, Wails 2.17.2 and the [Wails platform prerequisites](https://wails.io/docs/gettingstarted/installation/). The frontend uses Vue 3. Model requests use `openai-go/v4`.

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

From the project root, run `go test ./...` and `node --test frontend/history.test.mjs`. Package with `wails build -tags prod`. The output goes to `build/bin`.

</details>

## Star History

<div align="center">
  <a href="https://star-history.com/#jym66/Q-solver&Date">
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=jym66/Q-solver&type=Date" />
  </a>
</div>

---

<div align="center">
  <a href="https://github.com/jym66">jym66</a> · <a href="LICENSE">CC BY-NC 4.0</a> · <a href="https://github.com/jym66/Q-solver/issues">Report an issue</a> · <a href="https://github.com/jym66/Q-solver/releases">All releases</a>
</div>
