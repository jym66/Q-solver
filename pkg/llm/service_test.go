package llm

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestConnectionSnapshot(t *testing.T) {
	c := Connection{APIKey: "first-key", BaseURL: "https://first.invalid/v1", Model: "a"}
	first, err := c.Provider(true)
	if err != nil {
		t.Fatal(err)
	}
	c = Connection{APIKey: "second-key", BaseURL: "https://second.invalid/v1/", Model: "b"}
	second, err := c.Provider(true)
	if err != nil {
		t.Fatal(err)
	}
	a, b := first.(*OpenAIAdapter).config, second.(*OpenAIAdapter).config
	if a.APIKey != "first-key" || a.BaseURL != "https://first.invalid/v1" || a.Model != "a" || b.BaseURL != "https://second.invalid/v1" || b.APIKey != "second-key" || b.Model != "b" {
		t.Fatal("mixed connection fields")
	}
	for _, bad := range []Connection{{BaseURL: "http://remote.invalid/v1", APIKey: "key"}, {APIKey: "key"}, {BaseURL: "https://example.org"}, {BaseURL: "http://localhost.example.org/v1"}, {BaseURL: "file:///local", APIKey: "key"}} {
		if _, err := bad.Provider(false); err == nil {
			t.Errorf("accepted invalid connection %q", bad.BaseURL)
		}
	}
	local := Connection{BaseURL: "http://localhost:11434/v1"}
	if _, err := local.Provider(false); err != nil {
		t.Fatal(err)
	}
	if _, err := local.Provider(true); err == nil {
		t.Error("empty model accepted")
	}
}

func TestFileAndImageWireFormat(t *testing.T) {
	adapter := &OpenAIAdapter{}
	parts := adapter.toOpenAIParts([]ContentPart{PDFPart("QQ=="), ImagePart("data:image/png;base64,QQ==")})
	data, err := json.Marshal(parts)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`"type":"file"`, `"file_data":"data:application/pdf;base64,QQ=="`, `"type":"image_url"`, `"url":"data:image/png;base64,QQ=="`} {
		if !strings.Contains(string(data), want) {
			t.Errorf("missing %s in %s", want, data)
		}
	}
}
