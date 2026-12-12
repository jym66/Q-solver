package llm

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"net/http"
	"strings"

	"Q-Solver/pkg/config"
	"Q-Solver/pkg/logger"

	openai "github.com/openai/openai-go/v4"
	"github.com/openai/openai-go/v4/option"
)

type OpenAIAdapter struct {
	client *openai.Client
	config *config.Config
}

func NewOpenAIAdapter(cfg *config.Config) *OpenAIAdapter {
	baseURL := strings.TrimSpace(cfg.BaseURL)
	if baseURL == "" {
		baseURL = "https://api.openai.com/v1"
	}

	opts := []option.RequestOption{
		option.WithAPIKey(cfg.APIKey),
		option.WithMaxRetries(0),
		option.WithHeaderDel("OpenAI-Organization"),
		option.WithHeaderDel("OpenAI-Project"),
		option.WithBaseURL(baseURL),
		option.WithHTTPClient(&http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}),
	}

	// SDK v4 requires explicit opt-in for direct loopback HTTP (Ollama, LM Studio).
	if strings.HasPrefix(baseURL, "http://") {
		opts = append(opts, option.WithUnsafeAllowHTTP())
	}
	client := openai.NewClient(opts...)

	return &OpenAIAdapter{
		client: &client,
		config: cfg,
	}
}

func (a *OpenAIAdapter) toOpenAIMessages(messages []Message) []openai.ChatCompletionMessageParamUnion {
	result := make([]openai.ChatCompletionMessageParamUnion, 0, len(messages))

	for _, msg := range messages {
		switch msg.Role {
		case RoleSystem:
			result = append(result, openai.SystemMessage(msg.Content))

		case RoleUser:
			if len(msg.Parts) > 0 {
				result = append(result, openai.UserMessage(a.toOpenAIParts(msg.Parts)))
			} else {
				result = append(result, openai.UserMessage(msg.Content))
			}

		case RoleAssistant:
			result = append(result, openai.AssistantMessage(msg.Content))
		}
	}

	return result
}

func (a *OpenAIAdapter) toOpenAIParts(parts []ContentPart) []openai.ChatCompletionContentPartUnionParam {
	result := make([]openai.ChatCompletionContentPartUnionParam, 0, len(parts))

	for _, part := range parts {
		switch part.Type {
		case ContentText:
			result = append(result, openai.TextContentPart(part.Text))
		case ContentPDF:
			result = append(result, openai.FileContentPart(openai.ChatCompletionContentPartFileFileParam{
				Filename: openai.String("resume.pdf"), FileData: openai.String(part.Base64),
			}))
		case ContentImage:
			result = append(result, openai.ImageContentPart(openai.ChatCompletionContentPartImageImageURLParam{
				URL: part.Base64,
			}))
		}
	}

	return result
}

func (a *OpenAIAdapter) GenerateContentStream(ctx context.Context, messages []Message, onChunk StreamCallback) (Message, error) {
	openaiMessages := a.toOpenAIMessages(messages)

	stream := a.client.Chat.Completions.NewStreaming(ctx, openai.ChatCompletionNewParams{
		Model:    a.config.Model,
		Messages: openaiMessages,
	})

	defer stream.Close()

	var fullContent strings.Builder
	var fullThinking strings.Builder

	for stream.Next() {
		evt := stream.Current()

		if len(evt.Choices) > 0 {
			if thinkingRaw, ok := evt.Choices[0].Delta.JSON.ExtraFields["reasoning"]; ok {
				a.handleThinkingChunk(thinkingRaw.Raw(), &fullThinking, onChunk)
			} else if thinkingRaw, ok := evt.Choices[0].Delta.JSON.ExtraFields["reasoning_content"]; ok {
				a.handleThinkingChunk(thinkingRaw.Raw(), &fullThinking, onChunk)
			}

			content := evt.Choices[0].Delta.Content
			if content != "" {
				fullContent.WriteString(content)
				if onChunk != nil {
					onChunk(StreamChunk{Type: ChunkContent, Content: content})
				}
			}
		}
	}

	if err := stream.Err(); err != nil {
		return Message{}, a.parseError(err)
	}

	return Message{
		Role:     RoleAssistant,
		Content:  fullContent.String(),
		Thinking: fullThinking.String(),
	}, nil
}

func (a *OpenAIAdapter) handleThinkingChunk(rawJSON string, builder *strings.Builder, onChunk StreamCallback) {
	var decoded string
	if err := json.Unmarshal([]byte(rawJSON), &decoded); err != nil {
		logger.Printf("解析思考过程失败: %v", err)
		return
	}
	builder.WriteString(decoded)
	if onChunk != nil {
		onChunk(StreamChunk{Type: ChunkThinking, Content: decoded})
	}
}

func (a *OpenAIAdapter) parseError(err error) error {
	if errors.Is(err, context.DeadlineExceeded) {
		return errors.New("请求超时，请检查接口地址和网络连接")
	}
	if errors.Is(err, context.Canceled) {
		return context.Canceled
	}
	var apiErr *openai.Error
	if errors.As(err, &apiErr) {
		switch apiErr.StatusCode {
		case 401, 403:
			return errors.New("认证失败，请检查该服务商的密钥和权限")
		case 404:
			return errors.New("未找到接口或模型，请检查地址与模型 ID")
		case 429:
			return errors.New("请求受限，请检查额度或稍后重试")
		}
		if apiErr.Message != "" {
			return fmt.Errorf("HTTP %d · %s", apiErr.StatusCode, strings.ReplaceAll(apiErr.Message, a.config.APIKey, "***"))
		}
		return fmt.Errorf("接口返回 HTTP %d", apiErr.StatusCode)
	}
	return errors.New("请求失败，请检查网络或接口地址")
}

// TestVision uses synthetic pixels only. It never reads the desktop.
func TestVision(ctx context.Context, provider Provider) error {
	img := image.NewRGBA(image.Rect(0, 0, 96, 64))
	for y := 0; y < 64; y++ {
		for x := 0; x < 96; x++ {
			c := color.RGBA{R: 255, A: 255}
			if x >= 48 {
				c = color.RGBA{B: 255, A: 255}
			}
			img.SetRGBA(x, y, c)
		}
	}
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		return err
	}
	msg := NewMultiPartMessage(RoleUser, []ContentPart{
		TextPart("从左到右识别图片中两块区域的颜色。只输出两个中文颜色字，不要标点或解释。"),
		ImagePart("data:image/png;base64," + base64.StdEncoding.EncodeToString(b.Bytes())),
	})
	result, err := provider.GenerateContentStream(ctx, []Message{msg}, nil)
	if err != nil {
		return err
	}
	text := strings.NewReplacer("色", "", " ", "", "，", "", ",", "", "、", "", "。", "", "\n", "").Replace(result.Content)
	if !strings.Contains(text, "红蓝") {
		return errors.New("未正确识别测试图，暂时无法确认图片能力")
	}
	return nil
}

func (a *OpenAIAdapter) TestChat(ctx context.Context) error {
	resp, err := a.client.Chat.Completions.New(ctx, openai.ChatCompletionNewParams{
		Model: a.config.Model,
		Messages: []openai.ChatCompletionMessageParamUnion{
			openai.UserMessage("只回复 OK"),
		},
	})
	if err != nil {
		return a.parseError(err)
	}
	if len(resp.Choices) == 0 || strings.TrimSpace(resp.Choices[0].Message.Content) == "" {
		return errors.New("接口没有返回对话结果")
	}
	return nil
}

func (a *OpenAIAdapter) GenerateContent(ctx context.Context, model string, messages []Message) (Message, error) {
	if model == "" {
		model = a.config.Model
	}

	openaiMessages := a.toOpenAIMessages(messages)

	resp, err := a.client.Chat.Completions.New(ctx, openai.ChatCompletionNewParams{
		Model:    model,
		Messages: openaiMessages,
	})

	if err != nil {
		return Message{}, a.parseError(err)
	}

	content := ""
	if len(resp.Choices) > 0 {
		content = resp.Choices[0].Message.Content
	}

	return Message{
		Role:    RoleAssistant,
		Content: content,
	}, nil
}

func (a *OpenAIAdapter) GetModels(ctx context.Context) ([]string, error) {
	resp, err := a.client.Models.List(ctx)
	if err != nil {
		logger.Println("获取模型失败")
		return nil, a.parseError(err)
	}

	var models []string
	for _, m := range resp.Data {
		models = append(models, m.ID)
	}
	return models, nil
}
