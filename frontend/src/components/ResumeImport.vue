<template>
  <ProfilePicker v-if="store.providers.length" id="resume-provider" label="PDF 解析接口"/>
  <div class="panel">
    <div class="row">
      <div class="file-meta">
        <Icon name="file" :size="26"/>
        <div>
          <b>{{ store.selectedPDF || '选择 PDF 简历' }}</b>
          <p>不超过 5 MB · 选择文件后不会自动上传</p>
        </div>
      </div>
      <button class="btn" @click="store.selectResume">{{ store.selectedPDF?'更换文件':'选择文件' }}</button>
      <button class="btn primary" :disabled="!store.selectedPDF || !store.canConnect || !store.connection.model" @click="parse">
        <Icon name="refresh" :spinning="store.isResumeParsing" :size="14"/>{{ store.isResumeParsing?'解析中…':store.tempSettings.resumeContent?'解析并替换':'开始解析' }}
      </button>
    </div>
    <p v-if="!store.canConnect || !store.connection.model">解析前请先 <button class="text-btn" @click="ui.activeTab='model'">配置模型</button>，也可以在下方直接粘贴文本。</p>
    <p v-else>解析时将 PDF 发送至 <strong>{{ store.connection.baseURL }}</strong>，使用 {{ store.connection.model }}。请确认该接口支持 PDF。</p>
  </div>
  <div class="row">
    <div class="seg">
      <button :class="{on:!preview}" @click="preview=false">编辑</button>
      <button :class="{on:preview}" @click="preview=true">预览</button>
    </div>
    <small>{{ draft.resumeContent.length }} 字符</small>
    <button class="text-btn" style="margin-left:auto" @click="clear" :disabled="!store.selectedPDF && !draft.resumeContent"><Icon name="trash" :size="14"/>清空</button>
  </div>
  <textarea v-if="!preview" class="field doc" aria-label="简历内容" v-model="draft.resumeContent" @input="draft.useResume=false"
    placeholder="粘贴简历或在这里编辑解析结果，支持 Markdown。建议移除手机号、身份证等无关个人信息。"></textarea>
  <div v-else class="doc field md-body" v-html="renderMarkdownWithLatex(draft.resumeContent) || '暂无简历内容'"></div>
  <label class="row consent">
    <input type="checkbox" v-model="draft.useResume" :disabled="!draft.resumeContent.trim()"/>
    <div><b>解题时附带简历内容</b><p>将发送给首选接口 {{ store.primary?.baseURL }} 及允许简历的备用接口。修改内容或首选接口后自动关闭。</p></div>
  </label>
</template>

<script setup>
import {ref} from 'vue'
import ProfilePicker from './ProfilePicker.vue'
import {useSettingsStore} from '../stores/settings'
import {useUIStore} from '../stores/ui'
import {renderMarkdownWithLatex} from '../utils/markdown-latex'
import Icon from './Icon.vue'
const store = useSettingsStore()
const ui = useUIStore()
const draft = store.tempSettings
const preview = ref(!!draft.resumeContent)
function clear(){ store.clearResume(); preview.value=false }
async function parse(){ await store.parseResume(); preview.value=!!draft.resumeContent }
</script>

<style scoped>
.file-meta {display:flex; align-items:center; gap:12px; flex:1; min-width:0}
.file-meta svg {color:var(--accent)}
.file-meta b {overflow-wrap:anywhere}
.doc.field {flex:1;min-height:130px;padding:14px;overflow:auto;user-select:text;overflow-wrap:anywhere}
.prefs .consent {justify-content:flex-start; cursor:pointer}
.consent input {flex:none}
</style>
