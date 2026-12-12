<template>
  <div class="scenes">
    <button v-for="item in presets" :key="item.id" :class="{chosen:item.id===draft.domainId}" @click="draft.domainId=item.id">
      <div class="row"><b>{{ item.label }}</b><Icon v-if="item.id===draft.domainId" name="check" :size="15"/></div>
      <p>{{ item.description }}</p>
    </button>
  </div>
  <div class="row">
    <b>我的提示词</b>
    <button class="text-btn" @click="add">＋ 新建提示词</button>
  </div>
  <div v-if="draft.customPrompts.length" class="custom">
    <button v-for="p in draft.customPrompts" :key="p.id" class="btn" :class="{chosen:p===selected}" @click="draft.domainId=p.id">
      <span class="ellipsis">{{ p.label || '未命名' }}</span>
    </button>
  </div>
  <div v-if="selected" class="panel">
    <div class="row">
      <input class="field" ref="nameField" aria-label="提示词名称" maxlength="40" v-model="selected.label" placeholder="提示词名称，例如 面试练习"/>
      <button class="btn" @click="remove"><Icon name="trash" :size="14"/>删除</button>
    </div>
    <textarea class="field" aria-label="自定义提示词内容" rows="4" maxlength="8000" v-model="selected.text"
      placeholder="写下希望模型完成的任务、回答格式和限制条件。"></textarea>
  </div>
  <div class="row">
    <b>全局补充要求</b>
    <small>对所有模板生效 · {{ draft.prompt.length }}/4000</small>
  </div>
  <textarea class="field" rows="3" maxlength="4000" aria-label="补充提示词" v-model="draft.prompt"
    placeholder="可选，例如代码示例使用 Python，回答控制在 200 字以内。"></textarea>
</template>

<script setup>
import {computed, nextTick, ref} from 'vue'
import {useSettingsStore} from '../stores/settings'
import Icon from './Icon.vue'
const store = useSettingsStore()
const draft = store.tempSettings
const presets = computed(() => store.domainCategories.flatMap(c => c.items))
const selected = computed(() => draft.customPrompts.find(p => p.id === draft.domainId))
const nameField = ref(null)
async function add() {
  const id = 'custom-' + (globalThis.crypto?.randomUUID?.() || Date.now())
  draft.customPrompts.push({id,label:'',text:''})
  draft.domainId = id
  await nextTick()
  nameField.value?.focus()
}
function remove() {
  draft.customPrompts.splice(draft.customPrompts.indexOf(selected.value),1)
  draft.domainId = 'gen-solver'
}
</script>

<style scoped>
.scenes {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
.scenes button {display:block;border:1px solid var(--border-default);border-radius:10px;padding:11px;text-align:left}
.scenes button:hover {background:var(--surface-card)}
.scenes p {margin-top:5px}
.custom {display:flex;flex-wrap:wrap;gap:8px}
.custom button {max-width:100%}
</style>
