// Imports the competition material into this repository's tree.
//
// The source is a one-off local directory; this script exists so the mapping
// from "the files as they were" to "the tree pages use" is written down rather
// than remembered. It is idempotent and safe to re-run.
//
// ## Rules it encodes
//
// - **drawio-related files live only under `diagram/`.** A drawio-related file
//   is one of: the `.drawio` source, its `.预览.png`, or its `.drawio.png`.
//   Nothing else may appear under `diagram/`, and no drawio output may appear
//   anywhere else. `.svg` is dropped — the source plus a raster render is
//   enough, and a third vector form is not something the site consumes.
// - **`png/` is the source, `webp/` is derived.** This script writes PNG only;
//   `to-webp.mjs` mirrors it.
// - **The directory expresses the level; the filename only names the thing.**
//   No prefix repeated from the parent, no numeric prefix for sort order.
//
// ## Usage
//
//     node tool/import-material.mjs [--dry-run]
//
// The source path is a constant because this is a one-off import; if the
// material ever moves, update `SOURCE` and re-run.

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'

const SOURCE = 'D:/25080/Desktop/HTTP/华北五省计算机应用大赛-2026'
const ROOT = 'luminous'

// ---------------------------------------------------------------------------
// Diagrams: 41 entries, each a .drawio plus a rendered PNG, grouped by theme.
// ---------------------------------------------------------------------------

/** @type {Array<[string, string, string]>} [Chinese name, slug, theme] */
const DIAGRAMS = [
  // architecture
  ['系统架构', 'system-architecture', 'architecture'],
  ['整洁架构', 'clean-architecture', 'architecture'],
  ['DDD模型', 'ddd-model', 'architecture'],
  ['离线优先架构', 'offline-first', 'architecture'],
  ['三机部署拓扑', 'three-machine-topology', 'architecture'],
  ['运行时配置三层', 'runtime-config-layers', 'architecture'],
  ['两层编排', 'two-layer-orchestration', 'architecture'],
  ['事件与发件箱', 'events-and-outbox', 'architecture'],
  // data
  ['数据模型ER', 'data-model-er', 'data'],
  ['双图谱与检索路径', 'dual-graph-retrieval', 'data'],
  ['图谱与片段对比', 'graph-vs-chunks', 'data'],
  ['图谱与记录的价值', 'graph-and-record-value', 'data'],
  ['图数据库的作用', 'graph-db-role', 'data'],
  // retrieval
  ['检索编排决策流', 'retrieval-orchestration', 'retrieval'],
  ['命题级溯源', 'proposition-trace', 'retrieval'],
  ['覆盖率与弃权', 'coverage-and-abstention', 'retrieval'],
  ['RAG局限', 'rag-limits', 'retrieval'],
  ['建议引擎数据流', 'suggestion-pipeline', 'retrieval'],
  ['关联模型四层', 'relation-model-layers', 'retrieval'],
  // delivery
  ['五个表面与全屏助手', 'five-surfaces-assistant', 'delivery'],
  ['五表面组件挂载', 'five-surfaces-mounting', 'delivery'],
  ['我的表面与编辑入口', 'my-surface-editing', 'delivery'],
  ['六端交付面', 'six-delivery-surfaces', 'delivery'],
  ['八端交付面', 'eight-delivery-surfaces', 'delivery'],
  ['用户旅程', 'user-journey', 'delivery'],
  // assistant
  ['助手编排', 'assistant-orchestration', 'assistant'],
  ['助手工具分区', 'assistant-tool-zones', 'assistant'],
  ['AI五入口与权限', 'ai-five-entries-permissions', 'assistant'],
  // engineering
  ['端云合同驱动', 'end-cloud-contract', 'engineering'],
  ['提案式写入', 'proposal-write', 'engineering'],
  ['错误分类与降级', 'error-taxonomy', 'engineering'],
  ['错误处理模式对比', 'error-handling-compare', 'engineering'],
  ['失败请求路径', 'failed-request-path', 'engineering'],
  ['提醒三通道投递去重', 'reminder-3channels-dedup', 'engineering'],
  ['中文侧链路', 'lang-link-cn', 'engineering'],
  ['英文侧链路', 'lang-link-en', 'engineering'],
  // product
  ['产品边界', 'product-boundary', 'product'],
  ['五个缺陷到创新点', 'five-defects-to-innovations', 'product'],
  // ops
  ['端到端可观测', 'end-to-end-observability', 'ops'],
  ['登录与接入路径', 'login-and-access-path', 'ops'],
  ['目录', 'directory', 'ops'],
]

/** Where a diagram's `.drawio` source lives, by name. */
const DRAWIO_DIRS = [`${SOURCE}/PPT/素材/drawiov4`, `${SOURCE}/PPT/素材/document`]

/** The rendered PNG of a diagram; `document/` renders into `fivetimes/`. */
function renderOf(name) {
  const candidates = [
    `${SOURCE}/PPT/素材/drawiov4/${name}.预览.png`,
    `${SOURCE}/PPT/素材/document/${name}.预览.png`,
    `${SOURCE}/PPT/素材/document/fivetimes/${name}.drawio.png`,
  ]
  return candidates.find((path) => existsSync(path)) ?? null
}

function drawioOf(name) {
  return DRAWIO_DIRS.map((dir) => join(dir, `${name}.drawio`)).find((path) => existsSync(path)) ?? null
}

// ---------------------------------------------------------------------------
// Everything else.
// ---------------------------------------------------------------------------

const COLLAGE_INTRO = [1, 2, 3].map((i) => ({
  from: `${SOURCE}/作品简介图/Luminous作品简介图${i}.jpg`,
  to: `collage/jpg/intro-${String(i).padStart(2, '0')}.jpg`,
}))

const COLLAGE_DOCS = {
  管理端四联: 'admin-grid',
  接口文档四联: 'api-docs-grid',
  桌面端四联: 'desktop-grid',
  '拼版1-低负担记录与个人上下文': 'record-context',
  '拼版3-智能体问答与证据溯源': 'assistant-provenance',
  '拼版4-账号入口与提醒触达': 'account-reminder',
}

const SLIDE_DIR = `${SOURCE}/PPT/image/Luminous-稀疏记录与医药双图谱关联的健康智能体-beta.4`

const MANUAL_SKIP = new Set(['video'])

/** Ops captures, grouped by what they show rather than where they came from. */
const OPS_GROUPS = {
  monitoring: {
    '监控-grafana四联': 'grafana-quad',
    '监控-metrics四联': 'metrics-quad',
    grafana: 'grafana',
  },
  observability: {
    链路双拼: 'trace-chain-dual',
    日志双拼: 'log-parse-dual',
    trace: 'trace',
    traces_detail: 'traces-detail',
    logs: 'logs',
    status_code: 'status-code',
  },
  alerting: { alert_rules: 'alert-rules', alert: 'alert' },
  queue: { 队列双拼: 'queue-dual', bullmq_job: 'bullmq-job' },
  knowledge: {
    lightRAG_overview: 'lightrag-overview',
    lightRAG_label: 'lightrag-label',
  },
  metrics: {
    '代码规模-scc': 'code-size-scc',
    P99: 'p99',
    memory: 'memory',
    dirty_bytes: 'dirty-bytes',
  },
  misc: { 手表三连: 'watch-triple', docs: 'docs' },
}

// ---------------------------------------------------------------------------

function copies() {
  const out = []

  for (const [name, slug, theme] of DIAGRAMS) {
    const drawio = drawioOf(name)
    if (drawio) out.push([drawio, `diagram/${theme}/drawio/${slug}.drawio`])
    const render = renderOf(name)
    if (render) out.push([render, `diagram/${theme}/png/${slug}.png`])
  }

  for (const item of COLLAGE_INTRO) out.push([item.from, item.to])

  for (const [name, slug] of Object.entries(COLLAGE_DOCS)) {
    out.push([`${SOURCE}/素材/文档截图/${name}.png`, `collage/png/${slug}.png`])
  }

  if (existsSync(SLIDE_DIR)) {
    const slides = readdirSync(SLIDE_DIR)
      .filter((name) => /^\d+\.jpg$/.test(name))
      .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]))
    for (const name of slides) {
      const number = String(Number(name.match(/\d+/)[0])).padStart(2, '0')
      // JPEG is this kind's native source: the deck was exported as JPEG and
      // carries no layer or transparency that a PNG would preserve. Wrapping it
      // in PNG multiplied the set 5x for no gain, so the jpg stays the source.
      out.push([`${SLIDE_DIR}/${name}`, `slide/jpg/${number}.jpg`])
    }
  }

  const manualRoot = `${SOURCE}/manual`
  if (existsSync(manualRoot)) {
    for (const module of readdirSync(manualRoot, { withFileTypes: true })) {
      if (!module.isDirectory() || MANUAL_SKIP.has(module.name)) continue
      for (const file of readdirSync(join(manualRoot, module.name))) {
        if (extname(file).toLowerCase() !== '.png') continue
        out.push([
          join(manualRoot, module.name, file),
          `manual/png/${module.name}/${basename(file)}`,
        ])
      }
    }
  }

  for (const [group, items] of Object.entries(OPS_GROUPS)) {
    for (const [name, slug] of Object.entries(items)) {
      out.push([`${SOURCE}/素材/images/${name}.png`, `ops/png/${group}/${slug}.png`])
    }
  }

  return out
}

function main() {
  const dryRun = process.argv.includes('--dry-run')
  const pairs = copies()

  let copied = 0
  const missing = []

  for (const [from, to] of pairs) {
    if (!existsSync(from)) {
      missing.push(from)
      continue
    }
    const target = join(ROOT, to)
    if (dryRun) {
      console.log(`${from} -> ${target}`)
    } else {
      mkdirSync(dirname(target), { recursive: true })
      copyFileSync(from, target)
    }
    copied += 1
  }

  console.log(`${copied} ${dryRun ? 'planned' : 'copied'}, ${missing.length} missing`)
  for (const path of missing) console.log(`  missing: ${path.replace(`${SOURCE}/`, '')}`)
}

main()
