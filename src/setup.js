import { spawnSync } from 'node:child_process'
import { models } from './ollama.js'
import { log } from './terminal.js'

const download = 'https://ollama.com/download'
const local = 'Ollama runs models on your computer using a supported GPU or the CPU.'

function openDownload() {
  const opener = { win32: 'explorer.exe', darwin: 'open', linux: 'xdg-open' }
  const command = opener[process.platform]
  if (command) spawnSync(command, [download], { stdio: 'ignore' })
  console.log('Install Ollama from ' + download + ' and run atom again.')
}

export async function discover(confirm, list = models, run = spawnSync, install = openDownload) {
  let names
  try {
    names = await list()
  } catch (error) {
    if (error.cause?.code !== 'ECONNREFUSED') throw error
    const result = run('ollama', ['--version'], { stdio: 'ignore' })
    if (result.error?.code !== 'ENOENT') {
      throw new Error('Open Ollama or run ollama serve, then restart Atom.')
    }
    log('yellow', 'Atom requires Ollama. ' + local)
    if (!confirm) throw new Error('Install Ollama from ' + download)
    if (await confirm('Install Ollama now? This opens the official download page.')) install()
    return []
  }

  if (names.some(isChat)) return names
  log('yellow', 'No local chat models found. ' + local)
  if (!confirm) throw new Error('Run ollama pull qwen3:4b')
  if (!await confirm('Download qwen3:4b (about 2.5 GB)?')) return []
  const result = run('ollama', ['pull', 'qwen3:4b'], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error('Download failed. Retry with ollama pull qwen3:4b')
  return list()
}

function isChat(name) {
  return !name.includes('embed') && name !== process.env.ATOM_EMBED_MODEL
}

export async function choose(names, picker, preferred = process.env.ATOM_MODEL) {
  const chat = names.filter(isChat)
  if (!chat.length) throw new Error('No local chat model available.')
  if (preferred && !chat.includes(preferred)) throw new Error('Choose a chat model from atom models')
  const index = preferred ? chat.indexOf(preferred) : 0
  if (!picker) return chat[index]
  return picker(chat, index, names.filter(name => !isChat(name)))
}
