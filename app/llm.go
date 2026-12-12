package app

import (
	"Q-Solver/pkg/llm"
	"context"
	"time"
)

func (a *App) TestConnection(c llm.Connection, vision bool) string {
	provider, err := c.Provider(true)
	if err != nil {
		return err.Error()
	}
	ctx, cancel := context.WithTimeout(a.ctx, 20*time.Second)
	defer cancel()
	if vision {
		err = llm.TestVision(ctx, provider)
	} else {
		err = provider.TestChat(ctx)
	}
	if err != nil {
		return err.Error()
	}
	return ""
}

func (a *App) GetModels(c llm.Connection) ([]string, error) {
	provider, err := c.Provider(false)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(a.ctx, 20*time.Second)
	defer cancel()
	return provider.GetModels(ctx)
}
