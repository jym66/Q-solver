import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { useSettingsStore } from './settings'
import { useSolutionStore } from './solution'
import { useUIStore } from './ui'
import { api } from '../services/api'
import { endpointFor } from '../utils/modelCapabilities'

export const useWorkspaceStore = defineStore('workspace', () => {
  const ui = useUIStore()
  const prefs = useSettingsStore()
  const solution = useSolutionStore()
  const viewingHome = ref(true)
  const home = computed(() => viewingHome.value || !solution.history.length)
  const shots = ref([])
  const pending = ref('')
  const lastRun = ref(null)
  const config = prefs.settings
  const primary = computed(() => config.profiles.find(p => p.enabled))
  const provider = computed(() => primary.value?.name || endpointFor(config.baseURL).name)
  const backups = computed(() => config.profiles.filter(p => p.enabled && p !== primary.value &&
    (!config.useResume || p.allowResume)).length)
  const area = computed(() => config.screenshotMode === 'window' ? '窗口区域' : '主屏全屏')
  const busy = computed(() => solution.running || !!pending.value)
  const status = computed(() => {
    if (prefs.loadFailed) return {tone:'error', text:'设置加载失败'}
    if (!prefs.loaded) return {tone:'progress', text:'正在初始化'}
    if (solution.running) {
      const text = solution.isThinking ? '正在推理' : !solution.isLoading ? '正在回答' :
        lastRun.value?.attempt > 1 ? '已切换备用接口' : '等待模型响应'
      return {tone:'progress', text}
    }
    if (pending.value) return {tone:'progress', text:pending.value}
    if (prefs.setupTab) return {tone:'warn', text:prefs.setupTab === 'api' ? '待配置接口' : '待选择模型'}
    if (shots.value.length) return {tone:'progress', text:shots.value.length + ' 张待发送'}
    if (lastRun.value?.error) return {tone:'error', text:'解题失败'}
    if (lastRun.value?.cancelled) return {tone:'idle', text:'已停止'}
    if (lastRun.value?.ended) return {tone:'ready', text:'解题完成'}
    return {tone:'ready', text:'已配置'}
  })

  function openTab(tab) {
    ui.activeTab = tab
    prefs.openSettings()
  }
  function showAnswers() {
    viewingHome.value = false
    if (solution.running) solution.selectHistory(0)
  }
  function start() {
    shots.value = []
    viewingHome.value = false
    lastRun.value = {start:Date.now(), attempt:1, model:config.model, name:provider.value}
    solution.errorState.show = false
    solution.isLoading = true
    solution.running = true
  }
  function route(name, model, attempt) {
    if (!lastRun.value) return
    Object.assign(lastRun.value, {name, model, attempt})
    solution.setRoute(name, model)
    if (attempt > 1) ui.showToast('已切换至 ' + name + ' · ' + model, 'info')
  }
  function finish(error = '', cancelled = false) {
    if (lastRun.value) Object.assign(lastRun.value, {ended:Date.now(), error, cancelled})
  }
  async function cancel() {
    if (!solution.running) return
    try { await api.cancelTask() }
    catch { ui.showToast('停止失败，请重试') }
  }
  async function perform(send = false) {
    if (!prefs.loaded || busy.value) return
    if (send && prefs.setupTab) return openTab(prefs.setupTab)
    if (send ? !shots.value.length : shots.value.length >= 3) return
    pending.value = send ? '正在发送' : '正在截图'
    try {
      if (send) await api.triggerSend()
      else await api.triggerScreenshot()
    } catch {
      ui.showToast(send ? '发送失败，请检查接口设置' : '截图失败，请检查系统权限')
    } finally {
      pending.value = ''
    }
  }
  return {home, viewingHome, showAnswers, shots, pending, busy, lastRun, status,
    provider, area, primary, backups, start, route, finish, openTab, perform, cancel}
})
