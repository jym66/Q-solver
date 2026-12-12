import { defineStore } from 'pinia'
import { reactive, ref, computed, watch } from 'vue'
import { endpointFor, getModelCapabilities } from '../utils/modelCapabilities'
import { api } from '../services/api'
import { useUIStore } from './ui'
import { currentTheme, setTheme } from '../services/theme'

export const useSettingsStore = defineStore('settings', () => {
  const ui = useUIStore()

  const copy = value => JSON.parse(JSON.stringify(value))
  const newProfile = () => ({
    name:'', baseURL:'https://api.openai.com/v1', apiKey:'', model:'',
    timeoutSeconds:90, enabled:false, allowResume:false
  })
  const settings = reactive({
    apiKey: '',
    baseURL: 'https://api.openai.com/v1',
    model: '',
    profiles: [],
    customPrompts: [],
    assistantModel: '',
    prompt: '',
    domainId: 'gen-solver',
    transparency: 0,
    keepContext: false,
    screenshotMode: 'fullscreen',
    screenshotMaxEdge: 1280,
    useResume: false,
    resumePath: '',
    resumeContent: '',
    compressionQuality: 80,
    sharpening: 0,
    grayscale: false,
    noCompression: false,
  })

  const tempSettings = reactive(copy(settings))
  // All three views share these objects. Selecting a provider never changes priority.
  const editing = ref(newProfile())
  const providers = computed(() => tempSettings.profiles.filter(hasCredentials))
  const primary = computed(() => providers.value.find(p => p.enabled && p.model.trim()))
  const editingNumber = computed(() => tempSettings.profiles.indexOf(editing.value) + 1)
  // Opening settings replaces the entire draft. Only clear consent when
  // the user changes priorities within the current draft.
  watch([primary, () => tempSettings.profiles], ([next,list], [prev,oldList]) => {
    if (list === oldList && next !== prev) tempSettings.useResume = false
  })
  const shortcuts = reactive({})
  const tempShortcuts = reactive({})
  const domainCategories = ref([])
  const selectedPDF = ref('')
  const saving = ref(false)
  const isResumeParsing = ref(false)

  const isMacOS = ref(
    typeof navigator !== 'undefined' &&
    (navigator.platform.toLowerCase().includes('mac') ||
      navigator.userAgent.toLowerCase().includes('mac'))
  )

  const recordingAction = ref(null)
  const recordingText = ref('')
  const shortcutActions = [
    { action: 'screenshot', label: '截图', default: 'F8', macDefault: 'Cmd+1' },
    { action: 'send', label: '发送解题', default: 'Ctrl+J', macDefault: 'Cmd+J' },
    { action: 'delete', label: '删除截图', default: 'Ctrl+D', macDefault: 'Cmd+D' },
    { action: 'previous', label: '上一题', default: 'F6', macDefault: 'Cmd+4' },
    { action: 'next', label: '下一题', default: 'F7', macDefault: 'Cmd+5' },
    { action: 'toggle', label: '隐藏/显示', default: 'F9', macDefault: 'Cmd+2' },
    { action: 'clickthrough', label: '鼠标穿透', default: 'F10', macDefault: 'Cmd+3' },
    { action: 'move_up', label: '向上移动', default: 'Alt+Up', macDefault: 'Cmd+Option+Up' },
    { action: 'move_down', label: '向下移动', default: 'Alt+Down', macDefault: 'Cmd+Option+Down' },
    { action: 'move_left', label: '向左移动', default: 'Alt+Left', macDefault: 'Cmd+Option+Left' },
    { action: 'move_right', label: '向右移动', default: 'Alt+Right', macDefault: 'Cmd+Option+Right' },
    { action: 'scroll_up', label: '向上滚动', default: 'Alt+PgUp', macDefault: 'Cmd+Option+Shift+Up' },
    { action: 'scroll_down', label: '向下滚动', default: 'Alt+PgDn', macDefault: 'Cmd+Option+Shift+Down' },
  ]

  const solveShortcut = computed(() => shortcuts.screenshot?.keyName || shortcuts.solve?.keyName || 'F8')
  const sendShortcut = computed(() => shortcuts.send?.keyName || 'Ctrl+J')
  const deleteShortcut = computed(() => shortcuts.delete?.keyName || 'Ctrl+D')
  const toggleShortcut = computed(() => shortcuts.toggle?.keyName || 'F9')

  const loadFailed = ref(false)
  const setupTab = computed(() => {
    if (!isValidURL(settings.baseURL) || (!settings.apiKey.trim() && !isLocal(settings.baseURL))) return 'api'
    return settings.model.trim() ? '' : 'model'
  })

  watch(() => tempSettings.transparency, (newVal) => {
    applyTransparency(1.0 - newVal)
  })

  window.addEventListener('theme-changed', () => {
    requestAnimationFrame(() => {
      applyTransparency(1.0 - (tempSettings.transparency ?? 0))
    })
  })

  const loaded = ref(false)
  watch(currentTheme, () => {
    if (loaded.value) saveSettingsSilent()
  }, { flush: 'sync' })

  function applyTransparency(opacity) {
    const root = document.documentElement
    if (!root) return
    const style = getComputedStyle(root)
    const base = style.getPropertyValue('--surface-base').trim()
    let r, g, b
    if (base.startsWith('rgba')) {
      const parts = base.match(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*[\d.]+\s*\)/)
      if (parts) {
        r = parts[1]
        g = parts[2]
        b = parts[3]
      }
    }
    if (!r) {
      const theme = root.getAttribute('data-theme')
      if (theme === 'light') {
        r = '252'
        g = '252'
        b = '255'
      } else {
        r = '10'
        g = '10'
        b = '14'
      }
    }
    root.style.setProperty('--app-bg-r', r)
    root.style.setProperty('--app-bg-g', g)
    root.style.setProperty('--app-bg-b', b)
    root.style.setProperty('--app-bg-a', String(opacity))
    root.style.setProperty('--app-panel-a', String(Math.max(0, opacity * 0.5)))
    root.style.setProperty('--text-shadow-a', String(Math.max(0, (1 - opacity) * 0.8)))

    const isLight = root.getAttribute('data-theme') === 'light'
    root.style.setProperty('--surface-elevated-a', String(opacity * (isLight ? 0.96 : 0.92)))
    root.style.setProperty('--surface-card-a', String(opacity * (isLight ? 0.78 : 0.80)))
    root.style.setProperty('--surface-card-hover-a', String(opacity * (isLight ? 0.86 : 0.88)))
  }

  async function loadSettings() {
    loadFailed.value = false
    try {
      const [backendConfig, categories] = await Promise.all([
        api.getSettings(),
        api.getDomainCategories(),
      ])
      if (categories) domainCategories.value = categories
      applyConfig(backendConfig)
      if (backendConfig.shortcuts) Object.assign(shortcuts, backendConfig.shortcuts)
      if (backendConfig.theme) setTheme(backendConfig.theme)
      loaded.value = true
    } catch (e) {
      loadFailed.value = true
      console.error('loadSettings error', e)
    }
  }

  function applyConfig(config) {
    settings.apiKey = config.apiKey || ''
    settings.baseURL = config.baseURL || 'https://api.openai.com/v1'
    settings.model = config.model || ''
    settings.assistantModel = config.assistantModel || ''
    settings.prompt = config.prompt || ''
    const {apiKey, baseURL, model} = settings
    const profiles = config.profiles?.length ? config.profiles : [{...newProfile(),apiKey,baseURL,model,enabled:true}]
    // Old installations have an empty OpenAI placeholder even before first use.
    settings.profiles = profiles.filter(p => p.apiKey || p.model || p.name || p.baseURL !== newProfile().baseURL)
      .map(p => ({...newProfile(), ...p, enabled:!!p.enabled && !!p.model?.trim()}))
    settings.customPrompts = config.customPrompts || []
    const options = [...domainCategories.value.flatMap(c => c.items), ...settings.customPrompts]
    settings.domainId = options.some(item => item.id === config.domainId) ? config.domainId : 'gen-solver'
    settings.screenshotMaxEdge = config.screenshotMaxEdge || 1280
    settings.useResume = !!config.useResume && !!config.resumeContent
    settings.compressionQuality = Math.min(config.compressionQuality || 86, 90)
    settings.sharpening = config.sharpening || 0
    settings.grayscale = !!config.grayscale
    settings.noCompression = config.noCompression || false
    settings.keepContext = config.keepContext || false
    settings.resumePath = config.resumePath || ''
    settings.resumeContent = config.resumeContent || ''
    settings.screenshotMode = config.screenshotMode || 'fullscreen'

    const opacity = config.opacity !== undefined ? config.opacity : 1.0
    settings.transparency = 1.0 - opacity
    applyTransparency(opacity)
    resetDraft()
  }

  let listId = 0
  let testId = 0
  const local = computed(() => isLocal(editing.value.baseURL))
  function isLocal(base) {
    try { return ['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname) }
    catch { return false }
  }
  const connection = computed(() => ({
    baseURL: editing.value.baseURL.trim().replace(/\/+$/, ''),
    apiKey: editing.value.apiKey.trim(),
    model: editing.value.model.trim()
  }))
  function isValidURL(value) {
    try {
      const u = new URL(value)
      return /^https?:\/\//i.test(value) && (u.protocol === "https:" || isLocal(value)) && !u.username && !u.password && !u.search && !u.hash
    } catch { return false }
  }
  const validURL = computed(() => isValidURL(connection.value.baseURL))
  function hasCredentials(p) {
    return isValidURL(p.baseURL.trim()) && !!(p.apiKey.trim() || isLocal(p.baseURL))
  }
  function profileName(p) {
    return p.name.trim() || endpointFor(p.baseURL).name
  }
  const canConnect = computed(() => hasCredentials(editing.value))
  function invalidateList() {
    listId++
    ui.availableModels = []
    ui.isLoadingModels = false
  }
  watch(() => [editing.value.apiKey, editing.value.baseURL], invalidateList, { flush: 'sync' })
  watch(connection, () => {
    testId++
    ui.connectionStatus = null
    ui.isTestingConnection = false
  }, { flush: 'sync' })
  function selectProfile(profile) {
    editing.value = profile || newProfile()
  }
  function resetDraft() {
    Object.assign(tempSettings, copy(settings))
    selectProfile(primary.value || providers.value[0] || tempSettings.profiles[0])
  }
  function addProfile(provider = endpointFor(newProfile().baseURL)) {
    const list = tempSettings.profiles
    const names = new Set(list.map(profileName))
    let name = provider.name
    for (let i=2; names.has(name); i++) name = provider.name + ' ' + i
    list.push({...newProfile(), name, baseURL:provider.url})
    selectProfile(list.at(-1))
  }
  function removeProfile(profile) {
    const list = tempSettings.profiles
    const index = list.indexOf(profile)
    if (index < 0) return
    list.splice(index, 1)
    if (profile === editing.value) selectProfile(primary.value || providers.value[0] || list[0])
  }
  function setModel(value) {
    const p = editing.value
    const firstModel = !p.model.trim() && !providers.value.some(other => other.model.trim())
    p.model = value
    // Keep priority while the user clears and retypes a model ID.
    if (value.trim() && firstModel) p.enabled = true
  }
  function changeURL(value) {
    const p = editing.value
    if (p.baseURL === value) return
    Object.assign(p, {baseURL:value, apiKey:'', model:'', allowResume:false, enabled:false})
  }
  function moveProfile(profile, step) {
    const list = tempSettings.profiles
    const i = list.indexOf(profile)
    const j = list.indexOf(providers.value[providers.value.indexOf(profile) + step])
    if (i < 0 || j < 0) return
    list.splice(i, 1)
    list.splice(j, 0, profile)
  }
  const message = e => e?.message || String(e || '请求失败')
  async function refreshModels() {
    if (!canConnect.value) return
    const id = ++listId
    const snapshot = connection.value
    ui.isLoadingModels = true
    try {
      const ids = await api.getModels(snapshot)
      if (id !== listId) return
      ui.availableModels = [...new Set((ids || []).filter(Boolean))]
        .sort((a,b) => Number(getModelCapabilities(b).image) - Number(getModelCapabilities(a).image) || a.localeCompare(b))
      if (!ui.availableModels.length) ui.showToast('未返回可用模型，可手动输入 ID', 'info')
    } catch (e) {
      if (id === listId) ui.showToast(message(e) + '，可手动输入模型 ID', 'error', 4400)
    } finally {
      if (id === listId) ui.isLoadingModels = false
    }
  }
  async function testConnection(vision = false) {
    if (!canConnect.value || !connection.value.model) return
    const id = ++testId
    ui.isTestingConnection = true
    ui.connectionStatus = null
    try {
      const result = await api.testConnection(connection.value, vision)
      if (id === testId) ui.connectionStatus = result ? {type:'error',message:result} :
        {type:'success',message:vision ? '已正确识别内置测试图' : '文本连接正常，可继续测试图片'}
    } catch (e) {
      if (id === testId) ui.connectionStatus = {type:'error',message:message(e)}
    } finally {
      if (id === testId) ui.isTestingConnection = false
    }
  }

  function buildConfigToSave(sourceSettings, sourceShortcuts) {
    return {
      profiles: sourceSettings.profiles,
      customPrompts: sourceSettings.customPrompts,
      apiKey: sourceSettings.apiKey,
      baseURL: sourceSettings.baseURL,
      model: sourceSettings.model,
      assistantModel: sourceSettings.assistantModel,
      prompt: sourceSettings.prompt.trim(),
      useResume: !!sourceSettings.resumeContent.trim() && sourceSettings.useResume,
      screenshotMaxEdge: sourceSettings.screenshotMaxEdge,
      domainId: sourceSettings.domainId,
      opacity: 1.0 - sourceSettings.transparency,
      keepContext: sourceSettings.keepContext,
      screenshotMode: sourceSettings.screenshotMode,
      compressionQuality: sourceSettings.compressionQuality,
      sharpening: sourceSettings.sharpening,
      grayscale: sourceSettings.grayscale,
      noCompression: sourceSettings.noCompression,
      resumePath: sourceSettings.resumePath,
      resumeContent: sourceSettings.resumeContent,
      shortcuts: sourceShortcuts,
      theme: currentTheme.value,
    }
  }

  async function saveSettings() {
    if (saving.value || isResumeParsing.value || !loaded.value) return
    if (recordingAction.value) { ui.showToast("请先完成快捷键录制"); return }
    const draft = copy(tempSettings)
    for (const [i,p] of draft.profiles.entries()) {
      p.name = profileName(p)
      p.baseURL = p.baseURL.trim().replace(/\/+$/, '')
      p.model = p.model.trim()
      p.apiKey = p.apiKey.trim()
      if (!Number.isInteger(p.timeoutSeconds) || p.timeoutSeconds < 5 || p.timeoutSeconds > 600) {
        ui.showToast(p.name + ' 的超时需为 5 到 600 的整数')
        return
      }
      if (!hasCredentials(p)) {
        if (ui.activeTab === 'api') selectProfile(tempSettings.profiles[i])
        ui.showToast('请在「模型供应商」补全 ' + p.name + ' 的地址和密钥，或移除该配置')
        return
      }
      if (!p.model) p.enabled = false
    }
    const first = draft.profiles.find(p => p.enabled)
    if (!first && draft.profiles.some(p => p.model)) {
      ui.showToast('请在「接口顺序」启用至少一个已选择模型的供应商')
      return
    }
    if (!first) draft.useResume = false
    const invalid = draft.customPrompts.find(p => !p.label.trim() || !p.text.trim())
    if (invalid) {
      tempSettings.domainId = invalid.id
      ui.activeTab = 'prompt'
      ui.showToast('请填写自定义提示词的名称和内容')
      return
    }
    const {baseURL, model, apiKey} = first || draft.profiles[0] || newProfile()
    Object.assign(draft, {baseURL, model, apiKey})
    saving.value = true
    try {
      const cfg = buildConfigToSave(draft, tempShortcuts)
      const err = await api.syncSettings(JSON.stringify(cfg))
      if (err) { ui.showToast(err); return }
      Object.assign(shortcuts, copy(tempShortcuts))
      Object.assign(settings, draft, {useResume:cfg.useResume})
      saving.value = false
      closeSettings()
      ui.showToast('设置已保存', 'success')
    } catch (e) { ui.showToast(message(e)) }
    finally { saving.value = false }
  }

  function openSettings() {
    if (ui.showSettings) return
    api.restoreFocus()
    resetDraft()
    Object.assign(tempShortcuts, copy(shortcuts))
    ui.connectionStatus = null
    ui.showSettings = true
  }

  function closeSettings() {
    if (saving.value || isResumeParsing.value) return
    if (recordingAction.value) api.stopRecordingKey()
    recordingAction.value = null
    recordingText.value = ''
    api.removeFocus()
    ui.showSettings = false
    testId++
    ui.isTestingConnection = false
    invalidateList()
    selectedPDF.value = ''
    api.clearResume()
    resetDraft()
    applyTransparency(1 - settings.transparency)
  }

  function recordKey(action) {
    if (isMacOS.value) return
    recordingAction.value = action
    recordingText.value = '请按键...'
    api.startRecordingKey(action)
  }

  async function selectResume() {
    try {
      const name = await api.selectResume()
      if (name) selectedPDF.value = name
    } catch (e) { ui.showToast(message(e)) }
  }

  function clearResume() {
    selectedPDF.value = ''
    Object.assign(tempSettings, {resumePath:'', resumeContent:'', useResume:false})
    api.clearResume()
  }

  async function parseResume() {
    if (!selectedPDF.value || !canConnect.value || !connection.value.model || isResumeParsing.value) return
    isResumeParsing.value = true
    try {
      const result = await api.parseResume(connection.value, selectedPDF.value)
      tempSettings.resumePath = selectedPDF.value
      tempSettings.resumeContent = result
      tempSettings.useResume = false
      ui.showToast('解析完成，请核对简历内容', 'success')
    } catch (e) {
      ui.showToast(message(e) + '。也可以直接粘贴简历文本', 'error', 5000)
    } finally { isResumeParsing.value = false }
  }

  async function saveSettingsSilent() {
    try {
      await api.syncSettings(JSON.stringify(buildConfigToSave(settings, shortcuts)))
    } catch (e) {
      console.error('静默保存失败', e)
    }
  }

  return {
    settings, tempSettings, editing, primary, providers, editingNumber, selectProfile, addProfile, removeProfile,
    setModel, moveProfile, profileName, hasCredentials,
    shortcuts, tempShortcuts,
    domainCategories,
    selectedPDF, isResumeParsing, loaded, saving, local, canConnect, validURL, connection, changeURL,
    isMacOS,
    recordingAction, recordingText, shortcutActions,
    solveShortcut, sendShortcut, deleteShortcut, toggleShortcut,
    setupTab, loadFailed,
    loadSettings, refreshModels, testConnection,
    saveSettings, saveSettingsSilent, openSettings, closeSettings,
    recordKey, selectResume, clearResume, parseResume,
    applyTransparency,
  }
})
