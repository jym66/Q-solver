package config

import (
	"fmt"
	"strings"
)

type Profile struct {
	Name           string `json:"name"`
	BaseURL        string `json:"baseURL"`
	APIKey         string `json:"apiKey"`
	Model          string `json:"model"`
	TimeoutSeconds int    `json:"timeoutSeconds"`
	Enabled        bool   `json:"enabled"`
	AllowResume    bool   `json:"allowResume"`
}

type CustomPrompt struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Text  string `json:"text"`
}

// Preserve single-endpoint installations. The old scalar fields mirror the
// first enabled endpoint for older clients and the status panel.
func (c *Config) NormalizeProfiles() error {
	if len(c.Profiles) == 0 {
		c.Profiles = []Profile{{BaseURL: c.BaseURL, APIKey: c.APIKey, Model: c.Model, TimeoutSeconds: 90, Enabled: true}}
	}
	first := -1
	hasModel := false
	for i := range c.Profiles {
		p := &c.Profiles[i]
		p.Name = strings.TrimSpace(p.Name)
		p.APIKey = strings.TrimSpace(p.APIKey)
		p.BaseURL = strings.TrimRight(strings.TrimSpace(p.BaseURL), "/")
		p.Model = strings.TrimSpace(p.Model)
		if p.TimeoutSeconds == 0 {
			p.TimeoutSeconds = 90
		}
		if p.TimeoutSeconds < 5 || p.TimeoutSeconds > 600 {
			return fmt.Errorf("接口 %d 的超时需为 5 到 600 秒", i+1)
		}
		hasModel = hasModel || p.Model != ""
		if p.Enabled && first < 0 {
			first = i
		}
	}
	// Credentials can be saved before a model is chosen. No route is
	// enabled in this state, but keep the first connection for onboarding.
	if first < 0 && !hasModel && c.Profiles[0].BaseURL != "" {
		first = 0
	}
	if first < 0 {
		return fmt.Errorf("请至少启用一个接口")
	}
	p := c.Profiles[first]
	c.APIKey, c.Model, c.BaseURL = p.APIKey, p.Model, p.BaseURL
	return nil
}

func (c Config) Routes() []Profile {
	if len(c.Profiles) == 0 {
		_ = c.NormalizeProfiles()
	}
	var routes []Profile
	for _, p := range c.Profiles {
		if !p.Enabled {
			continue
		}
		if len(routes) > 0 && c.UseResume && c.ResumeContent != "" && !p.AllowResume {
			continue
		}
		routes = append(routes, p)
	}
	return routes
}
