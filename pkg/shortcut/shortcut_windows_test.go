//go:build windows

package shortcut

import (
	"Q-Solver/pkg/platform"
	"reflect"
	"syscall"
	"testing"
)

func TestWindowsKeyTransitions(t *testing.T) {
	m := NewManager()
	m.replace(map[string]KeyBinding{"previous": {ComboID: "117"}, "next": {ComboID: "118"}, "toggle": {ComboID: "120"}})
	var actions []string
	m.OnTrigger = func(action string) { actions = append(actions, action) }
	// Check ABI compatibility without registering global hooks or sending any input.
	_ = syscall.NewCallback(m.keyboardHookProc)
	_ = syscall.NewCallback(m.mouseHookProc)
	for _, vk := range []uint32{120, 120, 117, 118} {
		key := &platform.KBDLLHOOKSTRUCT{VkCode: vk}
		if m.keyboardHookProc(0, platform.WM_KEYDOWN, key) != 1 || m.keyboardHookProc(0, platform.WM_KEYDOWN, key) != 1 {
			t.Fatal("missed hotkey")
		}
		m.updateKey(vk, false)
	}
	if !reflect.DeepEqual(actions, []string{"toggle", "toggle", "previous", "next"}) {
		t.Fatal(actions)
	}
	m.StartRecording("toggle")
	m.updateKey(117, true)
	m.updateKey(117, false)
	if len(actions) != 4 || m.actionFor("117") != "previous" {
		t.Fatal("recording changed active bindings")
	}
}
