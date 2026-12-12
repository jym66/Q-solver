package llm

import (
	"Q-Solver/pkg/config"
	"errors"
	"net/url"
	"strings"
)

// Connection is a single snapshot of the settings being edited. Never mix its
// key with the address of the last saved provider.
type Connection struct {
	BaseURL string `json:"baseURL"`
	APIKey  string `json:"apiKey"`
	Model   string `json:"model"`
}

func (c Connection) Provider(requireModel bool) (Provider, error) {
	base := strings.TrimRight(strings.TrimSpace(c.BaseURL), "/")
	u, err := url.Parse(base)
	if err != nil || u.Hostname() == "" || (u.Scheme != "https" && u.Scheme != "http") || u.User != nil || u.RawQuery != "" || u.Fragment != "" {
		return nil, errors.New("请填写完整的 HTTP(S) 接口地址，不含账号、查询参数或片段")
	}
	key := strings.TrimSpace(c.APIKey)
	switch strings.ToLower(u.Hostname()) {
	case "localhost", "127.0.0.1", "::1":
		if key == "" {
			key = "local"
		}
	default:
		if u.Scheme != "https" {
			return nil, errors.New("远程接口必须使用 HTTPS，仅本机回环地址支持 HTTP")
		}
		if key == "" {
			return nil, errors.New("请填写 API Key")
		}
	}
	model := strings.TrimSpace(c.Model)
	if requireModel && model == "" {
		return nil, errors.New("请先选择模型")
	}
	return NewOpenAIAdapter(&config.Config{BaseURL: base, APIKey: key, Model: model}), nil
}
