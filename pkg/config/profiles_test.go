package config

import (
	"path/filepath"
	"runtime"
	"testing"
)

func TestProfilesMigrationAndPersistence(t *testing.T) {
	m := ConfigManager{configPath: filepath.Join(t.TempDir(), "config")}
	cfg := NewDefaultConfig()
	cfg.APIKey = "old"
	cfg.Model = "demo"
	cfg.Shortcuts["toggle"] = cfg.Shortcuts["previous"]
	delete(cfg.Shortcuts, "previous")
	if err := m.saveLocked(cfg); err != nil {
		t.Fatal(err)
	}
	if err := m.Load(); err != nil {
		t.Fatal(err)
	}
	cfg = m.Get()
	if len(cfg.Profiles) != 1 || cfg.Profiles[0].APIKey != "old" || !cfg.Profiles[0].Enabled || cfg.Profiles[0].TimeoutSeconds != 90 {
		t.Fatal("migration failed")
	}
	if runtime.GOOS == "windows" && (cfg.Shortcuts["previous"].ComboID != "" || cfg.Shortcuts["toggle"].ComboID != "117") {
		t.Fatal("legacy conflict")
	}
	cfg.Profiles = []Profile{{Name: "off"}, {Name: "primary", Enabled: true, APIKey: "new", Model: "one"}, cfg.Profiles[0], {Enabled: true, Name: "backup", AllowResume: true}}
	cfg.UseResume = true
	cfg.ResumeContent = "data"
	cfg.CustomPrompts = []CustomPrompt{{ID: "custom", Label: "mine", Text: "prompt"}}
	if err := m.UpdateFromJSON(cfg.ToJSON()); err != nil {
		t.Fatal(err)
	}
	if err := m.Load(); err != nil {
		t.Fatal(err)
	}
	cfg = m.Get()
	routes := cfg.Routes()
	if len(routes) != 2 || routes[1].Name != "backup" || cfg.APIKey != "new" || cfg.Model != "one" || cfg.CustomPrompts[0].Text != "prompt" {
		t.Fatal("order or privacy error")
	}
	cfg.UseResume = false
	if len(cfg.Routes()) != 3 {
		t.Fatal("backup missing")
	}
	if err := m.UpdateFromJSON(`{"profiles":[{"enabled":false}]}`); err == nil || m.Get().APIKey != "new" {
		t.Fatal("accepted unusable config")
	}
}

func TestSaveProvidersBeforeModelSelection(t *testing.T) {
	m := ConfigManager{configPath: filepath.Join(t.TempDir(), "config")}
	cfg := NewDefaultConfig()
	cfg.Profiles = []Profile{{Name: "first", BaseURL: "https://one.invalid/v1", APIKey: "k1"}, {Name: "second", BaseURL: "http://localhost:11434/v1"}}
	if err := m.UpdateFromJSON(cfg.ToJSON()); err != nil {
		t.Fatal(err)
	}
	if err := m.Load(); err != nil {
		t.Fatal(err)
	}
	saved := m.Get()
	if len(saved.Profiles) != 2 || saved.APIKey != "k1" || len(saved.Routes()) != 0 {
		t.Fatal("pending providers should be saved without an active route")
	}
	saved.Profiles[1].Enabled = true
	saved.Profiles[1].Model = "vision"
	if err := m.UpdateFromJSON(saved.ToJSON()); err != nil {
		t.Fatal(err)
	}
	got := m.Get()
	if len(got.Routes()) != 1 || got.Model != "vision" || got.APIKey != "" || got.Profiles[0].APIKey != "k1" {
		t.Fatal("mixed up pending and active connections")
	}
}
