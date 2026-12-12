<template>
  <header class="top">
    <button class="brand" @click="ws.viewingHome=true" title="回到首页">
      <span class="logo">Q</span>Q-Solver
    </button>
    <nav v-if="solution.history.length">
      <button :class="{selected:ws.home}" @click="ws.viewingHome=true">首页</button>
      <button :class="{selected:!ws.home}" @click="ws.showAnswers">解题记录 · {{ solution.history.length }}</button>
    </nav>
    <div class="space"></div>
    <span v-if="ui.isClickThrough" class="through">鼠标穿透 · {{ prefs.shortcuts.clickthrough?.keyName || 'F10' }}</span>
    <button class="stop" v-if="solution.running && !ws.home" @click="ws.cancel">停止解题</button>
    <div class="monitor" ref="monitor" :data-tone="ws.status.tone">
      <button class="signal" :aria-expanded="expanded" aria-controls="run-details" :aria-label="'查看运行状态，'+ws.status.text" title="查看运行状态"
        @click="expanded=!expanded">
        <i></i><span role="status">{{ ws.status.text }}</span>
        <span v-if="solution.running" class="timer">{{ time }}</span>
        <Icon :name="expanded?'chevron-up':'chevron-down'" :size="13"/>
      </button>

      <section id="run-details" v-if="expanded">
        <header><b>运行状态</b><button aria-label="关闭运行状态" @click="expanded=false"><Icon name="x" :size="16"/></button></header>
        <div class="summary">
          <strong><i></i>{{ ws.status.text }}</strong>
          <p v-if="prefs.loadFailed">暂时无法读取本机设置，请重新加载。</p>
          <p v-else-if="!prefs.loaded">正在读取本机设置…</p>
          <p v-else-if="prefs.setupTab">{{ prefs.setupTab==='api'?'选择供应商并填写接口信息。':'选择支持图片输入的模型并保存。' }}</p>
          <p v-else-if="ws.shots.length">截图暂存在本机，确认后再发送。</p>
          <p v-else-if="run?.error" class="problem">{{ run.error }}</p>
          <p v-else-if="!run">已保存接口信息，可在模型管理中测试图片识别。</p>
          <p v-if="run">{{ solution.running?'本次':'上次' }}解题 · 第 {{ run.attempt }} 个接口 · {{ time }}</p>
          <p v-if="run">{{ run.name }} · {{ run.model }}</p>
        </div>
        <dl v-if="prefs.loaded">
          <dt>首选接口</dt><dd>{{ ws.provider }}</dd>
          <dt>地址</dt><dd>{{ prefs.settings.baseURL || '未填写' }}</dd>
          <dt>模型</dt><dd>{{ prefs.settings.model || '未选择' }}</dd>
          <dt>备用接口</dt><dd>{{ ws.backups }} 个{{ prefs.settings.useResume?'（已过滤未授权接口）':'' }}</dd>
          <dt>简历内容</dt><dd>{{ prefs.settings.useResume?'发送时附带':'不附带' }}</dd>
          <dt>隐藏 / 显示</dt><dd>{{ prefs.toggleShortcut }}</dd>
        </dl>
        <footer>
          <button v-if="prefs.loadFailed" @click="prefs.loadSettings">重新加载</button>
          <template v-else-if="prefs.loaded">
            <button @click="open('profiles')">接口顺序</button>
            <button class="accent" @click="open(prefs.setupTab || 'model')">{{ prefs.setupTab === 'api' ? '配置接口' : '模型管理' }}</button>
          </template>
        </footer>
      </section>
    </div>
    <div class="tools">
      <ThemeToggle/>
      <button class="tool" @click="open(prefs.setupTab || 'api')" title="设置"><Icon name="settings" :size="17"/>设置</button>
      <button class="tool exit" title="退出" @click="ui.quit"><Icon name="power" :size="17"/></button>
    </div>
  </header>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useUIStore } from '../stores/ui'
import { useSettingsStore } from '../stores/settings'
import { useSolutionStore } from '../stores/solution'
import { useWorkspaceStore } from '../stores/workspace'
import Icon from './Icon.vue'
import ThemeToggle from './ThemeToggle.vue'

const ws = useWorkspaceStore()
const prefs = useSettingsStore()
const solution = useSolutionStore()
const ui = useUIStore()
const monitor = ref(null)
const expanded = ref(false)
const run = computed(() => ws.lastRun)
const now = ref(Date.now())
const time = computed(() => {
  if (!run.value) return ''
  const ms = (run.value.ended || now.value) - run.value.start
  return (Math.max(0,ms)/1000).toFixed(run.value.ended ? 1 : 0) + ' 秒'
})
watch(() => solution.running, (running, _, clean) => {
  if (!running) return
  now.value = Date.now()
  const id = setInterval(() => { now.value = Date.now() }, 1000)
  clean(() => clearInterval(id))
})
function open(tab) {
  expanded.value = false
  ws.openTab(tab)
}
watch(() => ui.showSettings, () => { expanded.value = false })
function dismiss(e) {
  if (e.type === 'keydown' ? e.key === 'Escape' : !monitor.value?.contains(e.target)) expanded.value = false
}
onMounted(() => {
  document.addEventListener('pointerdown', dismiss)
  document.addEventListener('keydown', dismiss)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', dismiss)
  document.removeEventListener('keydown', dismiss)
})
</script>

<style scoped>
.top {--wails-draggable:drag;display:flex;align-items:center;position:relative;z-index:50;pointer-events:auto;
  margin:0 12px 12px;padding:18px 4px 15px;gap:18px;border-bottom:1px solid var(--border-default);font-size:13px;white-space:nowrap}
button,.monitor,.tools {--wails-draggable:no-drag}
button,.tools,.signal,.summary strong,nav,header,footer {display:flex;align-items:center;gap:7px}
button {font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;border-radius:8px;justify-content:center}
button:focus-visible {outline:2px solid var(--accent);outline-offset:2px}
.brand {font-size:19px;letter-spacing:-.7px;gap:10px;font-weight:700}
.logo {display:grid;place-items:center;width:33px;height:33px;border-radius:11px;font-size:22px;line-height:1;color:white;background:linear-gradient(140deg,#8d83ff,#5146e5 78%);box-shadow:0 3px 9px #5247de30,inset 0 1px 2px #ffffff60;font-weight:800;padding-bottom:2px}
nav,.tools {color:var(--text-secondary);gap:4px}
.tools {border-left:1px solid var(--border-default);padding-left:12px}
nav button,.tool {padding:7px 9px}
nav .selected {background:var(--accent-muted);color:var(--home-accent);font-weight:600}
button:not(.brand):hover {background:var(--surface-card-hover)}
.exit:hover {color:var(--color-error)}
.space {flex:1}
.stop {padding:5px 9px;border:1px solid var(--border-default);font-size:12px}
.through {font-size:12px;color:var(--text-secondary)}
.monitor {position:relative;--signal:var(--text-secondary)}
.monitor[data-tone=ready] {--signal:var(--color-success)}
.monitor[data-tone=error] {--signal:var(--color-error)}
.monitor[data-tone=warn] {--signal:var(--color-warning)}
.monitor[data-tone=progress] {--signal:var(--home-accent)}
.signal {padding:6px 10px 6px 13px;gap:9px;background:var(--surface-elevated);border:1px solid var(--border-default);border-radius:20px;font-size:12px;box-shadow:var(--shadow-sm)}
.timer {color:var(--text-secondary);font-variant-numeric:tabular-nums}
i {display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--signal);box-shadow:0 0 0 3px color-mix(in srgb,var(--signal) 13%,transparent)}
section {white-space:normal;position:absolute;right:0;top:calc(100% + 10px);background:var(--surface-popover);box-shadow:var(--shadow-xl);border:1px solid var(--border-default);border-radius:16px;padding:18px;width:342px;font-size:13px}
section header {justify-content:space-between;font-size:15px;margin-bottom:13px}
section header button {width:24px;height:24px}
.summary {background:var(--surface-card);padding:12px 14px;border-radius:10px}
.summary strong {gap:10px}
p {margin-top:5px;font-size:12px;line-height:1.5;color:var(--text-secondary);overflow-wrap:anywhere}
.problem {max-height:74px;overflow:auto;user-select:text}
dl {display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px 16px;margin:16px 0}
dt {color:var(--text-secondary)}
dd {overflow-wrap:anywhere;text-align:right;max-height:60px;overflow:auto;user-select:text}
footer button {flex:1;background:var(--surface-card);padding:8px;border:1px solid var(--border-default)}
footer .accent {color:var(--home-accent);background:var(--accent-muted);border-color:var(--accent-border)}
@media(max-width:900px){.top {gap:10px;margin-inline:6px}.through{font-size:11px}.brand{font-size:17px}.top:has(.stop) .through {display:none}}
</style>
