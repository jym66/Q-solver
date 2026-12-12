/**
 * Solution Store — 解题结果、流式输出、历史记录
 */
import { defineStore } from 'pinia'
import { ref, reactive, computed, nextTick } from 'vue'
import { renderMarkdownWithLatex } from '../utils/markdown-latex'
import { api } from '../services/api'

export const useSolutionStore = defineStore('solution', () => {
  const history = ref([])
  const activeHistoryIndex = ref(0)
  const running = ref(false)
  const isLoading = ref(false)
  // Thinking chain
  const isThinking = ref(false)
  const thinkingStatusText = ref('Thinking Process')
  const thinkingExpanded = ref(true)
  const isThinkingStalled = ref(false)

  // Stream state (not reactive — internal)
  let streamBuffer = ''
  let thinkingBuffer = ''
  let thinkingStartTime = 0
  let stallTimer = null
  let pendingUserScreenshot = ''

  // 流式渲染：节流 + 全量渲染
  let renderRafId = null
  let renderDirty = false
  const streamingHtml = ref('')

  // Error state
  const errorState = reactive({
    show: false,
    icon: '⚠️',
    title: '出错了',
    desc: '发生了一个未知错误',
    rawError: '',
    showDetails: false,
  })

  // ---- Helpers ----

  function renderMarkdown(md) {
    if (!md) return ''
    return renderMarkdownWithLatex(md)
  }

  function getSummary(item) {
    if (!item) return ''
    if (!item.rounds?.length) return item.summary || ''
    const text = item.rounds[item.rounds.length - 1]?.aiResponse || ''
    return text.substring(0, 30).replace(/\n/g, ' ') + '...'
  }

  function getRoundsCount(item) {
    return item?.rounds?.length || 1
  }

  function createHistoryItem(userScreenshot) {
    return {
      time: new Date().toLocaleTimeString(),
      rounds: [{ userScreenshot: userScreenshot || '', thinking: '', aiResponse: '', error: null }],
    }
  }

  function getCurrentRound(item) {
    if (!item?.rounds?.length) return null
    return item.rounds[item.rounds.length - 1]
  }

  const currentRounds = computed(() => history.value[activeHistoryIndex.value]?.rounds || [])

  function selectHistory(idx) {
    if (!history.value[idx]) return
    activeHistoryIndex.value = idx
    nextTick(() => {
      const el = document.getElementById('content')
      if (el) el.scrollTop = 0
      document.querySelector('.history-item.active')?.scrollIntoView({block:'nearest'})
    })
  }

  function switchHistory(direction) {
    const count = history.value.length
    if (count < 2) return
    const offset = direction === 'previous' ? 1 : -1
    selectHistory((activeHistoryIndex.value + offset + count) % count)
  }

  function setRoute(name, model) {
    const round = history.value[0] && getCurrentRound(history.value[0])
    if (!round) return
    if (round.route) {
      if (renderRafId) cancelAnimationFrame(renderRafId)
      clearTimeout(stallTimer)
      renderRafId = null
      renderDirty = false
      thinkingStartTime = 0
      streamBuffer = thinkingBuffer = streamingHtml.value = ''
      round.thinking = round.aiResponse = ''
      isThinking.value = isThinkingStalled.value = false
      thinkingStatusText.value = 'Thinking Process'
      isLoading.value = true
    }
    round.route = [name, model].filter(Boolean).join(' · ')
  }

  function handleStreamStart() {
    running.value = true
    streamBuffer = ''
    thinkingBuffer = ''
    thinkingStartTime = 0
    isThinking.value = false
    thinkingStatusText.value = 'Thinking Process'
    thinkingExpanded.value = true
    isThinkingStalled.value = false
    if (renderRafId) { cancelAnimationFrame(renderRafId); renderRafId = null }
    renderDirty = false
    streamingHtml.value = ''
    if (stallTimer) clearTimeout(stallTimer)

    history.value.unshift(createHistoryItem(pendingUserScreenshot))
    pendingUserScreenshot = ''
    selectHistory(0)
  }

  function handleStreamChunk(token) {
    if (isLoading.value) isLoading.value = false
    if (isThinking.value) {
      isThinking.value = false
      thinkingExpanded.value = false
      if (stallTimer) clearTimeout(stallTimer)
    }
    streamBuffer += token

    if (history.value.length > 0) {
      const round = getCurrentRound(history.value[0])
      if (round) round.aiResponse = streamBuffer
    }

    // 用 rAF 节流渲染，避免每个 token 都触发 DOM 更新
    if (!renderDirty) {
      renderDirty = true
      renderRafId = requestAnimationFrame(() => {
        renderDirty = false
        renderRafId = null
        streamingHtml.value = renderMarkdownWithLatex(streamBuffer)
        scrollContentToBottom()
      })
    }
  }

  function handleThinkingChunk(token) {
    if (isLoading.value) isLoading.value = false
    if (!isThinking.value) {
      thinkingStartTime = Date.now()
      thinkingExpanded.value = true
    }
    isThinking.value = true
    isThinkingStalled.value = false
    if (stallTimer) clearTimeout(stallTimer)
    stallTimer = setTimeout(() => {
      if (isThinking.value) isThinkingStalled.value = true
    }, 1000)

    thinkingBuffer += token

    if (token.length > 2) {
      if (token.match(/search|web|google/i)) thinkingStatusText.value = 'Searching Internet...'
      else if (token.match(/code|function|import|class/i)) thinkingStatusText.value = 'Generating Code...'
      else if (token.match(/error|bug|fix/i)) thinkingStatusText.value = 'Debugging...'
      else if (token.match(/analyse|analyze|review/i)) thinkingStatusText.value = 'Analyzing...'
    }

    if (history.value.length > 0) {
      const round = getCurrentRound(history.value[0])
      if (round) {
        round.thinking = thinkingBuffer
        round.thinkingStatus = thinkingStatusText.value
      }
    }
    scrollContentToBottom()
  }

  function handleSolution(data) {
    running.value = false
    isLoading.value = false
    isThinking.value = false
    if (stallTimer) clearTimeout(stallTimer)
    thinkingStartTime = 0
    if (renderRafId) { cancelAnimationFrame(renderRafId); renderRafId = null }
    renderDirty = false
    streamingHtml.value = ''
    if (history.value.length > 0) {
      const round = getCurrentRound(history.value[0])
      if (round && !round.aiResponse) round.aiResponse = data
    }
  }

  function handleInlineError(errorInfo) {
    handleSolution('')
    if (history.value.length > 0) {
      const round = getCurrentRound(history.value[0])
      if (round) {
        round.error = {
          title: errorInfo.title || '请求出错',
          desc: errorInfo.desc || '未知错误',
          icon: errorInfo.icon || '❌',
        }
        isLoading.value = false
        isThinking.value = false
        return true
      }
    }
    return false
  }

  function setUserScreenshot(screenshot) { pendingUserScreenshot = screenshot }

  function deleteHistory(index) {
    if (running.value && index === 0) return
    if (index < 0 || index >= history.value.length) return
    history.value.splice(index, 1)
    if (history.value.length === 0) activeHistoryIndex.value = 0
    else if (index <= activeHistoryIndex.value) {
      activeHistoryIndex.value = Math.max(0, activeHistoryIndex.value - 1)
    }
  }

  function scrollContentToBottom() {
    if (activeHistoryIndex.value !== 0) return
    const el = document.getElementById('content')
    if (el) el.scrollTop = el.scrollHeight
  }

  // ---- Export image (migrated from useSolution) ----

  function createRoundCard(round, roundIndex, totalRounds) {
    const card = document.createElement('div')
    card.style.cssText = `display:flex;gap:24px;align-items:stretch;margin-bottom:${roundIndex < totalRounds - 1 ? '24px' : '0'};padding-bottom:${roundIndex < totalRounds - 1 ? '24px' : '0'};border-bottom:${roundIndex < totalRounds - 1 ? '1px dashed #cbd5e1' : 'none'};`
    // Left panel - user input
    const leftPanel = document.createElement('div')
    leftPanel.style.cssText = 'flex:0 0 240px;background:white;border-radius:12px;padding:16px;box-shadow:0 2px 4px rgba(0,0,0,0.05);border:1px solid #e2e8f0;'
    const userHeader = document.createElement('div')
    userHeader.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid #f1f5f9;'
    userHeader.innerHTML = `<div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#4f46e5);display:flex;align-items:center;justify-content:center;color:white;font-size:12px;">👤</div><div><div style="font-weight:600;font-size:12px;color:#334155;">问题 ${roundIndex + 1}</div></div>`
    leftPanel.appendChild(userHeader)
    if (round.userScreenshot?.length) {
      for (const source of round.userScreenshot) {
        const image = document.createElement('img')
        image.src = source
        image.style.cssText = 'width:100%;border-radius:6px;margin-bottom:8px'
        leftPanel.appendChild(image)
      }
    } else {
      const ph = document.createElement('div')
      ph.style.cssText = 'padding:20px;text-align:center;color:#94a3b8;font-size:12px;background:#f8fafc;border-radius:6px;'
      ph.textContent = '无截图'
      leftPanel.appendChild(ph)
    }
    card.appendChild(leftPanel)

    // Right panel - AI response
    const rightPanel = document.createElement('div')
    rightPanel.style.cssText = 'flex:1;background:white;border-radius:12px;padding:16px;box-shadow:0 2px 4px rgba(0,0,0,0.05);border:1px solid #e2e8f0;overflow:hidden;'
    const aiHeader = document.createElement('div')
    aiHeader.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid #f1f5f9;'
    aiHeader.innerHTML = `<div style="width:28px;height:28px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#818cf8);display:flex;align-items:center;justify-content:center;color:white;font-size:12px;">🤖</div><div><div style="font-weight:600;font-size:12px;color:#334155;">AI 回复</div></div>`
    rightPanel.appendChild(aiHeader)
    const aiContent = document.createElement('div')
    aiContent.style.cssText = 'font-size:13px;line-height:1.6;color:#334155;'
    aiContent.innerHTML = renderMarkdown(round.aiResponse || '')
    rightPanel.appendChild(aiContent)
    card.appendChild(rightPanel)
    return card
  }

  async function exportImage(index) {
    const item = history.value[index]
    if (!item) return
    const rounds = item.rounds || []
    if (rounds.length === 0) return
    try {
      const { default: html2canvas } = await import('html2canvas')
      const container = document.createElement('div')
      container.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;padding:28px;background:linear-gradient(135deg,#f8fafc 0%,#e2e8f0 100%);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1e293b;border-radius:16px;'
      if (rounds.length > 1) {
        const title = document.createElement('div')
        title.style.cssText = 'font-size:14px;font-weight:600;color:#64748b;margin-bottom:20px;padding-bottom:12px;border-bottom:1px solid #cbd5e1;'
        title.textContent = `共 ${rounds.length} 轮对话`
        container.appendChild(title)
      }
      rounds.forEach((round, idx) => container.appendChild(createRoundCard(round, idx, rounds.length)))
      const footer = document.createElement('div')
      footer.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-top:20px;padding-top:14px;border-top:1px solid #cbd5e1;font-size:11px;color:#64748b;'
      footer.innerHTML = `<div style="display:flex;align-items:center;gap:6px;"><span style="font-weight:600;">Q-Solver</span></div><div>${new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' })}</div>`
      container.appendChild(footer)
      document.body.appendChild(container)
      const canvas = await html2canvas(container, { backgroundColor: null, scale: 2, useCORS: true, logging: false })
      document.body.removeChild(container)
      const b64 = canvas.toDataURL('image/png')
      await api.saveImageToFile(b64)
    } catch (e) {
      console.error('导出图片失败:', e)
    }
  }

  return {
    history, activeHistoryIndex, isLoading,
    isThinking, thinkingStatusText, thinkingExpanded, isThinkingStalled,
    streamingHtml, errorState, currentRounds,
    renderMarkdown, getSummary, getRoundsCount,
    running, selectHistory, switchHistory, setRoute, handleStreamStart, handleStreamChunk, handleThinkingChunk,
    handleSolution, handleInlineError,
    setUserScreenshot, deleteHistory, exportImage,
  }
})
