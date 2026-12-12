<template>
  <div class="row">
    <b>截图范围</b>
    <div class="seg">
      <button v-for="m in modes" :key="m.id" :class="{on:draft.screenshotMode===m.id}" @click="draft.screenshotMode=m.id">{{ m.name }}</button>
    </div>
  </div>
  <div class="profiles">
    <button v-for="p in presets" :key="p.name" :class="{chosen:matches(p)}" @click="Object.assign(draft,p.values)">
      <Icon :name="p.icon" :size="18"/><b>{{ p.name }}</b><p>{{ p.desc }}</p>
    </button>
  </div>
  <div class="panel">
    <template v-if="!draft.noCompression">
      <div class="controls">
        <label><div class="row">JPEG 质量 <strong>{{ draft.compressionQuality }}</strong></div>
          <input type="range" min="1" max="90" v-model.number="draft.compressionQuality"/>
        </label>
        <label><div class="row">锐化 <strong>{{ draft.sharpening.toFixed(1) }}</strong></div>
          <input type="range" min="0" max="5" step="0.1" v-model.number="draft.sharpening"/>
        </label>
      </div>
      <div class="row">
        <label>长边上限 <select class="field" v-model.number="draft.screenshotMaxEdge">
          <option v-for="size in [960,1280,1920,2560,3840]" :key="size" :value="size">{{ size }} px</option>
        </select></label>
        <label><input type="checkbox" v-model="draft.grayscale"/> 灰度处理</label>
      </div>
    </template>
    <p v-else>保留原始像素和颜色，以 PNG 发送。文件可能较大。</p>
  </div>
  <div class="row">
    <b>本地预览 <small>{{ size }}</small></b>
    <button v-if="!allowed" class="text-btn" @click="permission">{{ opened ? '重新检查权限':'打开系统截图权限' }}</button>
    <button v-else class="text-btn" @click="preview" :disabled="loading">
      <Icon name="refresh" :size="14" :spinning="loading"/>{{ loading ? '正在截取…' : '截取预览' }}
    </button>
  </div>
  <button class="shot" :disabled="!allowed || loading" @click="image ? expanded=true : preview()">
    <img v-if="image" :src="image" alt="放大预览"/>
    <template v-else>
      <Icon name="camera" :size="26"/>
      <p>{{ !allowed ? '需要系统截图权限' : draft.screenshotMode==='fullscreen' ? '点击预览主屏幕' : '点击预览浮窗所在区域' }} · 不发送至模型</p>
    </template>
  </button>
  <button v-if="expanded" class="zoom" @keydown.esc.stop="expanded=false" @click="expanded=false"><img :src="image" alt="关闭预览"/></button>
</template>

<script setup>
import {ref,onMounted,onBeforeUnmount,watch} from 'vue'
import {useSettingsStore} from '../stores/settings'
import {useUIStore} from '../stores/ui'
import {api} from '../services/api'
import Icon from './Icon.vue'
const store = useSettingsStore()
const ui = useUIStore()
const draft = store.tempSettings
const modes = [{id:'fullscreen',name:'主屏全屏'},{id:'window',name:'浮窗区域'}]
const presets = [
  {name:'省流',icon:'zap',desc:'清晰大字 · 960 px',values:{noCompression:false,screenshotMaxEdge:960,compressionQuality:68,sharpening:0.3,grayscale:true}},
  {name:'均衡',icon:'image',desc:'日常题目 · 1280 px',values:{noCompression:false,screenshotMaxEdge:1280,compressionQuality:86,sharpening:0.3,grayscale:false}},
  {name:'高清',icon:'search',desc:'公式代码 · 2560 px',values:{noCompression:false,screenshotMaxEdge:2560,compressionQuality:90,sharpening:0.5,grayscale:false}},
  {name:'原图',icon:'camera',desc:'无损 PNG',values:{noCompression:true}},
]
const matches = p => Object.entries(p.values).every(([k,v]) => draft[k]===v)
const image = ref('')
const size = ref('')
const loading = ref(false)
const expanded = ref(false)
const opened = ref(false)
const allowed = ref(!store.isMacOS)
let seq = 0
const params = () => [draft.compressionQuality,draft.sharpening,draft.grayscale,draft.noCompression,draft.screenshotMode,draft.screenshotMaxEdge]
watch(params, () => { seq++; image.value=''; size.value=''; loading.value=false; expanded.value=false })
async function preview() {
  const id = ++seq
  loading.value=true
  try {
    const result = await api.getScreenshotPreview(...params())
    if (id===seq) {image.value=result.base64;size.value=result.size}
  } catch (e) {ui.showToast(String(e))}
  finally {if (id===seq) loading.value=false}
}
async function permission() {
  if (!opened.value) {
    await api.requestScreenCapturePermission()
    opened.value=true
    await api.setAlwaysOnTop(false)
    await api.openScreenCaptureSettings()
  } else {
    allowed.value=await api.checkScreenCapturePermission()
    await api.setAlwaysOnTop(true)
    opened.value=false
  }
}
onMounted(async () => {if (store.isMacOS) allowed.value=await api.checkScreenCapturePermission()})
onBeforeUnmount(() => {seq++; if (opened.value) api.setAlwaysOnTop(true)})
</script>

<style scoped>
.profiles {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
.profiles button {display:grid; grid-template-columns:20px auto;justify-content:start; text-align:left; padding:13px; border:1px solid var(--border-default); border-radius:11px}
.profiles button:hover {background:var(--surface-card)}
.profiles p {grid-column:1/-1}
.controls {display:grid;grid-template-columns:1fr 1fr;gap:35px}
.controls input {margin-top:9px}
.panel .row label {display:flex;align-items:center;gap:10px}
.prefs .shot {min-height:132px; flex:1; background:var(--surface-card); border:1px dashed var(--border-hover); border-radius:12px; color:var(--text-tertiary); flex-direction:column;overflow:hidden}
.shot img,.zoom img {width:100%;height:100%;object-fit:contain;min-height:0}
.prefs .zoom {position:fixed;inset:0;z-index:6;padding:16px;background:#101018ee;cursor:zoom-out}
</style>
