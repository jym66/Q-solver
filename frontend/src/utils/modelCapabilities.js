import modelData from '../config/model-capabilities.json'

// Only exact endpoint matches inherit a preset's identity.
export const endpoints = [
    ['openai','OpenAI','国际','https://api.openai.com/v1','openai'],
    ['google','Gemini','国际','https://generativelanguage.googleapis.com/v1beta/openai','gemini-color'],
    ['anthropic','Claude','国际','https://api.anthropic.com/v1','anthropic'],
    ['openrouter','OpenRouter','国际','https://openrouter.ai/api/v1','openrouter'],
    ['alibaba','通义千问','国内','https://dashscope.aliyuncs.com/compatible-mode/v1','qwen-color'],
    ['deepseek','DeepSeek','国内','https://api.deepseek.com','deepseek-color'],
    ['moonshot','Kimi','国内','https://api.moonshot.cn/v1','kimi-color'],
    ['zhipu','智谱 GLM','国内','https://open.bigmodel.cn/api/paas/v4','zhipu-color'],
    ['siliconflow','硅基流动','国内','https://api.siliconflow.cn/v1','siliconcloud-color'],
    ['volcengine','火山方舟','国内','https://ark.cn-beijing.volces.com/api/v3','volcengine-color'],
    ['hunyuan','腾讯混元','国内','https://api.hunyuan.cloud.tencent.com/v1','hunyuan-color'],
    ['minimax','MiniMax','国内','https://api.minimax.cn/v1','minimax-color'],
    ['xai','Grok','国际','https://api.x.ai/v1','grok'],
    ['mistral','Mistral','国际','https://api.mistral.ai/v1','mistral-color'],
    ['groq','Groq','国际','https://api.groq.com/openai/v1','groq'],
    ['together','Together','国际','https://api.together.ai/v1','together-color'],
    ['cerebras','Cerebras','国际','https://api.cerebras.ai/v1','cerebras-color'],
    ['ollama','Ollama','本地','http://localhost:11434/v1','ollama'],
    ['lmstudio','LM Studio','本地','http://localhost:1234/v1','lmstudio'],
    ['custom','自定义','自定义','',''],
].map(([code,name,group,url,logo]) => ({code,name,group,url,logo:logo && '/icons/'+logo+'.svg'}))

export function endpointFor(url) {
    const key = (url || '').trim().replace(/\/+$/, '')
    if (key === 'https://api.deepseek.com/v1') return endpoints.find(p => p.code === 'deepseek')
    return endpoints.find(p => p.url === key) || endpoints.at(-1)
}

// A custom deployment may have an arbitrary name. Do not infer support
// from a substring of a different model's ID.
export function getModelInfo(id) {
    const key = id?.trim().toLowerCase().split('/').pop()
    return key && Object.hasOwn(modelData,key) ? modelData[key] : null
}

export function getModelCapabilities(id) {
    const info = getModelInfo(id)
    return {
        image: !!info?.inputs?.includes('image') || !!info?.supports_image,
        file: !!info?.inputs?.includes('file'),
        contextLength: info?.context_length || 0
    }
}

/**
 * 格式化上下文长度
 */
export function formatContextLength(length) {
    if (!length || length <= 0) return ''

    if (length >= 1000000) {
        const m = length / 1000000
        return m % 1 === 0 ? `${m}M` : `${m.toFixed(1)}M`
    }

    if (length >= 1000) {
        const k = length / 1000
        return k % 1 === 0 ? `${k}K` : `${k.toFixed(0)}K`
    }

    return String(length)
}
