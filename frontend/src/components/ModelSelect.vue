<template>
  <div v-if="!store.providers.length" class="empty">
    <Icon name="brain" :size="28"/>
    <b>暂无已配置的供应商</b>
    <p>在「模型供应商」添加连接后，就能在这里分别选择和测试模型。</p>
  </div>
  <template v-else>
  <div class="panel">
    <ProfilePicker id="model-provider" label="供应商配置"/>
    <p class="ellipsis" :title="store.connection.baseURL">{{ store.connection.baseURL }}</p>
    <div class="row">
      <input class="field" aria-label="当前模型 ID" placeholder="输入模型 ID，或从下方列表选择" :value="store.editing.model" @input="store.setModel($event.target.value)" spellcheck="false"/>
      <button class="btn primary" :disabled="!store.canConnect || !store.connection.model || ui.isTestingConnection" @click="store.testConnection(false)">
        <Icon name="play" :size="14"/>测试文本
      </button>
      <button class="btn" :disabled="!store.canConnect || !store.connection.model || ui.isTestingConnection" @click="store.testConnection(true)">
        <Icon name="image" :size="14"/>测试图片
      </button>
    </div>
    <p v-if="ui.isTestingConnection" role="status">正在测试…</p>
    <p v-else-if="ui.connectionStatus" :class="ui.connectionStatus.type" role="status">{{ ui.connectionStatus.message }}</p>
    <p v-else-if="store.editing.model && !getModelInfo(store.editing.model)">暂未收录此模型，请确认它支持图片输入。</p>
    <p v-else-if="store.editing.model && !getModelCapabilities(store.editing.model).image" class="warning">该模型未标注图片输入能力，可能无法解答截图。</p>
    <p v-else>可分别验证文本和图片输入。</p>
  </div>

  <div class="row">
    <b>可用模型 · {{ filtered.length }}</b>
    <button class="text-btn" @click="store.refreshModels" :disabled="ui.isLoadingModels || !store.canConnect">
      <Icon name="refresh" :spinning="ui.isLoadingModels" :size="14"/>{{ ui.isLoadingModels?'正在获取…':'刷新列表' }}
    </button>
  </div>
  <div class="row" v-if="ui.availableModels.length">
    <label class="find" style="flex:1"><Icon name="search" :size="15"/><input type="search" placeholder="搜索模型 ID" v-model="query"/></label>
    <div class="seg"><button v-for="f in filters" :key="f" :class="{on:filter===f}" @click="filter=f">{{ f }}</button></div>
  </div>
  <div class="list" style="flex:1;min-height:120px">
    <button v-for="{id,cap,known} in filtered" :key="id" :class="{chosen:store.editing.model===id}" @click="store.setModel(id)">
      <Icon name="brain" :size="16"/><span class="ellipsis" :title="id">{{ id }}</span>
      <span class="end"></span>
      <span v-if="!known" class="pill">能力未知</span>
      <span v-if="cap.image" class="pill">图片</span>
      <span v-if="cap.file" class="pill">文件</span>
      <small v-if="cap.contextLength">{{ formatContextLength(cap.contextLength) }}</small>
      <Icon v-if="store.editing.model===id" name="check" :size="16"/>
    </button>
    <div v-if="!filtered.length" class="empty" style="height:100%">
      <Icon name="brain" :size="28"/>
      <b>{{ ui.isLoadingModels?'正在获取列表':ui.availableModels.length?'没有匹配的模型':'尚未加载模型' }}</b>
      <p>部分服务商不提供列表，可以直接使用模型 ID。</p>
      <button v-if="!ui.availableModels.length && !ui.isLoadingModels" class="btn" @click="store.refreshModels">获取模型</button>
    </div>
  </div>
  <p>能力标签仅供参考。测试会发送短文本或内置色块图，可能产生费用。</p>
  </template>
</template>

<script setup>
import ProfilePicker from './ProfilePicker.vue'
import {computed,ref,watch} from 'vue'
import {getModelCapabilities,getModelInfo,formatContextLength} from '../utils/modelCapabilities'
import {useSettingsStore} from '../stores/settings'
import {useUIStore} from '../stores/ui'
import Icon from './Icon.vue'
const store = useSettingsStore()
const ui = useUIStore()
const query = ref('')
const filters = ['全部','支持图片','支持文件']
const filter = ref(filters[0])
watch(() => store.editing, () => {
  query.value = ''
  filter.value = filters[0]
})
const rows = computed(() => ui.availableModels.map(id => ({id,cap:getModelCapabilities(id),known:!!getModelInfo(id)})))
const filtered = computed(() => rows.value.filter(({id,cap}) =>
  id.toLowerCase().includes(query.value.trim().toLowerCase()) &&
  (filter.value===filters[0] || (filter.value===filters[1] ? cap.image : cap.file))
))
</script>

<style scoped>
.error {color:var(--color-error)}
.success {color:var(--color-success)}
</style>
