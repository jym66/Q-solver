package llm

import (
	"Q-Solver/pkg/config"
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
)

type route struct {
	config.Profile
	provider Provider
}

// RouteProvider retries solving only. Model discovery, tests and PDF uploads use a single connection.
type RouteProvider struct {
	Provider
	routes []route
	notify func(name, model string, attempt int)
}

func NewRouteProvider(routes []config.Profile, notify func(string, string, int)) (*RouteProvider, error) {
	var active []route
	var problem error
	for _, r := range routes {
		if !r.Enabled {
			continue
		}
		p, err := connectionFor(r).Provider(true)
		if err != nil {
			problem = err
			continue
		}
		active = append(active, route{r, p})
	}
	if len(active) == 0 {
		if problem != nil {
			return nil, problem
		}
		return nil, errors.New("请启用至少一个接口")
	}
	return &RouteProvider{Provider: active[0].provider, routes: active, notify: notify}, nil
}

func connectionFor(p config.Profile) Connection {
	return Connection{APIKey: p.APIKey, BaseURL: p.BaseURL, Model: p.Model}
}

func (p *RouteProvider) GenerateContentStream(ctx context.Context, messages []Message, onChunk StreamCallback) (Message, error) {
	var failures []string
	for i, r := range p.routes {
		if ctx.Err() != nil {
			return Message{}, ctx.Err()
		}
		name := r.Name
		if name == "" {
			name = fmt.Sprintf("接口 %d", i+1)
		}
		if p.notify != nil {
			p.notify(name, r.Model, i+1)
		}
		timeout := r.TimeoutSeconds
		if timeout <= 0 {
			timeout = 90
		}
		attempt, cancel := context.WithTimeout(ctx, time.Duration(timeout)*time.Second)
		answer, err := r.provider.GenerateContentStream(attempt, messages, onChunk)
		if attempt.Err() != nil {
			err = attempt.Err()
		}
		cancel()
		if ctx.Err() != nil {
			return Message{}, ctx.Err()
		}
		if err == nil && strings.TrimSpace(answer.Content) != "" {
			return answer, nil
		}
		if err == nil {
			err = errors.New("未返回正文")
		}
		if errors.Is(err, context.DeadlineExceeded) {
			err = errors.New("请求超时")
		}
		failures = append(failures, name+"："+err.Error())
	}
	return Message{}, errors.New(strings.Join(failures, " · "))
}
