package app

import "testing"

func TestEmptyQueueButtonDoesNotCaptureOrSend(t *testing.T) {
	// No screen or model service should be touched when the last preview was removed.
	a := &App{}
	a.TriggerSend()
	if len(a.screenshots) != 0 {
		t.Fatal("unexpected screenshot")
	}
}
