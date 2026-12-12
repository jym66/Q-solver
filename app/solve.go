package app

import (
	"Q-Solver/pkg/config"
	"Q-Solver/pkg/llm"
	"Q-Solver/pkg/solution"
)

const MaxScreenshots = 3

func (a *App) capture(cfg config.Config) (string, bool) {
	preview, err := a.GetScreenshotPreview(cfg.CompressionQuality, cfg.Sharpening, cfg.Grayscale, cfg.NoCompression, cfg.ScreenshotMode, cfg.ScreenshotMaxEdge)
	if err != nil {
		a.EmitEvent("toast", "截图失败："+err.Error())
		return "", false
	}
	return preview.Base64, true
}

func (a *App) TriggerScreenshot() {
	a.screenshotMu.Lock()
	defer a.screenshotMu.Unlock()
	if a.taskManager.HasRunningTask() {
		a.EmitEvent("toast", "正在处理中，请稍候")
		return
	}
	if len(a.screenshots) >= MaxScreenshots {
		a.EmitEvent("toast", "最多保留 3 张截图，请先发送或删除")
		return
	}
	if img, ok := a.capture(a.configManager.Get()); ok {
		a.screenshots = append(a.screenshots, img)
		a.EmitEvent("screenshot-taken", img, len(a.screenshots))
	}
}

func (a *App) RemoveScreenshot(index int) {
	a.screenshotMu.Lock()
	defer a.screenshotMu.Unlock()
	if index == -1 {
		index = len(a.screenshots) - 1
	}
	if index < 0 || index >= len(a.screenshots) {
		return
	}
	a.screenshots = append(a.screenshots[:index], a.screenshots[index+1:]...)
	a.EmitEvent("screenshot-removed", index, len(a.screenshots))
}

func (a *App) RemoveLastScreenshot() { a.RemoveScreenshot(-1) }

func (a *App) ClearScreenshots() {
	a.screenshotMu.Lock()
	defer a.screenshotMu.Unlock()
	a.screenshots = nil
	a.EmitEvent("screenshots-cleared")
}

// TriggerSend sends only queued screenshots, even if the user removed the
// last screenshot just before a click reached the backend.
func (a *App) TriggerSend() { a.send(false) }

// TriggerSolve preserves the existing capture-and-send keyboard shortcut.
func (a *App) TriggerSolve() { a.send(true) }

func (a *App) send(captureIfEmpty bool) {
	a.screenshotMu.Lock()
	defer a.screenshotMu.Unlock()
	if !captureIfEmpty && len(a.screenshots) == 0 {
		return
	}
	if a.taskManager.HasRunningTask() {
		a.EmitEvent("toast", "正在处理中，请稍候")
		return
	}
	cfg := a.configManager.Get()
	provider, err := llm.NewRouteProvider(cfg.Routes(), func(name, model string, attempt int) {
		a.EmitEvent("solution-route", name, model, attempt)
	})
	if err != nil {
		a.EmitEvent("toast", err.Error())
		if cfg.Model == "" && (cfg.APIKey != "" || len(cfg.Routes()) == 0) {
			a.EmitEvent("open-settings", "model")
		} else {
			a.EmitEvent("open-settings", "api")
		}
		return
	}
	if len(a.screenshots) == 0 {
		img, ok := a.capture(cfg)
		if !ok {
			return
		}
		a.screenshots = []string{img}
	}
	req := solution.Request{Config: cfg, Screenshots: a.screenshots}
	a.screenshots = nil
	ctx, id := a.taskManager.StartTask("solve")
	a.EmitEvent("start-solving")
	a.EmitEvent("user-message", req.Screenshots)
	go func() {
		defer a.taskManager.CompleteTask(id)
		solution.NewSolver(provider).Solve(ctx, req, solution.Callbacks{EmitEvent: a.EmitEvent})
	}()
}

func (a *App) TriggerDeleteScreenshot() {
	a.RemoveLastScreenshot()
}

func (a *App) CancelRunningTask() bool {
	return a.taskManager.CancelCurrentTask()
}

func (a *App) IsInterruptThinkingEnabled() bool {
	return a.configManager.Get().InterruptThinking
}
