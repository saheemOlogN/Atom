import { lstatSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { isUtf8 } from 'node:buffer'

const definitions = {
  list: ['List workspace files recursively', []],
  read: ['Read a relative text file', ['path']],
  search: ['Find literal text in workspace files', ['query']],
  write: ['Create or replace a file with its complete contents', ['path', 'content']],
  run: ['Request permission to run a shell command', ['command']]
}

export const tools = Object.entries(definitions).map(([name, [description, required]]) => ({
  type: 'function',
  function: {
    name, description,
    parameters: {
      type: 'object', required,
      properties: Object.fromEntries(required.map(key => [key, { type: 'string' }]))
    }
  }
}))

function check(path) {
  let current = '.'
  for (const part of path.split(/[\\/]/)) {
    if (!part || part.startsWith('.') || /[:\x00-\x1f]|[. ]$/.test(part) ||
        /^(node_modules|con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)) {
      throw new Error('Use a relative, non-hidden workspace path')
    }
    current = join(current, part)
    const stat = lstatSync(current, { throwIfNoEntry: false })
    if (stat && !(stat.isDirectory() || (stat.isFile() && stat.nlink === 1))) {
      throw new Error('Special files and links are excluded')
    }
  }
  return current
}

function read(path) {
  const file = check(path)
  if (lstatSync(file).size > 256000) throw new Error('File too large')
  return readFileSync(file, 'utf8')
}

function* files(dir = '.') {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || ['node_modules', 'dist', 'coverage'].includes(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    if (entry.isFile()) yield path
  }
}

export async function undo(changes, confirm) {
  const change = changes.at(-1)
  if (!change) return 'Nothing to undo in this session.'
  const { file, before, after } = change
  function verify() {
    const stat = lstatSync(check(file), { throwIfNoEntry: false })
    if (!stat?.isFile() || stat.size !== Buffer.byteLength(after) || !readFileSync(file).equals(Buffer.from(after))) {
      throw new Error(file + ' has changed since Atom saved it. Undo stopped.')
    }
  }
  verify()
  if (!await confirm({ file, before: after, after: before ?? '', undo: true, remove: before === undefined })) {
    return 'Undo canceled.'
  }
  verify()
  if (before === undefined) unlinkSync(file)
  else writeFileSync(file, before)
  changes.pop()
  return (before === undefined ? 'Removed ' : 'Restored ') + file
}

export async function execute({ name, arguments: args }, approve, changes) {
  const spec = tools.find(tool => tool.function.name === name)
  if (!spec || spec.function.parameters.required.some(key => typeof args?.[key] !== 'string')) {
    throw new Error('Invalid tool or arguments')
  }
  if (name === 'read') return read(args.path).slice(0, 16000)
  if (name === 'list' || name === 'search') {
    const lines = []
    for (const file of files()) {
      if (name === 'list') lines.push(file)
      else {
        try {
          const content = read(file)
          if (!content.includes('\0') && content.includes(args.query)) lines.push(file)
        } catch { continue }
      }
      if (lines.length >= 250) break
    }
    return lines.join('\n') || 'No files found'
  }
  if (name === 'write') {
    const file = check(args.path)
    if (/\.[cm]?[jt]sx?$/i.test(file)) {
      const { parse } = await import('@babel/parser')
      const plugins = /\.[cm]?tsx?$/i.test(file) ? ['typescript'] : []
      if (!/\.[cm]?ts$/i.test(file)) plugins.push('jsx')
      try {
        parse(args.content, { sourceType: 'unambiguous', plugins })
      } catch (error) {
        throw new Error('Syntax error in ' + file + ': ' + error.message + '. Nothing saved. Fix the code and try again.')
      }
    }
    const exists = lstatSync(file, { throwIfNoEntry: false })
    let before
    if (exists) {
      if (!exists.isFile() || exists.size > 256000) throw new Error('Cannot review this file safely')
      const bytes = readFileSync(file)
      if (!isUtf8(bytes) || bytes.includes(0)) throw new Error('Expected a UTF-8 text file')
      before = bytes.toString()
    }
    if (before === args.content) return 'No changes to ' + file
    const change = { file, before, after: args.content }
    if (!await approve(change)) return 'Denied'
    check(file)
    if (exists && !readFileSync(file).equals(Buffer.from(before))) {
      throw new Error('File changed during review. Read it again before editing.')
    }
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, args.content, { flag: exists ? 'w' : 'wx' })
    changes?.push(change)
    return 'Saved ' + file
  }
  if (!await approve('Run with full user permissions: ' + JSON.stringify(args.command))) return 'Denied'
  const result = spawnSync(args.command, {
    shell: true, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe']
  })
  if (result.error) throw result.error
  return ('Exit ' + result.status + '\n' + result.stdout + result.stderr).slice(-12000)
}
