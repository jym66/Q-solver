import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createPinia, setActivePinia} from 'pinia'
import {createServer} from 'vite'

async function setup(t) {
  const server = await createServer({
    root:import.meta.dirname, configFile:false, server:{middlewareMode:true, hmr:false, watch:null},
    optimizeDeps:{disabled:true}
  })
  t.after(() => server.close())
  setActivePinia(createPinia())
  return server
}

test('switching history during failover keeps the two answers separate', async t => {
  const server = await setup(t)
  const {useSolutionStore} = await server.ssrLoadModule('/src/stores/solution.js')
  globalThis.document = {getElementById:()=>null, querySelector:()=>null}
  globalThis.requestAnimationFrame = () => 1
  globalThis.cancelAnimationFrame = () => {}
  const s = useSolutionStore()
  s.handleStreamStart()
  s.handleSolution('older')
  s.handleStreamStart()
  s.setRoute('primary','model-a')
  s.handleStreamChunk('incomplete')
  s.switchHistory('previous')
  s.deleteHistory(0)
  assert.equal(s.history.length,2)
  s.setRoute('backup','model-b')
  s.handleStreamChunk('newer')
  s.handleSolution('newer')
  assert.equal(s.currentRounds[0].aiResponse,'older')
  s.switchHistory('next')
  assert.equal(s.currentRounds[0].aiResponse,'newer')
  assert.equal(s.currentRounds[0].route,'backup · model-b')
  s.switchHistory('next')
  assert.equal(s.currentRounds[0].aiResponse,'older')
})

test('connection drafts isolate credentials and reset résumé consent only on a real primary change', async t => {
  const server = await setup(t)
  const primary = {apiKey:'one',baseURL:'https://api.openai.com/v1',model:'model-a',enabled:true,timeoutSeconds:90}
  let saved = {...primary, useResume:true, resumeContent:'example', domainId:'removed'}
  globalThis.window = {
    addEventListener(){}, dispatchEvent(){},
    go:{app:{App:{
      GetSettings:()=>saved, GetDomainCategories:()=>[],
      UpdateSettings:json=>{saved=JSON.parse(json)},
      RestoreFocus(){}, RemoveFocus(){}, ClearResume(){}
    }}}
  }
  globalThis.document = {documentElement:{setAttribute(){},getAttribute(){},style:{setProperty(){}}}}
  globalThis.getComputedStyle = () => ({getPropertyValue:()=>''})
  const {useSettingsStore} = await server.ssrLoadModule('/src/stores/settings.js')
  const {useUIStore} = await server.ssrLoadModule('/src/stores/ui.js')
  useUIStore().showToast = () => {}
  const s = useSettingsStore()
  await s.loadSettings()
  s.openSettings()
  await Promise.resolve()
  assert.equal(s.tempSettings.domainId,'gen-solver')
  assert.equal(s.tempSettings.useResume,true)
  s.addProfile()
  assert.equal(s.editing.apiKey,'')
  s.changeURL('https://backup.invalid/v1')
  s.editing.apiKey = 'two'
  s.setModel('model-b')
  assert.equal(s.editing.enabled,false)
  assert.equal(s.providers.length,2)
  s.tempSettings.customPrompts.push({id:'custom-1',label:'mine',text:'instructions'})
  await s.saveSettings()
  assert.equal(saved.useResume,true)
  assert.equal(saved.apiKey,'one')
  assert.equal(saved.profiles[1].apiKey,'two')
  s.openSettings()
  await Promise.resolve()
  assert.equal(s.tempSettings.useResume,true)
  const backup = s.providers[1]
  s.selectProfile(backup)
  assert.equal(s.primary.apiKey,'one')
  assert.equal(s.tempSettings.useResume,true)
  backup.enabled = true
  s.moveProfile(backup,-1)
  assert.equal(s.primary,backup)
  assert.equal(s.editing,backup)
  await Promise.resolve()
  assert.equal(s.tempSettings.useResume,false)
  s.tempSettings.customPrompts[0].text='changed'
  s.closeSettings()
  assert.equal(s.settings.customPrompts[0].text,'instructions')
  assert.equal(s.settings.profiles[0].apiKey,'one')
})

test('home actions reflect configuration, queued shots and the actual responding route', async t => {
  const server = await setup(t)
  let sent = 0
  globalThis.window = {
    addEventListener(){}, dispatchEvent(){},
    go:{app:{App:{GetSettings:()=>({}),GetDomainCategories:()=>[],TriggerSend:()=>sent++}}}
  }
  globalThis.document = {
    documentElement:{setAttribute(){},getAttribute(){},style:{setProperty(){}}},
    getElementById:()=>null, querySelector:()=>null
  }
  globalThis.getComputedStyle = () => ({getPropertyValue:()=>''})
  const {useWorkspaceStore} = await server.ssrLoadModule('/src/stores/workspace.js')
  const {useSettingsStore} = await server.ssrLoadModule('/src/stores/settings.js')
  const {useSolutionStore} = await server.ssrLoadModule('/src/stores/solution.js')
  const {useUIStore} = await server.ssrLoadModule('/src/stores/ui.js')
  useUIStore().showToast = () => {}
  const prefs = useSettingsStore(), ws = useWorkspaceStore(), solution = useSolutionStore()
  assert.equal(ws.status.text,'正在初始化')
  await prefs.loadSettings()
  assert.equal(ws.status.text,'待配置接口')
  prefs.settings.apiKey = 'test'
  assert.equal(ws.status.text,'待选择模型')
  prefs.settings.model = 'test'
  assert.equal(ws.status.text,'已配置')
  await ws.perform(true)
  assert.equal(sent,0)
  ws.shots.push('preview')
  assert.equal(ws.status.text,'1 张待发送')
  await ws.perform(true)
  assert.equal(sent,1)
  ws.start()
  solution.handleStreamStart()
  assert.equal(ws.shots.length,0)
  assert.equal(ws.home,false)
  assert.equal(ws.status.text,'等待模型响应')
  ws.route('backup','mock-vl',2)
  assert.equal(ws.status.text,'已切换备用接口')
  assert.equal(ws.lastRun.model,'mock-vl')
  ws.viewingHome = true
  assert.equal(ws.home,true)
  solution.isThinking = true
  assert.equal(ws.status.text,'正在推理')
  solution.isThinking = false
  solution.isLoading = false
  assert.equal(ws.status.text,'正在回答')
  solution.handleSolution('answer')
  ws.finish()
  assert.equal(ws.status.text,'解题完成')
  ws.finish('timeout')
  assert.equal(ws.status.text,'解题失败')
  ws.finish('',true)
  assert.equal(ws.status.text,'已停止')
  ws.showAnswers()
  assert.equal(solution.currentRounds[0].aiResponse,'answer')
})

test('provider library is shared by model selection and failover without changing tabs', async t => {
  const server = await setup(t)
  let config = {baseURL:'https://api.openai.com/v1'}
  let resolveModels
  const calls = []
  globalThis.window = {
    addEventListener(){}, dispatchEvent(){},
    go:{app:{App:{
      GetSettings:()=>config, GetDomainCategories:()=>[],
      UpdateSettings:json=>{config=JSON.parse(json)},
      GetModels:connection=>{calls.push(connection);return new Promise(resolve=>{resolveModels=resolve})},
      TestConnection:connection=>{calls.push(connection);return ''},
      RestoreFocus(){}, RemoveFocus(){}, ClearResume(){}
    }}}
  }
  globalThis.document = {documentElement:{setAttribute(){},getAttribute(){},style:{setProperty(){}}}}
  globalThis.getComputedStyle = () => ({getPropertyValue:()=>''})
  const {useSettingsStore} = await server.ssrLoadModule('/src/stores/settings.js')
  const {useUIStore} = await server.ssrLoadModule('/src/stores/ui.js')
  const ui = useUIStore()
  ui.showToast = () => {}
  const s = useSettingsStore()
  await s.loadSettings()
  s.openSettings()
  assert.equal(s.providers.length,0)
  s.addProfile()
  assert.equal(s.providers.length,0)
  s.editing.apiKey = 'first'
  s.addProfile()
  s.editing.apiKey = 'second'
  assert.equal(s.providers.length,2)
  assert.notEqual(s.providers[0].name,s.providers[1].name)
  await s.saveSettings()
  assert.equal(s.setupTab,'model')
  assert.equal(config.profiles.length,2)
  assert.ok(config.profiles.every(p=>!p.enabled))
  s.openSettings()
  const [first,second] = s.providers
  ui.activeTab = 'model'
  s.selectProfile(first)
  s.setModel('vision-1')
  const request = s.refreshModels()
  s.selectProfile(second)
  s.setModel('vision-2')
  resolveModels(['wrong-account'])
  await request
  assert.deepEqual(ui.availableModels,[])
  await s.testConnection(true)
  assert.equal(calls[0].apiKey,'first')
  assert.equal(calls[1].apiKey,'second')
  assert.equal(ui.activeTab,'model')
  assert.equal(s.primary,first)
  assert.equal(second.enabled,false)
  ui.activeTab = 'profiles'
  second.enabled = true
  s.setModel('')
  s.setModel('vision-2')
  assert.equal(second.enabled,true)
  s.moveProfile(second,-1)
  assert.equal(ui.activeTab,'profiles')
  assert.equal(s.primary,second)
  await s.saveSettings()
  assert.equal(config.apiKey,'second')
  assert.equal(config.model,'vision-2')
  assert.equal(config.profiles[1].model,'vision-1')
  s.openSettings()
  s.removeProfile(s.providers[0])
  assert.equal(s.providers[0].apiKey,'first')
  assert.equal(s.editing.apiKey,'first')
  s.removeProfile(s.providers[0])
  assert.equal(s.providers.length,0)
  await s.saveSettings()
  assert.equal(config.apiKey,'')
  assert.equal(config.profiles.length,0)
})
