<template>
  <div class="row account-picker">
    <label :for="id">{{ label }}</label>
    <select :id="id" class="field" :value="store.providers.indexOf(store.editing)" @change="store.selectProfile(store.providers[Number($event.target.value)])">
      <option v-for="(p,i) in store.providers" :key="i" :value="i">
        {{ store.profileName(p) }} · {{ p.model || '待选模型' }}{{ p===store.primary?'（首选）':p.enabled?'（备用）':'' }}
      </option>
    </select>
  </div>
</template>

<script setup>
import {useSettingsStore} from '../stores/settings'
defineProps({id:String,label:String})
const store = useSettingsStore()
if (!store.providers.includes(store.editing)) store.selectProfile(store.primary || store.providers[0])
</script>

<style scoped>
label {font-weight:600;white-space:nowrap}
select {min-width:0;flex:1;text-overflow:ellipsis}
</style>
