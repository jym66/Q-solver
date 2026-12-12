package solution

import (
	"Q-Solver/pkg/config"
	"Q-Solver/pkg/llm"
	"context"
	"strings"
	"testing"
)

type capture struct {
	llm.Provider
	messages []llm.Message
}

func (c *capture) GenerateContentStream(_ context.Context, m []llm.Message, _ llm.StreamCallback) (llm.Message, error) {
	c.messages = m
	return llm.NewAssistantMessage("OK"), nil
}
func TestResumeIsOptIn(t *testing.T) {
	cfg := config.NewDefaultConfig()
	cfg.Prompt = "CUSTOM_INSTRUCTION"
	cfg.DomainId = "custom-1"
	cfg.CustomPrompts = []config.CustomPrompt{{ID: "custom-2", Text: "NOT_SELECTED"}, {ID: "custom-1", Text: "PERSONAL_TEMPLATE"}}
	cfg.ResumeContent = "PRIVATE_DATA"
	for _, enabled := range []bool{false, true} {
		cfg.UseResume = enabled
		p := &capture{}
		ok := NewSolver(p).Solve(context.Background(), Request{Config: cfg, Screenshots: []string{"one", "two"}}, Callbacks{})
		if !ok || len(p.messages) != 2 {
			t.Fatal("expected a system and user message")
		}
		system := p.messages[0].Content
		if strings.Contains(system, cfg.ResumeContent) || !strings.Contains(system, cfg.Prompt) || !strings.Contains(system, "PERSONAL_TEMPLATE") || strings.Contains(system, "NOT_SELECTED") {
			t.Fatal("incorrect prompt or private data in system")
		}
		parts := p.messages[1].Parts
		if enabled {
			if len(parts) != 3 || !strings.Contains(parts[0].Text, cfg.ResumeContent) {
				t.Fatal("missing resume")
			}
			parts = parts[1:]
		}
		if len(parts) != 2 || parts[0].Base64 != "one" || parts[1].Base64 != "two" {
			t.Fatal("unexpected data or missing image")
		}
	}
}
