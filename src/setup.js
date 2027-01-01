import { spawnSync } from 'node:child_process'
import { models } from './ollama.js'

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
    console.error('Atom requires Ollama. ' + local)
    if (!confirm) throw new Error('Install Ollama from ' + download)
    if (await confirm('Install Ollama now? This opens the official download page.')) install()
    return []
  }

  if (names.some(isChat)) return names
  console.error('No local chat models found. ' + local)
  if (!confirm) throw new Error('Run ollama pull qwen3:4b')
  if (!await confirm('Download qwen3:4b (about 2.5 GB)?')) return []
  const result = run('ollama', ['pull', 'qwen3:4b'], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error('Download failed. Retry with ollama pull qwen3:4b')
  return list()
}

function isChat(name) {
  return !name.includes('embed') && name !== process.env.ATOM_EMBED_MODEL
}

export async function choose(names, question, preferred = process.env.ATOM_MODEL) {
  const chat = names.filter(isChat)
  if (!chat.length) throw new Error('No local chat model available.')
  if (preferred && !chat.includes(preferred)) throw new Error('Choose a chat model from atom models')
  const index = preferred ? chat.indexOf(preferred) : 0
  if (!question) return chat[index]

  console.log('\nAtom  /  Local Ollama models')
  chat.forEach((name, i) => console.log('  ' + (i + 1) + '. ' + name))
  const embeddings = names.filter(name => !isChat(name))
  if (embeddings.length) console.log('  Embeddings: ' + embeddings.join(', '))
  while (true) {
    const answer = (await question('Choose a model [' + (index + 1) + '] or q to quit > ')).trim()
    if (answer === 'q') return
    if (!answer) return chat[index]
    if (chat.includes(answer)) return answer
    if (/^\d+$/.test(answer) && chat[Number(answer) - 1]) return chat[Number(answer) - 1]
    console.log('Enter a listed number or model name.')
  }
}
