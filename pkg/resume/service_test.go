package resume

import (
	"strings"
	"testing"
)

func TestReadPDF(t *testing.T) {
	for _, s := range []string{"", "fake.pdf", "%PDF-" + strings.Repeat("x", 5<<20)} {
		if _, err := readPDF(strings.NewReader(s)); err == nil {
			t.Error("should reject invalid or oversized file")
		}
	}
	if _, err := readPDF(strings.NewReader("%PDF-1.7")); err != nil {
		t.Fatal(err)
	}
}
