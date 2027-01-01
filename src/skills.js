import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const ui = /\b(impeccable|ui|ux|frontend|front-end|website|web app|landing page|responsive|layout|typography|dashboard|css|html|jsx|tsx|react|vue|svelte|tailwind|accessibility|button|navbar|sidebar|dark mode|mobile|stylesheet)\b/i
const fallback = 'Design for the primary task. Preserve existing styles. Use clear typography, intentional spacing, strong contrast, visible keyboard focus and responsive layouts. Avoid generic decoration. Check mobile and desktop.'

export function designGuide(prompt, home = homedir()) {
  if (!ui.test(prompt)) return ''
  const folder = join(home, '.agents', 'skills', 'impeccable')
  try {
    const skill = readFileSync(join(folder, 'SKILL.md'), 'utf8')
    const craft = readFileSync(join(folder, 'reference', 'craft-floor.md'), 'utf8')
    const rules = craft.split('\n').filter(line => /^- \*\*(Contrast|Spacing|Type|States|Copy):/.test(line))
    const principle = skill.split('\n').find(line => line.startsWith('- Scale ambition'))
    if (principle) rules.unshift(principle)
    if (rules.length && skill.includes('impeccable')) return 'Impeccable design guidance:\n' + rules.join('\n').slice(0, 1200)
  } catch {}
  return fallback
}
