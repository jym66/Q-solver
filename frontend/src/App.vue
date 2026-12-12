<template>
  <TopBar />

  <WelcomeView v-if="workspace.home" />
  <SolveView v-else />

  <ScreenshotDock v-if="!workspace.home" />
  <SettingsModal />

  <div id="toast-container">
    <div v-for="(t, i) in ui.toasts" :key="t.id || i" class="toast" :class="[t.type, { show: t.show }]">
      <Icon :name="toastIcon(t.type)" :size="14" class="toast-icon" />
      <span>{{ t.text }}</span>
    </div>
  </div>

  <div class="disclaimer">Q-Solver 的回答仅供参考。</div>

  <ResizeHandle />
</template>

<script setup>
import { onMounted, watch } from 'vue'
import TopBar from './components/TopBar.vue'
import WelcomeView from './components/WelcomeView.vue'
import SolveView from './components/SolveView.vue'
import ScreenshotDock from './components/ScreenshotDock.vue'
import SettingsModal from './components/SettingsModal.vue'
import ResizeHandle from './components/ResizeHandle.vue'
import Icon from './components/Icon.vue'

import { useUIStore } from './stores/ui'
import { useSettingsStore } from './stores/settings'
import { useSolutionStore } from './stores/solution'
import { on } from './services/events'
import { useWorkspaceStore } from './stores/workspace'
import { initCodeBlockInteractions } from './utils/markdown-latex'

const ui = useUIStore()
const settingsStore = useSettingsStore()
const solution = useSolutionStore()
const workspace = useWorkspaceStore()

watch(() => settingsStore.settings.profiles, () => {
  if (!solution.running) workspace.lastRun = null
})

function toastIcon(type) {
  if (type === 'error') return 'x-circle'
  if (type === 'success') return 'check-circle'
  if (type === 'warning') return 'alert-triangle'
  return 'info'
}

onMounted(() => {
  initCodeBlockInteractions()

  settingsStore.loadSettings()
  on('screenshot-taken', img => workspace.shots.push(img))
  on('screenshot-removed', index => workspace.shots.splice(index, 1))
  on('screenshots-cleared', () => { workspace.shots = [] })

  on('key-recorded', ({action, keyName}) => {
    if (settingsStore.recordingAction === action) settingsStore.recordingText = keyName
  })
  on('shortcut-recorded', (action, keyName, comboID) => {
    if (settingsStore.recordingAction !== action) return
    const conflict = settingsStore.shortcutActions.find(item =>
      item.action !== action && settingsStore.tempShortcuts[item.action]?.vkCode === comboID)
    if (conflict) ui.showToast('该组合键已用于「' + conflict.label + '」')
    else settingsStore.tempShortcuts[action] = {keyName, vkCode:comboID}
    settingsStore.recordingAction = null
    settingsStore.recordingText = ''
  })

  on('history-switch', direction => {
    if (!ui.showSettings && solution.history.length) {
      workspace.viewingHome = false
      solution.switchHistory(direction)
    }
  })

  on('user-message', (screenshot) => solution.setUserScreenshot(screenshot))

  on('start-solving', workspace.start)
  on('solution-route', workspace.route)
  on('solution', data => {
    workspace.finish()
    solution.handleSolution(data)
  })

  on('copy-code', () => ui.showToast('已复制', 'success'))

  on('click-through-state', (enabled) => {
    ui.isClickThrough = enabled
    const el = document.getElementById('main-interface')
    if (el) el.style.pointerEvents = enabled ? 'none' : 'auto'
  })

  on('scroll-content', (direction) => {
    const el = document.getElementById('content')
    if (!el) return
    el.scrollBy({ top: direction === 'up' ? -50 : 50, behavior: 'smooth' })
  })

  on('solution-stream-start', () => {
    solution.handleStreamStart()
  })

  on('solution-stream-chunk', (token) => solution.handleStreamChunk(token))
  on('solution-stream-thinking', (token) => solution.handleThinkingChunk(token))

  on('solution-error', (rawErrMsg) => {
    if (rawErrMsg && (rawErrMsg.includes('context canceled') || rawErrMsg.includes('canceled'))) {
      handleUserCancellation()
      return
    }
    let title = '请求出错'
    let desc = rawErrMsg || '未知错误'
    const icon = 'x-circle'
    try {
      const errObj = JSON.parse(rawErrMsg)
      if (errObj.message) desc = errObj.message
      if (errObj.statusCode) title = `错误 ${errObj.statusCode}`
    } catch (_) {}
    workspace.finish(desc)
    const usedInline = solution.handleInlineError({ title, desc, icon })
    if (!usedInline) {
      Object.assign(solution.errorState, { show: true, title, desc, icon, rawError: rawErrMsg, showDetails: false })
      solution.isLoading = false
    }
  })

  function handleUserCancellation() {
    solution.handleInlineError({ title: '已停止', desc: '本次请求已取消', icon: 'info' })
    workspace.finish('', true)
  }

  on('require-api-key', () => {
    if (!ui.showSettings) settingsStore.openSettings()
    ui.activeTab = 'api'
    ui.showToast('请先配置 API Key', 'warning')
  })

  on('open-settings', (tab) => {
    if (!ui.showSettings) settingsStore.openSettings()
    if (tab) ui.activeTab = tab
  })

  on('toast', (msg) => {
    ui.showToast(msg)
  })

  document.addEventListener('keydown', event => {
    if (
      event.key === 'F12' ||
      (event.ctrlKey && event.shiftKey && event.key === 'I') ||
      (event.ctrlKey && event.shiftKey && event.key === 'J') ||
      (event.ctrlKey && event.key === 'U')
    ) {
      event.preventDefault()
    }
  })
})
</script>

<style scoped>
.disclaimer {
  text-align: center;
  font-size: 10px;
  color: var(--text-muted);
  padding: 2px 0 0;
  pointer-events: none;
  user-select: none;
  flex-shrink: 0;
  letter-spacing: 0.3px;
  opacity: 0.7;
}
</style>
