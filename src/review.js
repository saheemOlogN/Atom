import { structuredPatch } from 'diff'
import { pick } from './picker.js'
import { display, interactive, tint } from './terminal.js'

function visible(line) {
  return line.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,
    char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'))
}

export function formatDiff({ file, before, after, remove }, color = tint) {
  const old = before ?? ''
  const eol = text => text.includes('\r\n') ? 'CRLF' : 'LF'
  const mixed = text => text.includes('\r\n') && /(^|[^\r])\n/.test(text)
  const normalize = text => mixed(text) ? text : text.replaceAll('\r\n', '\n')
  const patch = structuredPatch(file, file, normalize(old), normalize(after), '', '', { context: 3, timeout: 1500 })
  if (!patch) throw new Error('Diff too large to review. Request a smaller change.')
  const lines = []
  if (mixed(old) || mixed(after)) lines.push(color('yellow', 'Mixed line endings. Carriage returns are escaped.'))
  else if (old.includes('\n') && after.includes('\n') && eol(old) !== eol(after)) {
    lines.push(color('yellow', 'Line endings: ' + eol(old) + ' → ' + eol(after)))
  }
  let added = 0
  let removed = 0
  for (const hunk of patch.hunks) {
    let oldLine = hunk.oldStart
    let newLine = hunk.newStart
    lines.push(color('cyan', '@@ -' + oldLine + ',' + hunk.oldLines + ' +' + newLine + ',' + hunk.newLines + ' @@'))
    for (const line of hunk.lines) {
      const sign = line[0]
      if (sign === '\\') {
        lines.push('            ' + line)
        continue
      }
      const left = sign === '+' ? '' : String(oldLine++)
      const right = sign === '-' ? '' : String(newLine++)
      const text = left.padStart(5) + ' ' + right.padStart(5) + '  ' + sign + ' ' + visible(line.slice(1))
      if (sign === '+') {
        added++
        lines.push(color('green', text))
      } else if (sign === '-') {
        removed++
        lines.push(color('red', text))
      } else lines.push(text)
    }
  }
  const title = (remove ? 'Delete ' : before === undefined ? 'Create ' : 'Update ') + visible(file)
  const summary = color('green', '+' + added) + '  ' + color('red', '-' + removed)
  return [color('bold', title) + '    ' + summary, ...lines].join('\n')
}

export async function review(preview, menu = pick, print = console.log, enableAll) {
  const change = typeof preview !== 'string'
  print('\n' + (change ? formatDiff(preview) : display(preview)))
  const labels = change ? ['Reject change', 'Accept change'] : ['Decline', 'Approve once']
  if (preview.undo) labels.splice(0, 2, 'Cancel undo', preview.remove ? 'Delete created file' : 'Restore previous version')
  else if (change && enableAll) labels.push('Accept all file changes this session')
  const title = change ? 'Apply changes to ' + preview.file + '?' : 'Allow this action?'
  const choice = await menu(title, labels, { colors: ['red', 'green', 'yellow'], action: 'confirm' })
  if (choice === 2 && labels.length === 3) {
    enableAll()
    return true
  }
  return choice === 1
}

export function fileApprovals(menu, confirmOnce, print = console.log) {
  let automatic = false
  function setMode(value) {
    automatic = value
    print(automatic ? 'Auto-accepting file writes until exit. Use /approvals to switch back.' : 'Reviewing each file write.')
  }
  return {
    get automatic() { return automatic },
    async configure() {
      if (!menu) return
      const choice = await menu('File approvals · shell commands always ask', [
        'Review every file change', 'Accept all file changes this session'
      ], { selected: automatic ? 1 : 0 })
      if (choice !== undefined) setMode(choice === 1)
    },
    async approve(preview) {
      if (!menu || typeof preview === 'string' || preview.undo) return confirmOnce(preview)
      if (!automatic) return review(preview, menu, print, () => setMode(true))
      print('\n' + formatDiff(preview))
      return true
    }
  }
}

export async function confirm(preview) {
  if (!interactive) return false
  return review(preview)
}
