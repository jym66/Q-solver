package app

import (
	"Q-Solver/pkg/llm"
	"context"
	"time"
)

func (a *App) SelectResume() (string, error) {
	return a.resumeService.Select(a.ctx)
}

func (a *App) ParseResume(c llm.Connection, filename string) (string, error) {
	provider, err := c.Provider(true)
	if err != nil {
		return "", err
	}
	ctx, cancel := context.WithTimeout(a.ctx, 90*time.Second)
	defer cancel()
	return a.resumeService.Parse(ctx, provider, filename)
}

func (a *App) ClearResume() {
	a.resumeService.Clear()
}
