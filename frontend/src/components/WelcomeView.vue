<template>
  <main class="home">
    <div class="home-inner">
      <section class="start">
        <div class="hero">
          <div class="intro">
            <h1>{{ prompt.title }}</h1>
            <p>{{ prompt.hint }}</p>
            <div class="actions">
              <button class="primary" :disabled="!prompt.action || !!ws.pending" :key="prompt.button" @click="!($event.detail > 1 && count) && prompt.action()">
                <Icon :name="prompt.icon" :size="18" :spinning="!prompt.action"/>
                {{ ws.pending || prompt.button }}
                <kbd v-if="prompt.key">{{ prompt.key }}</kbd>
                <Icon v-else-if="prompt.action" name="chevron-right" :size="16"/>
              </button>
              <button class="more" v-if="ready && count && count<3" :disabled="ws.busy" @click="ws.perform()">＋ 继续截图</button>
              <button class="more" v-if="solution.running" @click="ws.cancel">停止解题</button>
            </div>
          </div>
          <div class="preview" v-if="count">
            <button class="enlarge" title="放大查看截图" @click="zoom=true"><img :src="ws.shots[shown]" alt="待发送的截图"/><Icon name="search" :size="15"/></button>
            <div class="photo-tools">
              <button v-for="(_,i) in ws.shots" :key="i" :aria-label="'查看第 '+(i+1)+' 张'" :class="{current:i===shown}" @click="selected=i">{{ i+1 }}</button>
              <button class="remove" :disabled="ws.busy" @click="api.removeScreenshot(shown)"><Icon name="trash" :size="14"/>移除</button>
            </div>
          </div>
          <CaptureArtwork v-else class="art"/>
        </div>
        <ol class="guide">
          <li v-for="(step,i) in steps" :key="step.title" :class="{done:i<stage, active:i===stage}">
            <span class="step"><Icon name="check" :size="17" v-if="i<stage"/><template v-else>{{ i+1 }}</template></span>
            <div><b>{{ step.title }}</b><small>{{ step.text }}</small></div>
            <Icon v-if="i<2" name="chevron-right" :size="17" class="arrow"/>
          </li>
        </ol>
      </section>

      <section class="config">
        <div class="heading"><h2>解题设置</h2>
          <button @click="ws.openTab('profiles')">管理接口 <Icon name="chevron-right" :size="14"/></button>
        </div>
        <div class="options">
          <button v-for="item in options" :key="item.label" @click="ws.openTab(item.tab)">
            <span class="tile" :class="item.tab"><Icon :name="item.icon" :size="20"/></span>
            <span class="meta"><small>{{ item.label }}</small><b :title="item.value">{{ item.value }}</b></span>
            <Icon name="chevron-right" :size="16" class="arrow"/>
          </button>
        </div>
      </section>
      <button class="shortcuts" @click="ws.openTab('general')" title="查看或调整快捷键">
        <Icon name="keyboard" :size="17"/>
        <span v-for="[action,key] in shortcuts" :key="action">{{ action }} <kbd>{{ key }}</kbd></span>
        <span class="all">全部快捷键 <Icon name="chevron-right" :size="13"/></span>
      </button>
    </div>
  </main>
  <Teleport to="body">
    <div v-if="zoom && count" class="zoom" role="dialog" aria-label="截图预览" @click.self="zoom=false">
      <img :src="ws.shots[shown]" alt="截图原图"/>
      <button @click="zoom=false" aria-label="关闭预览"><Icon name="x" :size="23"/></button>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useSettingsStore } from '../stores/settings'
import { useSolutionStore } from '../stores/solution'
import { useWorkspaceStore } from '../stores/workspace'
import { api } from '../services/api'
import Icon from './Icon.vue'
import CaptureArtwork from './CaptureArtwork.vue'

const prefs = useSettingsStore()
const solution = useSolutionStore()
const ws = useWorkspaceStore()
const config = prefs.settings
const selected = ref(-1)
const zoom = ref(false)
const count = computed(() => ws.shots.length)
const shown = computed(() => selected.value < 0 ? count.value-1 : Math.min(selected.value,count.value-1))
watch(count, () => { selected.value = -1; zoom.value = false })
function escape(e) { if (e.key === 'Escape') zoom.value = false }
onMounted(() => document.addEventListener('keydown', escape))
onUnmounted(() => document.removeEventListener('keydown', escape))

const ready = computed(() => prefs.loaded && !prefs.setupTab)
const stage = computed(() => solution.running ? 3 : !ready.value ? 0 : count.value ? 2 : 1)
const steps = computed(() => [
  {title:'配置模型', text:ready.value ? '已选择 · ' + ws.provider : '选择支持图片的模型'},
  {title:'截取题目', text:prefs.solveShortcut + ' 截图，最多 3 张'},
  {title:'发送解题', text:prefs.sendShortcut + ' 发送并查看答案'}
])
const prompt = computed(() => {
  if (prefs.loadFailed) return {title:'无法读取设置',hint:'请重新加载已保存的接口和快捷键。',icon:'refresh',button:'重新加载',action:prefs.loadSettings}
  if (!prefs.loaded) return {title:'正在准备解题',hint:'读取本机配置和快捷键…',icon:'refresh',button:'加载中'}
  if (solution.running) return {title:ws.status.text,hint:ws.lastRun?.model,icon:'brain',button:'查看回答',action:ws.showAnswers}
  if (!ready.value) {
    const apiStep = prefs.setupTab === 'api'
    return {title:apiStep?'从配置模型开始':'选择一个图片模型',
      hint:count.value ? '已保留 '+count.value+' 张截图，完成配置后即可发送。' :
        apiStep ? '选择供应商，填写 API Key，再选一个支持图片的模型。使用本地服务时可留空密钥。' : '刷新列表或输入模型 ID，建议先测试图片识别，再保存设置。',
      icon:apiStep?'settings':'brain',button:apiStep?'配置模型':'选择模型',action:()=>ws.openTab(prefs.setupTab)}
  }
  if (count.value) return {title:'已截取 '+count.value+' 张图片',
    hint:'点击图片可放大检查。截图将发送至 '+ws.provider+(ws.backups?'，失败时可切换至 '+ws.backups+' 个备用接口':'')+'。'+(config.useResume?'将附带简历内容。':''),
    icon:'send',button:'发送解题',key:prefs.sendShortcut,action:()=>ws.perform(true)}
  return {title:'截取一道题，开始解题',
    hint:(config.screenshotMode === 'window' ? '将本窗口移到题目上方，截取窗口覆盖的区域。' : '把题目显示在主屏幕上，点击下方按钮或按 '+prefs.solveShortcut+' 截取全屏。')+'确认截图后再发送。',
    icon:'camera',button:'截取题目',key:prefs.solveShortcut,action:()=>ws.perform()}
})
const options = computed(() => {
  const scene = prefs.domainCategories.flatMap(c=>c.items).concat(config.customPrompts).find(p=>p.id===config.domainId)
  return [
    {label:'当前模型',value:!prefs.loaded ? '—' : ready.value ? config.model : prefs.setupTab==='api'?'未配置':'未选择',icon:'brain',tab:prefs.setupTab || 'model'},
    {label:'提示词',value:scene?.label || '通用解题',icon:'sparkles',tab:'prompt'},
    {label:'截图范围',value:ws.area,icon:'camera',tab:'screenshot'},
    {label:'简历辅助',value:config.useResume?'已开启':config.resumeContent?'已导入 · 未开启':'未开启',icon:'file',tab:'resume'}
  ]
})
const shortcuts = computed(() => [
  ['删除截图',prefs.deleteShortcut],['隐藏 / 显示',prefs.toggleShortcut],
  ['上一题',prefs.shortcuts.previous?.keyName || (prefs.isMacOS?'⌘4':'F6')],
  ['下一题',prefs.shortcuts.next?.keyName || (prefs.isMacOS?'⌘5':'F7')]
])
</script>

<style scoped>
.home {pointer-events:auto;min-height:0;display:flex;flex:1;overflow:auto;padding:8px 26px 12px;color:var(--text-primary)}
.home-inner {width:100%;max-width:856px;margin:auto;display:grid;gap:clamp(20px,3.6vh,30px)}
button {background:none;color:inherit;border:none;cursor:pointer;font:inherit;display:flex;align-items:center;justify-content:center;gap:8px;min-width:0}
button:disabled {opacity:.6;cursor:wait}
button:focus-visible {outline:2px solid var(--home-accent);outline-offset:3px}
.start {background:var(--surface-elevated);border-radius:21px;border:1px solid var(--accent-border);overflow:hidden;box-shadow:0 8px 30px #4738b009}
.hero {display:flex;align-items:center;justify-content:space-between;min-height:clamp(200px,29vh,232px);gap:14px;
  background:radial-gradient(ellipse at 85% 25%,#aaa6ff27,transparent 65%),linear-gradient(114deg,#7976ff11,#8e87ff21 75%,#72bbff1c);
  padding:0 clamp(24px,4vw,44px)}
.intro {padding:21px 0;min-width:0;flex:1}
h1 {font-size:clamp(26px,3.25vw,34px);line-height:1.28;letter-spacing:-.8px;font-weight:700}
p {font-size:14px;color:var(--text-secondary);line-height:1.75;margin-top:10px;max-width:385px;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.actions {display:flex;gap:18px;align-items:center;margin-top:21px}
.primary {background:linear-gradient(110deg,#6256ee,#5143dd);font-size:14px;font-weight:600;color:#fff;border-radius:11px;height:43px;padding:0 19px;box-shadow:0 4px 10px #4a36da26;gap:10px}
.primary:hover {filter:brightness(1.08)}
.more,.heading button {font-weight:500;color:var(--home-accent);font-size:13px}
.more:hover,.heading button:hover {text-decoration:underline}
.art {width:40%;max-height:210px;filter:drop-shadow(0 9px 9px #4743ad13)}
.preview {width:36%;max-width:260px;min-width:202px;padding:12px;border-radius:13px;background:var(--surface-elevated);border:1px solid var(--border-default);box-shadow:var(--shadow-md);margin:12px 0}
.enlarge {width:100%;height:clamp(113px,16vh,130px);position:relative;cursor:zoom-in;overflow:hidden;border-radius:6px;background:#161622}
.enlarge img {width:100%;height:100%;object-fit:contain}
.enlarge .icon {position:absolute;right:6px;bottom:6px;color:white;background:#18182b99;box-sizing:content-box;padding:4px;border-radius:6px}
.photo-tools {display:flex;gap:5px;margin-top:9px}
.photo-tools button {font-size:12px;height:24px;min-width:24px;border-radius:6px;gap:4px}
.photo-tools button:hover,.photo-tools .current {background:var(--accent-muted);color:var(--home-accent)}
.photo-tools .remove {margin-left:auto;color:var(--text-secondary)}
.zoom {position:fixed;inset:0;background:#090b18dd;display:grid;place-items:center;z-index:250;pointer-events:auto}
.zoom img {max-width:96vw;max-height:85vh;object-fit:contain}
.zoom button {position:absolute;top:20px;right:20px;padding:6px;background:#262739;color:white;border-radius:50%}
.guide {list-style:none;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:21px 0;border-top:1px solid var(--border-subtle)}
.guide li {display:flex;gap:12px;align-items:center;min-width:0;padding:0 0 0 clamp(18px,3.1vw,34px)}
.step {display:grid;place-items:center;border-radius:50%;width:30px;height:30px;flex:none;font-size:14px;font-weight:600;background:var(--surface-card-hover);color:var(--text-secondary)}
.active .step {background:#594ae6;color:white}
.done .step {color:var(--color-success);background:color-mix(in srgb,var(--color-success) 12%,transparent)}
.active b {color:var(--home-accent)}
.arrow {margin-left:auto;color:var(--text-tertiary);flex:none}
.guide div,.meta {min-width:0}
b,small {display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
b {font-size:14px;font-weight:600}
small {font-size:12px;color:var(--text-secondary);margin-top:3px}
.heading {display:flex;align-items:center;justify-content:space-between;margin:0 2px 12px}
.heading button,.all {gap:3px}
h2 {font-size:17px;font-weight:650}
.options {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.options button {background:var(--surface-elevated);border:1px solid var(--border-default);border-radius:14px;text-align:left;padding:18px 14px;gap:11px;box-shadow:var(--shadow-sm)}
.options button:hover {border-color:var(--accent-border);box-shadow:var(--shadow-accent)}
.tile {display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:11px;color:var(--home-accent);background:var(--accent-muted)}
.tile.prompt {color:var(--color-purple);background:#aa77ff16}
.tile.screenshot {color:var(--accent-secondary);background:#00b6be15}
.tile.resume {color:var(--color-info);background:#349aff15}
.meta small {margin:0 0 3px}
.shortcuts {justify-content:flex-start;gap:20px;font-size:12px;color:var(--text-secondary);padding:4px 2px}
.shortcuts span {display:flex;gap:7px;align-items:center}
.shortcuts .all {margin-left:auto;gap:3px}
.shortcuts:hover .all {color:var(--home-accent)}
kbd {display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:22px;padding:0 6px;font:500 11px var(--font-mono);border-radius:5px;background:var(--surface-elevated);border:1px solid var(--border-default);box-shadow:0 1px 0 var(--border-default)}
.primary kbd {background:#ffffff1c;color:white;border-color:#ffffff45}
@media(max-width:900px){
  .home {padding-inline:20px}.options {gap:9px}.options button {gap:8px;padding:15px 11px}.shortcuts {gap:15px}
}
@media(max-height:720px){.guide{padding-block:17px}.home-inner{gap:22px}}
</style>
