//go:build windows

package shortcut

import (
	"Q-Solver/pkg/logger"
	"Q-Solver/pkg/platform"
	"runtime"
	"sync"
	"syscall"
	"unsafe"
)

type Manager struct {
	hHook           uintptr
	hMouseHook      uintptr
	recordingKeyFor string
	maxComboKeys    map[uint32]bool
	heldKeys        map[uint32]bool

	// Callbacks
	OnTrigger           func(action string)
	OnRecord            func(action string, keyName string, comboID string)
	OnRecordingComplete func(action string, keyName string, comboID string)
	OnError             func(msg string)

	// Configuration
	bindings
	recordMu sync.Mutex
}

func NewManager() *Manager {
	return &Manager{
		heldKeys:     make(map[uint32]bool),
		maxComboKeys: make(map[uint32]bool),
	}
}

func (m *Manager) Start() {
	// Keep slow operations such as capturing the desktop off the hook thread.
	actions := make(chan string, 32)
	trigger := m.OnTrigger
	m.OnTrigger = func(action string) {
		select {
		case actions <- action:
		default:
			logger.Println("快捷键处理繁忙")
		}
	}
	go func() {
		for action := range actions {
			if trigger != nil {
				trigger(action)
			}
		}
	}()
	go func() { defer close(actions); m.installHooks() }()
}

func (m *Manager) Stop() {
	if m.hHook != 0 {
		if platform.UnhookWindowsHookEx(m.hHook) {
			logger.Println("卸载键盘Hook成功")
		} else {
			logger.Println("卸载键盘Hook失败")
		}
		m.hHook = 0
	}
	if m.hMouseHook != 0 {
		if platform.UnhookWindowsHookEx(m.hMouseHook) {
			logger.Println("卸载鼠标Hook成功")
		} else {
			logger.Println("卸载鼠标Hook失败")
		}
		m.hMouseHook = 0
	}
}

func (m *Manager) StartRecording(action string) {
	m.recordMu.Lock()
	defer m.recordMu.Unlock()
	m.recordingKeyFor = action
	m.maxComboKeys = make(map[uint32]bool)
	logger.Printf("开始录制快捷键: %s\n", action)
}

func (m *Manager) StopRecording() {
	m.recordMu.Lock()
	defer m.recordMu.Unlock()
	m.recordingKeyFor = ""
	logger.Println("停止录制快捷键")
}

func (m *Manager) installHooks() {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	// 获取模块句柄
	hMod := platform.GetModuleHandle("")

	// 创建键盘回调
	kbdCallback := syscall.NewCallback(m.keyboardHookProc)
	// 安装键盘钩子
	m.hHook = platform.SetWindowsHookEx(platform.WH_KEYBOARD_LL, kbdCallback, hMod, 0)
	if m.hHook == 0 {
		logger.Println("安装键盘钩子失败")
	}

	// 创建鼠标回调
	mouseCallback := syscall.NewCallback(m.mouseHookProc)
	// 安装鼠标钩子
	m.hMouseHook = platform.SetWindowsHookEx(platform.WH_MOUSE_LL, mouseCallback, hMod, 0)
	if m.hMouseHook == 0 {
		logger.Println("安装鼠标钩子失败")
	}

	if m.hHook == 0 && m.hMouseHook == 0 {
		return
	}

	// 消息循环
	var msg platform.MSG
	for platform.GetMessage(&msg, 0, 0, 0) > 0 {
		// 保持线程活跃以处理钩子消息
	}
}

func (m *Manager) keyboardHookProc(code int, event uintptr, key *platform.KBDLLHOOKSTRUCT) uintptr {
	if code >= 0 {
		switch event {
		case platform.WM_KEYDOWN, platform.WM_SYSKEYDOWN:
			if m.updateKey(key.VkCode, true) {
				return 1
			}
		case platform.WM_KEYUP, platform.WM_SYSKEYUP:
			if m.updateKey(key.VkCode, false) {
				return 1
			}
		}
	}
	return platform.CallNextHookEx(0, code, event, uintptr(unsafe.Pointer(key)))
}

func (m *Manager) mouseHookProc(code int, event uintptr, mouse *platform.MSLLHOOKSTRUCT) uintptr {
	if code >= 0 && (event == platform.WM_XBUTTONDOWN || event == platform.WM_XBUTTONUP) {
		var key uint32
		switch mouse.MouseData >> 16 {
		case 1:
			key = platform.VK_XBUTTON1
		case 2:
			key = platform.VK_XBUTTON2
		}
		if key != 0 && m.updateKey(key, event == platform.WM_XBUTTONDOWN) {
			return 1
		}
	}
	return platform.CallNextHookEx(0, code, event, uintptr(unsafe.Pointer(mouse)))
}

// Both hooks run on the same OS thread. Release the lock before forwarding
// the event to the next hook. Recording can also be changed by the UI.
func (m *Manager) updateKey(key uint32, down bool) bool {
	m.recordMu.Lock()
	if !down {
		defer m.recordMu.Unlock()
		delete(m.heldKeys, key)
		if m.recordingKeyFor == "" {
			return false
		}
		if len(m.heldKeys) == 0 {
			m.finishRecording()
		}
		return true
	}
	repeat := m.heldKeys[key]
	m.heldKeys[key] = true
	// --- 录制模式 ---
	if m.recordingKeyFor != "" {
		defer m.recordMu.Unlock()
		// 更新最大按键组合
		if len(m.heldKeys) >= len(m.maxComboKeys) {
			m.maxComboKeys = make(map[uint32]bool)
			for k, v := range m.heldKeys {
				m.maxComboKeys[k] = v
			}
		}

		// 实时发给前端显示
		readableName := GetReadableName(m.maxComboKeys)
		if m.OnRecord != nil {
			m.OnRecord(m.recordingKeyFor, readableName, GetComboID(m.maxComboKeys))
		}
		return true // 吞掉按键
	}

	m.recordMu.Unlock()
	// --- 正常模式 ---
	// 将当前按下的所有键生成 ID，去配置里查
	currentComboID := GetComboID(m.heldKeys)
	if action := m.actionFor(currentComboID); action != "" {
		if repeat && (action == "toggle" || action == "previous" || action == "next" || action == "clickthrough" || action == "send" || action == "screenshot" || action == "delete") {
			return true
		}
		// 检查是否包含 Alt 键 (VK_MENU=18, VK_LMENU=164, VK_RMENU=165)
		// 或者 Win 键 (VK_LWIN=91, VK_RWIN=92)
		// 如果包含这些键，且其他键被我们吞掉了，Windows 会认为用户只按了 Alt/Win，从而激活菜单栏或开始菜单
		hasAlt := m.heldKeys[18] || m.heldKeys[164] || m.heldKeys[165]
		hasWin := m.heldKeys[91] || m.heldKeys[92]

		if hasAlt || hasWin {
			// 模拟按下并松开 Ctrl 键，防止 Windows 激活菜单栏/开始菜单
			// VK_CONTROL = 0x11, KEYEVENTF_KEYUP = 0x0002
			platform.KeybdEvent(platform.VK_CONTROL, 0, 0, 0)
			platform.KeybdEvent(platform.VK_CONTROL, 0, 2, 0)
		}

		if m.OnTrigger != nil {
			m.OnTrigger(action)
		}
		return true // 吞掉按键
	}
	return false
}

func (m *Manager) finishRecording() {

	// 如果没有按任何键（比如直接点击录制然后点别的），忽略
	if len(m.maxComboKeys) == 0 {
		m.recordingKeyFor = ""
		return
	}

	comboID := GetComboID(m.maxComboKeys)
	readableName := GetReadableName(m.maxComboKeys)
	action := m.recordingKeyFor

	// 退出录制模式
	m.recordingKeyFor = ""
	m.maxComboKeys = nil

	// 异步调用回调，避免阻塞 Hook 线程
	if callback := m.OnRecordingComplete; callback != nil {
		go callback(action, readableName, comboID)
	}
}
