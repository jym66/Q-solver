package llm

import (
	"Q-Solver/pkg/config"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
)

func TestSDKFailover(t *testing.T) {
	t.Setenv("OPENAI_ORG_ID", "private")
	t.Setenv("OPENAI_PROJECT_ID", "private")
	var firstCalls atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("OpenAI-Organization") != "" || r.Header.Get("OpenAI-Project") != "" {
			t.Error("provider inherited unrelated headers")
		}
		name := strings.Split(r.URL.Path, "/")[1]
		if r.Header.Get("Authorization") != "Bearer test-"+name {
			t.Error("wrong key")
		}
		w.Header().Set("Content-Type", "application/json")
		if r.URL.Path == "/last/v1/models" && r.Method == "GET" {
			fmt.Fprint(w, `{"object":"list","data":[{"id":"demo"}]}`)
			return
		}
		body, _ := io.ReadAll(r.Body)
		if r.URL.Path != "/"+name+"/v1/chat/completions" || r.Method != "POST" || !strings.Contains(string(body), `"model":"`+name+`"`) {
			t.Errorf("unexpected request %s %s", r.URL, body)
		}
		if !strings.Contains(string(body), `"stream":true`) {
			if name != "last" || !strings.Contains(string(body), "OK") {
				t.Error("unexpected text test")
			}
			fmt.Fprint(w, `{"choices":[{"message":{"role":"assistant","content":"OK"}}]}`)
			return
		}
		if strings.Contains(string(body), "data:image/png;base64,") {
			w.Header().Set("Content-Type", "text/event-stream")
			fmt.Fprintln(w, `data: {"choices":[{"delta":{"content":"红蓝"},"finish_reason":"stop"}]}`)
			fmt.Fprint(w, "\ndata: [DONE]\n\n")
			return
		}
		switch name {
		case "first":
			firstCalls.Add(1)
			w.WriteHeader(429)
			fmt.Fprint(w, `{"error":{"message":"rate limit"}}`)
			return
		case "timeout":
			<-r.Context().Done()
			return
		case "broken", "empty", "last":
		default:
			t.Error("unexpected call to " + name)
		}
		w.Header().Set("Content-Type", "text/event-stream")
		if name == "broken" {
			fmt.Fprintln(w, `data: {"choices":[{"delta":{"content":"partial"}}]}`)
			fmt.Fprint(w, "\ndata: invalid\n\n")
			return
		}
		if name == "last" {
			fmt.Fprintln(w, `data: {"choices":[{"delta":{"content":"answer"},"finish_reason":"stop"}]}`)
		}
		fmt.Fprint(w, "\ndata: [DONE]\n\n")
	}))
	defer server.Close()
	profile := func(name string) config.Profile {
		return config.Profile{Name: name, BaseURL: server.URL + "/" + name + "/v1", Model: name, APIKey: "test-" + name, Enabled: name != "disabled", TimeoutSeconds: 1}
	}
	var visited []string
	var chunks string
	provider, err := NewRouteProvider([]config.Profile{profile("first"), profile("disabled"), profile("empty"), profile("broken"), profile("timeout"), profile("last"), profile("unused")}, func(name, model string, n int) {
		visited = append(visited, name)
		if name != model || n != len(visited) {
			t.Error("incorrect attempt metadata")
		}
		chunks = ""
	})
	if err != nil {
		t.Fatal(err)
	}
	result, err := provider.GenerateContentStream(context.Background(), []Message{NewSystemMessage("test")}, func(c StreamChunk) { chunks += c.Content })
	if firstCalls.Load() != 1 || err != nil || result.Content != "answer" || chunks != "answer" || !reflect.DeepEqual(visited, []string{"first", "empty", "broken", "timeout", "last"}) {
		t.Fatalf("result %v, visited %v, err %v", result, visited, err)
	}
	last, err := connectionFor(profile("last")).Provider(true)
	if err != nil {
		t.Fatal(err)
	}
	if ids, err := last.GetModels(context.Background()); err != nil || !reflect.DeepEqual(ids, []string{"demo"}) {
		t.Fatalf("models %v %v", ids, err)
	}
	if err := last.TestChat(context.Background()); err != nil {
		t.Fatal(err)
	}
	if err := TestVision(context.Background(), last); err != nil {
		t.Fatal(err)
	}
}

func TestNoFailoverOnCancel(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	p := config.Profile{Enabled: true, BaseURL: "http://localhost:1234/v1", Model: "demo"}
	attempts := 0
	r, err := NewRouteProvider([]config.Profile{p, p}, func(string, string, int) { attempts++; cancel() })
	if err != nil {
		t.Fatal(err)
	}
	_, err = r.GenerateContentStream(ctx, nil, nil)
	if !errors.Is(err, context.Canceled) || attempts != 1 {
		t.Fatal(attempts, err)
	}
}
