<template>
  <div v-if="ws.shots.length" class="dock">
    <span>待发送 <b>{{ ws.shots.length }}/3</b></span>
    <button v-for="(img,i) in ws.shots" :key="i" class="thumb" :disabled="ws.busy"
      :title="'移除第 '+(i+1)+' 张'" @click="api.removeScreenshot(i)">
      <img :src="img" alt=""/><span>×</span>
    </button>
    <button class="add" @click="ws.viewingHome=true">查看截图</button>
    <button v-if="ws.shots.length<3" class="add" :disabled="ws.busy" @click="ws.perform()">继续截图 {{ prefs.solveShortcut }}</button>
    <button class="send" :disabled="ws.busy" @click="ws.perform(true)"><Icon name="send" :size="15"/>
      {{ prefs.setupTab?'配置模型':'发送解题 '+prefs.sendShortcut }}</button>
  </div>
</template>

<script setup>
import Icon from './Icon.vue'
import { api } from '../services/api'
import { useSettingsStore } from '../stores/settings'
import { useWorkspaceStore } from '../stores/workspace'
const prefs = useSettingsStore()
const ws = useWorkspaceStore()
</script>

<style scoped>
.dock {pointer-events:auto;display:flex;gap:12px;align-items:center;padding:9px 14px;border-radius:14px;
  font-size:13px;align-self:center;background:var(--surface-elevated);border:1px solid var(--border-default);box-shadow:var(--shadow-sm)}
button {cursor:pointer;color:inherit;font:inherit;background:none;border:none}
.thumb {position:relative;display:flex;overflow:hidden;border-radius:6px;border:1px solid var(--border-default)}
.thumb img {width:54px;height:36px;object-fit:cover}
.thumb span {position:absolute;inset:0;display:none;background:#0008;color:white;font-size:20px}
.thumb:hover span,.thumb:focus-visible span {display:grid;place-items:center}
.send {background:#5547e8;display:flex;align-items:center;gap:7px;padding:9px 14px;border-radius:9px;color:white;font-weight:600}
.add {color:var(--home-accent)}
.add:hover {text-decoration:underline}
.send:hover {background:#4838d2}
button:disabled {opacity:.5}
</style>
