// Turns Unlighthouse's per-page Lighthouse results into one short summary.
// Usage: node scripts/summarize.mjs <unlighthouse output dir> <summary.md>
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const [dir = '.unlighthouse', out = 'summary.md'] = process.argv.slice(2)
const ORDER = ['seo', 'best-practices', 'accessibility', 'performance']
const NAMES = { seo: 'SEO', 'best-practices': 'Best practices', accessibility: 'Accessibility', performance: 'Speed' }

function findReports(d, acc = []) {
  if (!existsSync(d)) return acc
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) findReports(p, acc)
    else if (f === 'lighthouse.json') acc.push(p)
  }
  return acc
}

const files = findReports(dir)
const pages = []
const audits = {} // id -> { title, cats:Set, pages:[] }
for (const f of files) {
  let r
  try { r = JSON.parse(readFileSync(f, 'utf8')) } catch { continue }
  const url = r.finalDisplayedUrl || r.finalUrl || r.requestedUrl || f
  const scores = {}
  const auditCats = {}
  for (const [key, c] of Object.entries(r.categories || {})) {
    scores[key] = c.score
    for (const ref of c.auditRefs || []) {
      if (ref.weight > 0 || key === 'performance') (auditCats[ref.id] ||= new Set()).add(key)
    }
  }
  pages.push({ url, scores, error: r.runtimeError?.message })
  for (const [id, a] of Object.entries(r.audits || {})) {
    if (!auditCats[id]) continue
    if (a.score === null || a.score === undefined) continue
    if (!['binary', 'numeric', 'metricSavings'].includes(a.scoreDisplayMode)) continue
    if (a.score >= 0.9) continue
    const e = (audits[id] ||= { title: a.title, cats: new Set(), pages: [] })
    auditCats[id].forEach(c => e.cats.add(c))
    e.pages.push(url)
  }
}

const pct = v => (v === null || v === undefined ? 'n/a' : Math.round(v * 100))
const avg = k => {
  const v = pages.map(p => p.scores[k]).filter(x => typeof x === 'number')
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
}
let md = `# BestReviewGuide.co site scan\n\n`
md += `Scanned **${pages.length}** pages on ${new Date().toISOString().slice(0, 10)} (mobile, Lighthouse via Unlighthouse).\n\n`
if (!pages.length) md += `No page results were saved. The site may have blocked the scanner; check the scan step's log.\n`
else {
  md += `## Average scores (out of 100)\n\n| Area | Average | Lowest page |\n|---|---|---|\n`
  for (const k of ORDER) {
    const worst = pages.filter(p => typeof p.scores[k] === 'number').sort((a, b) => a.scores[k] - b.scores[k])[0]
    md += `| ${NAMES[k]} | ${pct(avg(k))} | ${worst ? `${pct(worst.scores[k])} ${worst.url}` : 'n/a'} |\n`
  }
  for (const k of ORDER) {
    const list = Object.entries(audits).filter(([, a]) => a.cats.has(k)).sort((a, b) => b[1].pages.length - a[1].pages.length)
    if (!list.length) continue
    md += `\n## ${NAMES[k]} problems (most pages first)\n\n`
    for (const [id, a] of list.slice(0, 12)) {
      md += `- **${a.title}** (\`${id}\`): ${a.pages.length} of ${pages.length} pages`
      if (a.pages.length <= 3) md += `: ${a.pages.join(', ')}`
      md += `\n`
    }
  }
  const errs = pages.filter(p => p.error)
  if (errs.length) md += `\n## Pages that failed to load\n\n${errs.map(p => `- ${p.url}: ${p.error}`).join('\n')}\n`
}
writeFileSync(out, md)
console.log(`Wrote ${out} for ${pages.length} pages`)
