<template>
  <div v-if="!store.providers.length" class="empty">
    <Icon name="wrap" :size="28"/>
    <b>暂无已配置的供应商</b>
    <p>在「模型供应商」添加连接后，这里会自动显示，无需重复填写。</p>
  </div>
  <template v-else>
    <div class="row">
      <b>解题顺序 · 已启用 {{ enabled.length }} / {{ store.providers.length }}</b>
      <p>随供应商配置同步</p>
    </div>
    <div class="queue">
      <section v-for="(p,i) in store.providers" :key="rowKey(p)" class="panel profile" :class="{first:p===store.primary}">
        <div class="row">
          <span class="rank">{{ enabled.includes(p) ? enabled.indexOf(p)+1 : '–' }}</span>
          <span class="provider-logo"><img v-if="endpointFor(p.baseURL).logo" :src="endpointFor(p.baseURL).logo" alt=""/><Icon v-else name="code" :size="18"/></span>
          <div class="details">
            <div class="row">
              <b class="ellipsis" :title="store.profileName(p)">{{ store.profileName(p) }}</b>
              <span class="pill" :class="{active:p===store.primary}">{{ !p.model.trim()?'待选模型':p===store.primary?'首选':p.enabled?'备用':'未启用' }}</span>
            </div>
            <p class="ellipsis" :title="p.baseURL">{{ p.model || '请在「模型管理」选择模型' }} · {{ p.baseURL }}</p>
          </div>
          <div class="tools">
            <button class="icon-only" :aria-label="'上移 '+store.profileName(p)" title="上移" :disabled="!i" @click="store.moveProfile(p,-1)"><Icon name="chevron-up" :size="16"/></button>
            <button class="icon-only" :aria-label="'下移 '+store.profileName(p)" title="下移" :disabled="i===store.providers.length-1" @click="store.moveProfile(p,1)"><Icon name="chevron-down" :size="16"/></button>
          </div>
          <label><input type="checkbox" :checked="enabled.includes(p)" @change="p.enabled=$event.target.checked" :aria-label="'启用 '+store.profileName(p)" :disabled="!p.model.trim()"/>启用</label>
        </div>
        <div v-if="p.enabled && p.model.trim()" class="row options">
          <label>超时<input class="field" type="number" v-model.number="p.timeoutSeconds" min="5" max="600" :aria-label="store.profileName(p)+' 超时秒数'"/>秒</label>
          <label v-if="p!==store.primary"><input type="checkbox" v-model="p.allowResume"/>允许接收简历</label>
          <p v-if="p!==store.primary && store.tempSettings.useResume && !p.allowResume" class="warning">附带简历时跳过</p>
        </div>
      </section>
    </div>
    <p v-if="!enabled.length" class="warning">请选择模型并启用至少一个供应商，才能开始解题。</p>
    <p>每次从首选接口开始。失败时会向下一条启用的接口重发截图和提示词，可能重复计费。停用保留供应商配置。</p>
  </template>
</template>

<script setup>
import {computed} from 'vue'
import {useSettingsStore} from '../stores/settings'
import {endpointFor} from '../utils/modelCapabilities'
import Icon from './Icon.vue'
const store = useSettingsStore()
const keys = new WeakMap()
function rowKey(profile) {
  if (!keys.has(profile)) keys.set(profile, Symbol())
  return keys.get(profile)
}
const enabled = computed(() => store.providers.filter(p => p.enabled && p.model.trim()))
</script>

<style scoped>
.queue {display:grid;gap:10px}
.profile.first {border-color:var(--accent-border)}
.rank {width:20px;text-align:center;font-weight:650;color:var(--text-secondary)}
.first .rank,.active {color:var(--accent)}
.details {flex:1;min-width:0}
.details .row,.options {justify-content:flex-start}
.tools,label {display:flex;align-items:center;white-space:nowrap;gap:6px}
.tools {gap:0}
.options {border-top:1px solid var(--border-subtle);padding-top:10px;gap:22px;font-size:12px}
.options input[type=number] {width:68px;padding:0 6px;height:28px}
</style>
