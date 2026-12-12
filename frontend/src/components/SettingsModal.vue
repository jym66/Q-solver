<template>
  <div v-if="ui.showSettings" class="prefs-overlay" @keydown.esc.stop.prevent="store.closeSettings">
    <section id="settings-modal" role="dialog" aria-modal="true" aria-label="设置" class="prefs" ref="modal" tabindex="-1">
      <aside>
        <div class="brand"><span>Q</span> 设置</div>
        <nav>
          <template v-for="tab in tabs" :key="tab.id">
            <small v-if="tab.group">{{ tab.group }}</small>
            <button :class="{chosen:ui.activeTab===tab.id}" :disabled="busy"
              :aria-current="ui.activeTab===tab.id ? 'page' : undefined" @click="ui.activeTab=tab.id">
              <Icon :name="tab.icon" :size="17"/>{{ tab.name }}
            </button>
          </template>
        </nav>
        <div class="device">
          <span class="led" :class="{ready:!!store.primary}"></span>
          <div><small>首选接口</small><p class="ellipsis">{{ store.primary ? store.profileName(store.primary) : '未设置' }}</p>
            <p v-if="store.primary" :title="store.primary.model">{{ store.primary.model }}</p></div>
        </div>
      </aside>

      <main>
        <header>
          <div><h2>{{ active.name }}</h2><p>{{ active.desc }}</p></div>
          <button class="icon-only" aria-label="关闭设置" :disabled="busy" @click="store.closeSettings"><Icon name="x"/></button>
        </header>
        <fieldset :disabled="busy" class="page" :key="active.id">
          <ProviderSelect v-if="active.id==='api'"/>
          <ConnectionProfiles v-else-if="active.id==='profiles'"/>
          <ModelSelect v-else-if="active.id==='model'"/>
          <DomainSelector v-else-if="active.id==='prompt'"/>
          <ScreenshotSettings v-else-if="active.id==='screenshot'"/>
          <ResumeImport v-else-if="active.id==='resume'"/>
          <template v-else>
            <div class="panel">
              <div class="row"><b>窗口透明度</b><strong>{{ Math.round(store.tempSettings.transparency * 100) }}%</strong></div>
              <input aria-label="窗口透明度" v-model.number="store.tempSettings.transparency" type="range" min="0" max="1" step="0.05"/>
            </div>
            <div class="row"><b>快捷键</b><p>{{ store.isMacOS ? 'macOS 使用固定快捷键' : '点击按键框开始录制' }}</p></div>
            <div class="keys">
              <div class="row" v-for="key in store.shortcutActions" :key="key.action">
                {{ key.label }}
                <button class="key" :class="{chosen:store.recordingAction===key.action}" :disabled="store.isMacOS" @click="store.recordKey(key.action)">
                  {{ store.recordingAction===key.action ? store.recordingText : store.tempShortcuts[key.action]?.keyName || (store.isMacOS ? key.macDefault : key.default) }}
                </button>
              </div>
            </div>
          </template>
        </fieldset>
        <footer>
          <p><Icon name="info" :size="14"/> {{ store.isResumeParsing ? '正在解析简历，请稍候' : '各页修改将在保存后一起生效' }}</p>
          <button class="btn" @click="store.closeSettings" :disabled="busy">取消</button>
          <button class="btn primary" @click="store.saveSettings" :disabled="busy || !store.loaded">{{ store.saving ? '保存中…' : '保存设置' }}</button>
        </footer>
      </main>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { useUIStore } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import ResumeImport from './ResumeImport.vue'
import ProviderSelect from './ProviderSelect.vue'
import ConnectionProfiles from './ConnectionProfiles.vue'
import ModelSelect from './ModelSelect.vue'
import DomainSelector from './DomainSelector.vue'
import ScreenshotSettings from './ScreenshotSettings.vue'
import Icon from './Icon.vue'
import '../styles/settings.css'

const ui = useUIStore()
const store = useSettingsStore()
const tabs = [
  {id:'api', name:'模型供应商', icon:'panel-left', group:'模型与服务', desc:'添加和管理连接。模型管理和接口顺序会自动读取这些配置。'},
  {id:'model', name:'模型管理', icon:'brain', desc:'为每个供应商选择和测试模型。切换查看不会改变解题顺序。'},
  {id:'profiles', name:'接口顺序', icon:'wrap', desc:'从已配置的供应商中启用接口，按从上到下的顺序尝试。'},
  {id:'prompt', name:'提示词', icon:'sparkles', desc:'选用基础模板，或保存自己的回答要求。'},
  {id:'screenshot', name:'截图设置', icon:'camera', group:'工作偏好', desc:'调整截图范围和清晰度，在本地预览发送效果。'},
  {id:'resume', name:'简历解析', icon:'file', desc:'从 PDF 提取经历，或直接粘贴并编辑简历。'},
  {id:'general', name:'通用设置', icon:'settings', desc:'调整浮窗透明度和全局快捷键。'}
]
const active = computed(() => tabs.find(t => t.id === ui.activeTab) || tabs[0])
const busy = computed(() => store.isResumeParsing || store.saving)
const modal = ref(null)
watch(() => ui.showSettings, async open => {
  if (open) { await nextTick(); modal.value?.focus() }
})
</script>
