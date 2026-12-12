# Q-Solver 供应商兼容性

2026-12-12 核对。项目使用 [OpenAI Go v4.7.0](https://github.com/openai/openai-go/releases/tag/v4.7.0) 的 Chat Completions 接口。以下是预设的适配范围和核对入口。仅做了本机模拟请求，未使用各家付费账号逐一实测。

## 怎样确认一个模型可以解题

1. 「刷新列表」请求 `GET /models`。没有列表时，可以手填模型 ID 或部署名。
2. 「测试文本」验证 `POST /chat/completions` 返回非空文本。
3. 「测试图片」通过同一接口发送程序生成的红蓝色块 PNG，要求模型流式返回颜色顺序。测试不读取桌面。格式不同也可能导致测试无法确认。长题、多图和实际账号限额还需单独验证。
4. 解题用 `image_url` 和 Base64 数据，PDF 简历用 [Chat Completions 文件输入](https://developers.openai.com/api/docs/guides/file-inputs) 的 `file.file_data`。支持图片的接口也可能拒绝 PDF，遇到这种情况可粘贴简历文本。

## 预设选择

| 服务与官方资料 | 使用建议 |
| --- | --- |
| [OpenAI](https://developers.openai.com/api/docs/guides/file-inputs) | 选支持 Chat Completions 和视觉的模型。仅支持 Responses 的模型不能通过本应用调用。 |
| [Gemini](https://ai.google.dev/gemini-api/docs/openai)、[通义千问](https://help.aliyun.com/zh/model-studio/compatibility-of-openai-with-dashscope)、[智谱 GLM](https://docs.bigmodel.cn/cn/guide/develop/openai/introduction) | 使用各家的兼容入口。优先选标注支持图片的模型，国内与国际站的地址和 Key 需匹配。 |
| [Claude](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk) | Anthropic 将兼容层定位于评估和对比，部分参数会被忽略。依赖完整能力时需单独接入原生 Messages API。 |
| [Kimi](https://platform.kimi.ai/docs/guide/migrating-from-openai-to-kimi)、[MiniMax](https://platform.minimax.io/docs/api-reference/text-openai-api) | 预设为国内站。链接为国际站兼容说明，国际账号按对应站点文档添加自定义连接。 |
| [DeepSeek](https://api-docs.deepseek.com/)、[Cerebras](https://inference-docs.cerebras.ai/)、[腾讯混元](https://cloud.tencent.com/document/product/1729/111007) | 先核对具体模型是否接受图片，文本连通不足以确认能解答截图。 |
| [火山方舟](https://console.volcengine.com/ark/region:cn-beijing/docs/use-mlp-inference-service)、[硅基流动](https://docs.siliconflow.cn/docs/userguide/quickstart) | 以控制台已开通的模型或推理接入点为准。 |
| [OpenRouter](https://openrouter.ai/docs/quickstart)、[Together](https://docs.together.ai/docs/inference/openai-compatibility)、[Groq](https://console.groq.com/docs/openai) | 保留完整模型 ID，包括供应商前缀。核对所选路由的多模态权限。 |
| [Grok](https://docs.x.ai/docs/overview)、[Mistral](https://docs.mistral.ai/api/endpoint/chat) | 需要允许通过 Chat Completions 调用且接受图片输入的模型。 |
| [Ollama](https://docs.ollama.com/api/openai-compatibility)、[LM Studio](https://lmstudio.ai/docs/developer/openai-compat) | 先启动本地服务并加载视觉模型。默认端口分别为 11434 和 1234，本机免认证服务可留空密钥。 |

## 连接边界

- 自定义地址填写 Base URL，保留服务商指定的版本路径，去掉末尾的 `/chat/completions`。根据 [Go SDK 的传输限制](https://github.com/openai/openai-go)，远程服务需 HTTPS。本应用只为 localhost、127.0.0.1、[::1] 开放 HTTP，不跟随重定向。
- 解题时，SDK 的自动重试已关闭。每条启用的有效连接最多尝试一次，单次超时包括整个流，范围 5 到 600 秒。新题重新从首选开始。已输出部分内容后发生流错误时会清空该次输出，避免拼接不同模型的答案。
- 切换会将截图和提示词重发给下一条连接，可能重复计费。附带简历时只使用首选和勾选「允许简历」的备用接口。请勿将隐私信息直接写进全局提示词。PDF 原文件、手动测试和模型列表请求不会自动切换。
- 旧单接口配置会迁移到首选连接。密钥沿用本地配置文件加密机制，未接入操作系统凭据库。请勿分享配置文件。
