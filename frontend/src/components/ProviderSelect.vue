<template>
  <div class="row">
    <b>{{ picking ? '选择要添加的供应商' : '我的供应商 · ' + list.length }}</b>
    <button v-if="!picking" class="btn primary" @click="showPicker">＋ 添加供应商</button>
    <button v-else-if="list.length" class="text-btn" @click="adding=false">返回列表</button>
  </div>

  <template v-if="picking">
    <div class="row">
      <div class="seg">
        <button v-for="item in groups" :key="item" :class="{on:item===group}" @click="group=item">{{ item }}</button>
      </div>
      <label class="find"><Icon name="search" :size="15"/><input type="search" v-model="query" placeholder="搜索供应商" aria-label="搜索供应商"/></label>
    </div>
    <div class="providers">
      <button v-for="p in choices" :key="p.code" @click="add(p)">
        <span v-if="p.logo" class="provider-logo"><img :src="p.logo" alt=""/></span>
        <Icon v-else name="code" :size="20"/>
        {{ p.name }}
      </button>
    </div>
    <p v-if="!choices.length">没有匹配的供应商</p>
    <p>同一家供应商可添加多个账号。每次添加都会创建独立配置。</p>
  </template>

  <template v-else>
    <div v-if="expanded && store.editingNumber" class="panel connection">
      <div class="row">
        <div class="identity">
          <span class="provider-logo"><img v-if="current.logo" :src="current.logo" alt=""/><Icon v-else name="code" :size="17"/></span>
          <b>{{ current.name }} · 连接配置</b>
        </div>
        <button class="text-btn" @click="expanded=false">收起 <Icon name="chevron-up" :size="14"/></button>
      </div>
      <label class="inline-field">
        <span>配置名称</span>
        <input class="field" v-model="store.editing.name" maxlength="40" :placeholder="current.name"/>
      </label>
      <label class="inline-field">
        <span>Base URL</span>
        <input class="field" :readonly="!custom" :value="store.editing.baseURL"
          @input="store.changeURL($event.target.value)" spellcheck="false" placeholder="https://example.com/v1"/>
      </label>
      <p v-if="custom" :class="{warning:!store.validURL}">远程接口需使用 HTTPS。修改地址会清空该配置的密钥和模型。</p>
      <label class="inline-field">
        <span>API Key</span>
        <div class="secret">
          <input class="field" :type="reveal ? 'text':'password'" v-model="store.editing.apiKey"
            autocomplete="off" spellcheck="false" :placeholder="store.local ? '本地未开启认证可留空' : '粘贴该供应商的密钥'"/>
          <button type="button" class="icon-only" :aria-label="reveal?'隐藏密钥':'显示密钥'" @click.prevent="reveal=!reveal">
            <Icon :name="reveal?'eye-off':'eye'" :size="16"/>
          </button>
        </div>
      </label>
      <div class="inline-field">
        <label for="provider-model">模型 ID</label>
        <div class="row">
          <input id="provider-model" class="field" :value="store.editing.model" @input="store.setModel($event.target.value)"
            placeholder="可手填，也可以稍后在「模型管理」选择" spellcheck="false"/>
          <button class="btn" :disabled="!store.canConnect || ui.isLoadingModels" @click="store.refreshModels">
            <Icon name="refresh" :spinning="ui.isLoadingModels" :size="14"/>获取模型
          </button>
        </div>
      </div>
      <label class="inline-field" v-if="ui.availableModels.length">
        <span>可用模型</span>
        <select class="field" :value="store.editing.model" @change="store.setModel($event.target.value)">
          <option disabled value="">从 {{ ui.availableModels.length }} 个模型中选择</option>
          <option v-for="id in ui.availableModels" :key="id" :value="id">{{ id }}</option>
        </select>
      </label>
      <p>仅填写连接信息也能保存。首个选好模型的配置会自动启用，其他配置需在「接口顺序」启用。</p>
    </div>

    <div class="provider-list">
      <div v-for="(p,i) in list" :key="i" class="row account" :class="{selected: expanded && store.editing===p}">
        <span class="provider-logo"><img v-if="endpointFor(p.baseURL).logo" :src="endpointFor(p.baseURL).logo" alt=""/><Icon v-else name="code" :size="18"/></span>
        <div class="details">
          <b class="ellipsis">{{ store.profileName(p) }}</b>
          <p class="ellipsis" :title="p.baseURL">{{ [p.model, p.baseURL || '待填写地址'].filter(Boolean).join(' · ') }}</p>
        </div>
        <span class="pill">{{ !store.hasCredentials(p)?'待补全':!p.model.trim()?'待选模型':p===store.primary?'首选':p.enabled?'备用':'未启用' }}</span>
        <button class="text-btn" :aria-label="'编辑 '+store.profileName(p)" @click="edit(p)">编辑</button>
        <button class="icon-only" :aria-label="'删除 '+store.profileName(p)" title="删除配置" @click="remove(p)"><Icon name="trash" :size="16"/></button>
      </div>
    </div>
  </template>
</template>

<script setup>
import {computed,ref,nextTick,watch} from 'vue'
import {endpoints,endpointFor} from '../utils/modelCapabilities'
import {useSettingsStore} from '../stores/settings'
import {useUIStore} from '../stores/ui'
import Icon from './Icon.vue'
const store = useSettingsStore()
const ui = useUIStore()
const groups = ['全部','国内','国际','本地']
const group = ref('全部')
const reveal = ref(false)
const query = ref('')
const adding = ref(false)
const list = computed(() => store.tempSettings.profiles)
const picking = computed(() => adding.value || !list.value.length)
const expanded = ref(!!list.value.length && !store.canConnect)
const current = computed(() => endpointFor(store.editing.baseURL))
const custom = ref(current.value.code === 'custom')
const choices = computed(() => endpoints.filter(p =>
  (group.value==='全部' || p.group===group.value || p.code==='custom') &&
  [p.name,p.code,p.url].join(' ').toLowerCase().includes(query.value.trim().toLowerCase())
))
function showPicker() {
  adding.value = true
  query.value = ''
  group.value = '全部'
  reveal.value = false
}
function add(provider) {
  store.addProfile(provider)
  adding.value = false
  edit(store.editing)
}
function edit(p) {
  store.selectProfile(p)
  reveal.value = false
  custom.value = current.value.code === 'custom'
  expanded.value = true
  nextTick(() => document.querySelector('#settings-modal .page')?.scrollTo(0,0))
}
function remove(p) {
  if (store.editing === p) expanded.value = false
  store.removeProfile(p)
}
watch(() => store.editing, () => {
  reveal.value = false
  custom.value = current.value.code === 'custom'
})
</script>

<style scoped>
.providers {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
.providers button {border:1px solid var(--border-default);height:48px;gap:7px;border-radius:10px;font-weight:500;white-space:nowrap}
.providers button:hover {background:var(--accent-muted);border-color:var(--accent-border)}
.identity {display:flex;align-items:center;gap:9px}
.connection {gap:10px;border-color:var(--accent-border)}
.inline-field {display:grid;grid-template-columns:74px minmax(0,1fr);align-items:center;font-weight:500}
.secret {position:relative}
.secret .icon-only {position:absolute;right:3px;top:2px}
.secret input {padding-right:38px}
.provider-list {border:1px solid var(--border-default);border-radius:12px;overflow:hidden}
.account {padding:12px 14px}
.account+.account {border-top:1px solid var(--border-subtle)}
.selected {background:var(--accent-muted)}
.details {flex:1;min-width:0}
.account .text-btn {margin-left:8px}
@media(max-width:900px){.providers button{font-size:12px}}
</style>
