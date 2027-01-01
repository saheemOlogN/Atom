import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { join, dirname } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { ChromaClient } from 'chromadb'

export async function withChroma(home, action) {
  const port = 20000 + Math.floor(Math.random() * 20000)
  const host = '127.0.0.1'
  const dist = dirname(createRequire(import.meta.url).resolve('chromadb'))
  // Chroma 3.5's CLI dispatch misses the bundled Windows x64 binding.
  const launcher = process.platform === 'win32' && process.arch === 'x64'
    ? ['-e', "require('chromadb-js-bindings-win32-x64-msvc').cli(['chroma', ...process.argv.slice(1)])"]
    : [join(dist, '..', 'cli.mjs')]
  const child = spawn(process.execPath, [
    ...launcher, 'run', '--host', host, '--port', String(port), '--path', join(home, 'chroma')
  ], { cwd: dist, stdio: 'ignore', windowsHide: true, env: { ...process.env, ANONYMIZED_TELEMETRY: 'FALSE' } })
  const stop = () => child.kill('SIGKILL')
  const closed = new Promise(resolve => child.once('close', resolve))
  process.once('exit', stop)
  try {
    const client = new ChromaClient({ host, port })
    for (let i = 0; i < 50; i++) {
      await wait(100)
      if (child.exitCode !== null) break
      try { await client.heartbeat() } catch { continue }
      return await action(client)
    }
    throw new Error('Local Chroma failed to start')
  } finally {
    child.kill('SIGINT')
    const deadline = setTimeout(stop, 2000)
    await closed
    clearTimeout(deadline)
    process.off('exit', stop)
  }
}
