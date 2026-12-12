# Q-Solver 系统音频问答可行性

2026-12-12 · 官方文档评估，尚未接入或实测

**建议先做 Windows 的按应用采集，用户按键触发回答，模型直接输出文字。** 例如听授权课程时，选中播放器，听完问题后按一次「回答最近一段」。界面显示正在采集的应用、音量、是否正在发送和停止按钮。长时间播放、多人交谈等场景先验证断句和成本，再考虑全自动回答。

## 供应商选择

| 接口 | 配置与结果 | 建议 |
|---|---|---|
| [阿里云 Qwen-Omni-Realtime](https://help.aliyun.com/zh/model-studio/realtime) | WebSocket 会话使用 `modalities: ["text"]`，读 `response.text.delta`。Qwen3.5-Omni 系列支持语义断句，可用 16 kHz 单声道 PCM | 国内优先试用 qwen3.5-omni-flash-realtime |
| [OpenAI Realtime](https://developers.openai.com/api/docs/guides/realtime-conversations) | 会话或单次响应指定 `output_modalities: ["text"]`，读 `response.output_text.delta`。PCM 输入可用 24 kHz 单声道 | 作为第二个接口，对比中文、代码术语和停顿处理 |

二者均能根据声音内容生成回答，单独的实时转写服务只生成原话。若要显示可编辑的字幕，才需要添加转写。现有 Chat Completions 的 HTTP 地址和模型列表无法直接用来判断实时能力。建议独立配置实时接口、模型和密钥，切换连接时停止上一个会话。

## 系统声音如何接入

- Windows 可通过 [WASAPI Loopback](https://learn.microsoft.com/en-us/windows/win32/coreaudio/loopback-recording) 读取播放设备上的音频流，不需要开麦克风。优先用[微软的按进程采集方案](https://learn.microsoft.com/en-us/samples/microsoft/windows-classic-samples/applicationloopbackaudio-sample/)，该示例要求系统内部版本 20348 或更新。它包含子进程，同一浏览器的其他标签页也可能被采集。在不支持的系统上明确提示，再由用户选择是否采集整个输出设备。
- macOS 通过 [ScreenCaptureKit](https://developer.apple.com/videos/play/wwdc2022/10156/) 按应用捕获音频，需系统授权。现有麦克风权限检查不能替代这个流程。只订阅所需音频，不上传屏幕画面。
- 仅在获得音频使用许可后开启，默认关闭。停止时释放设备、断开连接并清空缓存。采集应用退出时停止，禁止自动切到系统混音。默认不把音频写入文件、日志或历史。

## 两种交互

1. **按需回答，建议先做。** Go 端只在本地保留最近一段声音，例如 30 秒，可调节。用户按键后才将选中片段交给实时模型。界面显示片段时长和云端接收方。超过缓存长度的题目提示用户重新选段。此模式无需在听课全程上传音频。
2. **连续问答，后续实验。** 经用户明确开启后实时发送。使用[语音活动检测](https://developers.openai.com/api/docs/guides/realtime-vad)划分说话轮次，允许等待补充条件和手动触发。检测到停顿不代表出现问题，要处理陈述、重复提问、插话和背景声音。保留暂停与立即停止，限制上下文轮数和单次会话预算。

建议在 Go 新增音频采集层和实时 WebSocket 客户端。音频统一转换为接口所需的采样率及声道，原始音频留在 Go。Wails 仅转发电平、状态、文本增量和错误。前端按任务 ID 绑定回答，截图任务和语音任务分开，避免现在的 `history[0]` 被两个流同时写入。

## 成本示例

按[百炼北京地域公开原价](https://help.aliyun.com/zh/model-studio/qwen3-5-omni-flash-realtime)及[实时计费规则](https://help.aliyun.com/zh/model-studio/realtime)，Qwen3.5-Omni-Flash-Realtime 普通单声道音频每秒 7 tokens，每百万输入音频 tokens 27 元，文本输出每百万 tokens 20 元。

- 一段 30 秒音频加 300 个输出文本 tokens，约 0.0117 元，不含提示词和历史。
- 一小时音频仅计一次输入，约 0.68 元。若每分钟回答一次，完整保留 60 轮历史音频，音频累计计费相当于 1,830 分钟，约 20.75 元，另计文字等费用。该例假设每轮恰好一分钟且无缓存优惠或历史截断。
- 按题结束会话或主动裁剪历史，只保留必要的文字摘要。实际账单用每次响应的 usage 验证。

## 原型验收

用获得许可的中文课程录音测试，至少包括 20 个问题和 10 段无问题陈述，穿插英文技术词、长停顿、通知音。记录从提问结束到首字的中位数与 P95、回答正确率、误触发次数及每小时费用。另测切换耳机、目标进程退出、断网重连和停止后是否仍有音频请求。以上均为待验证项目。
