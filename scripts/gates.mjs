// Comando de gates do Balcão.
//
// Uso: node scripts/gates.mjs            (a partir da raiz do repositório)
//
// Roda TODAS as verificações sem parar na primeira falha e termina com uma
// linha por violação no formato:
//
//   G<n> <arquivo> <detalhe>
//
// Exemplos: "G4 api/src/http/routes/stats.ts import de @prisma/client em http/"
//           "G10 api/package.json dependência declarada sem uso: left-pad"
//
// Saída 0 quando não há violação; 1 quando há ao menos uma.
// Nenhuma outra linha da saída menciona IDs de regra, para o formato acima
// ser a única fonte de verdade sobre o que falhou.
//
// Regras implementadas (ver docs/gates.md para o texto completo):
//   G1  tsc --noEmit em api/ e web/
//   G2  eslint em api/ e web/ + proibição de comentários de supressão
//   G3  testes unitários da API (vitest, api/src/**/*.test.ts)
//   G4  nada em api/src/http/ importa @prisma/client ou api/src/repositories/
//   G5  process.env só em api/src/config/; import.meta.env só em web/src/config/
//   G6  nada em api/src/services/ importa express, multer ou api/src/http/
//   G7  pacote openai só importado em api/src/integrations/
//   G8  nada em web/ importa arquivos de api/
//   G9  sem imports circulares em api/src/ e web/src/ (madge)
//   G10 sem arquivo, export ou dependência sem uso em api/ e web/ (knip)
//   G11 (própria) sem console.* em api/src/ e web/src/, exceto api/src/infra/logger.ts
//   G12 (própria) testes unitários não importam @prisma/client nem api/src/http/
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const requireFromApi = createRequire(path.join(ROOT, 'api', 'package.json'))
const ts = requireFromApi('typescript')

const violations = []
function add(rule, file, detail) {
  violations.push(`${rule} ${file} ${detail}`)
}

function rel(p) {
  return path.relative(ROOT, p).split(path.sep).join('/')
}

function run(cmd, args, cwd) {
  return spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 })
}

// Ferramentas como o vitest embutem códigos ANSI na saída; sem limpá-los, os
// padrões de parse (ex.: a linha FAIL) não casam.
function stripAnsi(s) {
  return s.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '')
}

function listFiles(dir, exts) {
  const out = []
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(full, exts))
    else if (exts.some((e) => full.endsWith(e))) out.push(full)
  }
  return out
}

// ---------------------------------------------------------------- G1: tipos
for (const proj of ['api', 'web']) {
  const dir = path.join(ROOT, proj)
  const res = run(path.join(dir, 'node_modules', '.bin', 'tsc'), ['--noEmit'], dir)
  const out = `${res.stdout || ''}\n${res.stderr || ''}`
  for (const line of out.split('\n')) {
    const m = line.match(/^([^\s(]+\.tsx?)\((\d+),\d+\): error TS\d+: (.*)$/)
    if (m) add('G1', `${proj}/${m[1]}`, `erro de tipo (linha ${m[2]}): ${m[3]}`)
  }
  if (res.status !== 0 && !violations.some((v) => v.startsWith('G1 ' + proj + '/'))) {
    process.stderr.write(`gates: tsc falhou em ${proj} sem erro parseável:\n${out}`)
  }
}

// ---------------------------------------------------------------- G2: lint
for (const proj of ['api', 'web']) {
  const dir = path.join(ROOT, proj)
  const targets = proj === 'api' ? ['src', 'prisma', 'test'] : ['src']
  const res = run(path.join(dir, 'node_modules', '.bin', 'eslint'), ['--format', 'json', ...targets], dir)
  let parsed = null
  try {
    parsed = JSON.parse(res.stdout || '[]')
  } catch {
    process.stderr.write(`gates: eslint falhou em ${proj} sem saída JSON:\n${res.stdout}\n${res.stderr}`)
  }
  if (parsed) {
    for (const file of parsed) {
      for (const msg of file.messages || []) {
        const kind = msg.severity === 2 ? 'erro' : 'aviso'
        add('G2', rel(file.filePath), `${kind} (linha ${msg.line}): ${msg.message} [${msg.ruleId || 'eslint'}]`)
      }
    }
  }
}

// Comentários de supressão são proibidos em api/src e web/src (parte de G2):
// violar uma regra escondendo-a não é corrigir a violação.
for (const file of [...listFiles(path.join(ROOT, 'api', 'src'), ['.ts']), ...listFiles(path.join(ROOT, 'web', 'src'), ['.ts', '.tsx'])]) {
  const text = fs.readFileSync(file, 'utf8')
  const m = text.match(/eslint-disable|@ts-ignore|@ts-expect-error|@ts-nocheck/)
  if (m) add('G2', rel(file), `comentário de supressão proibido: ${m[0]}`)
}

// ------------------------------------------------------- G3: testes unitários
{
  const dir = path.join(ROOT, 'api')
  const res = run(path.join(dir, 'node_modules', '.bin', 'vitest'), ['run', '--config', 'vitest.config.mts'], dir)
  const out = stripAnsi(`${res.stdout || ''}\n${res.stderr || ''}`)
  const seen = new Set()
  for (const line of out.split('\n')) {
    const m = line.match(/FAIL\s+([^\s]+\.test\.ts)\b/) || line.match(/^\s*[❯>]\s+([^\s]+\.test\.ts)\b.*\bfailed\b/)
    if (m && !seen.has(m[1])) {
      seen.add(m[1])
      add('G3', `api/${m[1].replace(/^\.\//, '')}`, 'teste unitário falhando')
    }
  }
  if (res.status !== 0 && seen.size === 0) {
    process.stderr.write(`gates: vitest falhou sem arquivo de teste parseável:\n${out}`)
  }
}

// ------------------------------------------- G4–G8, G11, G12: análise por AST
const API_SRC = path.join(ROOT, 'api', 'src')
const WEB_SRC = path.join(ROOT, 'web', 'src')

function isUnder(file, dir) {
  const r = path.relative(dir, file)
  return r && !r.startsWith('..') && !path.isAbsolute(r)
}

function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null
  const base = path.resolve(path.dirname(fromFile), spec)
  for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) {
    if (fs.existsSync(cand) && fs.statSync(cand).isFile()) return cand
  }
  return base
}

for (const file of [...listFiles(API_SRC, ['.ts']), ...listFiles(WEB_SRC, ['.ts', '.tsx'])]) {
  const text = fs.readFileSync(file, 'utf8')
  const source = ts.createSourceFile(path.basename(file), text, ts.ScriptTarget.Latest, true)
  const inApi = isUnder(file, API_SRC)
  const inWeb = isUnder(file, WEB_SRC)
  const inApiHttp = inApi && isUnder(file, path.join(API_SRC, 'http'))
  const inApiServices = inApi && isUnder(file, path.join(API_SRC, 'services'))
  const inApiConfig = inApi && isUnder(file, path.join(API_SRC, 'config'))
  const inApiIntegrations = inApi && isUnder(file, path.join(API_SRC, 'integrations'))
  const inWebConfig = inWeb && isUnder(file, path.join(WEB_SRC, 'config'))
  const isUnitTest = inApi && file.endsWith('.test.ts')
  // nomes locais que apontam para o módulo `process` (`import p from 'node:process'`)
  const processAliases = new Set()
  const isProcessModuleCall = (n) =>
    n && ts.isCallExpression(n) && n.arguments.length >= 1 && ts.isStringLiteralLike(n.arguments[0]) &&
    ['process', 'node:process'].includes(n.arguments[0].text) &&
    (n.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(n.expression) && n.expression.text === 'require'))

  const visit = (node) => {
    // módulo referenciado por: import, re-export `export ... from`, `import('x')`,
    // `require('x')`, `import x = require('x')` e tipos `import('x').T`
    let spec = null
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) spec = node.moduleSpecifier.text
    if (
      ts.isCallExpression(node) && node.arguments.length >= 1 && ts.isStringLiteralLike(node.arguments[0]) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
    ) spec = node.arguments[0].text
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && ts.isStringLiteralLike(node.moduleReference.expression)) {
      spec = node.moduleReference.expression.text
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) spec = node.argument.literal.text
    if (spec !== null) {
      const resolved = resolveImport(file, spec)
      const resolvedRel = resolved ? rel(resolved) : null
      if (inApiHttp && (spec === '@prisma/client' || (resolvedRel && resolvedRel.startsWith('api/src/repositories/')))) {
        add('G4', rel(file), `import proibido em http/: ${spec} (use um service)`)
      }
      if (inApiServices && (spec === 'express' || spec === 'multer' || (resolvedRel && resolvedRel.startsWith('api/src/http/')))) {
        add('G6', rel(file), `import proibido em services/: ${spec}`)
      }
      if (spec === 'openai' && !inApiIntegrations) {
        add('G7', rel(file), `pacote openai só pode ser importado em api/src/integrations/`)
      }
      if (inWeb && resolvedRel && resolvedRel.startsWith('api/')) {
        add('G8', rel(file), `import de arquivo da api/ no front: ${spec} (o front tem seus próprios tipos em web/src/domain/)`)
      }
      if (isUnitTest && (spec === '@prisma/client' || (resolvedRel && resolvedRel.startsWith('api/src/http/')))) {
        add('G12', rel(file), `teste unitário não pode importar ${spec} (use fakes)`)
      }
      // `import process from 'node:process'`, `import { env } from 'process'`
      if (inApi && !inApiConfig && ['process', 'node:process'].includes(spec) && ts.isImportDeclaration(node) && node.importClause) {
        const c = node.importClause
        if (c.name) processAliases.add(c.name.text)
        if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) processAliases.add(c.namedBindings.name.text)
        if (c.namedBindings && ts.isNamedImports(c.namedBindings) && c.namedBindings.elements.some((e) => (e.propertyName ?? e.name).text === 'env')) {
          add('G5', rel(file), 'process.env fora de api/src/config/')
        }
      }
    }
    // process.env — também por alias/desestruturação (`const { env } = process`),
    // acesso por colchetes (`process['env']`) e `globalThis.process.env`
    if (inApi && !inApiConfig) {
      const unwrap = (n) => {
        while (
          ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isTypeAssertionExpression(n) ||
          n.kind === ts.SyntaxKind.SatisfiesExpression
        ) n = n.expression
        return n
      }
      const isProcessRef = (raw) => {
        const n = unwrap(raw)
        return (
          (ts.isIdentifier(n) && (n.text === 'process' || processAliases.has(n.text))) ||
          (ts.isPropertyAccessExpression(n) && n.name.text === 'process' && ts.isIdentifier(unwrap(n.expression)) && ['globalThis', 'global'].includes(unwrap(n.expression).text)) ||
          isProcessModuleCall(n)
        )
      }
      let hit = false
      // `const p = require('node:process')` vira alias
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer && isProcessModuleCall(unwrap(node.initializer))) processAliases.add(node.name.text)
      // `process[chave]` com chave dinâmica: não dá para provar que não é `env`
      if (ts.isElementAccessExpression(node) && isProcessRef(node.expression) && !ts.isStringLiteralLike(node.argumentExpression)) hit = true
      if (ts.isPropertyAccessExpression(node) && node.name.text === 'env' && isProcessRef(node.expression)) hit = true
      if (
        ts.isElementAccessExpression(node) &&
        isProcessRef(node.expression) &&
        ts.isStringLiteralLike(node.argumentExpression) &&
        node.argumentExpression.text === 'env'
      ) hit = true
      // `const { env } = process`, `const p = process`, `x = process`
      if (ts.isVariableDeclaration(node) && node.initializer && isProcessRef(node.initializer)) hit = true
      if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && isProcessRef(node.right)) hit = true
      if (hit) add('G5', rel(file), 'process.env fora de api/src/config/')
    }
    // import.meta.env — também `import.meta['env']` e `const m = import.meta`
    if (inWeb && !inWebConfig) {
      let metaHit = false
      if (ts.isPropertyAccessExpression(node) && node.expression.kind === ts.SyntaxKind.MetaProperty && node.name.text === 'env') metaHit = true
      if (
        ts.isElementAccessExpression(node) && node.expression.kind === ts.SyntaxKind.MetaProperty &&
        (!ts.isStringLiteralLike(node.argumentExpression) || node.argumentExpression.text === 'env')
      ) metaHit = true
      if (ts.isVariableDeclaration(node) && node.initializer && node.initializer.kind === ts.SyntaxKind.MetaProperty) metaHit = true
      if (metaHit) add('G5', rel(file), 'import.meta.env fora de web/src/config/')
    }
    // console.*
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'console') {
      const isLogger = rel(file) === 'api/src/infra/logger.ts'
      if ((inApi || inWeb) && !isLogger) add('G11', rel(file), `console.${node.name.text} direto (use o logger de api/src/infra/logger.ts)`)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
}

// ------------------------------------------------------- G9: imports circulares
function findByBasename(dir, base) {
  const hits = []
  const walk = (d) => {
    if (!fs.existsSync(d)) return
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, e.name)
      if (e.isDirectory()) walk(full)
      else if (e.name === base) hits.push(full)
    }
  }
  walk(dir)
  return hits
}

for (const proj of ['api', 'web']) {
  const dir = path.join(ROOT, proj)
  const exts = proj === 'api' ? 'ts' : 'ts,tsx'
  // O madge só está instalado como devDependency da api; usa o binário de
  // lá para os dois projetos (o cwd continua sendo o projeto verificado).
  const res = run(path.join(ROOT, 'api', 'node_modules', '.bin', 'madge'), ['--circular', '--extensions', exts, 'src'], dir)
  const out = stripAnsi(`${res.stdout || ''}\n${res.stderr || ''}`)
  const seenCycles = new Set()
  for (const line of out.split('\n')) {
    const m = line.match(/^\s*\d+\)\s+(.+)$/)
    if (!m) continue
    const chain = m[1].split('>').map((s) => s.trim()).filter(Boolean)
    if (chain.length < 2 || seenCycles.has(m[1])) continue
    seenCycles.add(m[1])
    for (const token of new Set(chain)) {
      const base = path.basename(token)
      const hits = findByBasename(path.join(dir, 'src'), base)
      const target = hits.length === 1 ? rel(hits[0]) : `${proj}/src/${token}`
      add('G9', target, `import circular: ${chain.join(' > ')}`)
    }
  }
}

// ------------------------------------------------------- G10: sem uso (knip)
for (const proj of ['api', 'web']) {
  const dir = path.join(ROOT, proj)
  const res = run(path.join(dir, 'node_modules', '.bin', 'knip'), ['--no-progress'], dir)
  const out = `${res.stdout || ''}\n${res.stderr || ''}`
  let section = null
  for (const raw of out.split('\n')) {
    const line = raw.trim()
    const h = line.match(/^Unused (files|dependencies|devDependencies|exports|exported types) \(\d+\)$/)
    if (h) {
      section = h[1]
      continue
    }
    // Qualquer outro cabeçalho (ex.: "Configuration hints (1)") encerra a
    // seção atual — sem isso, as linhas de hint seriam lidas como arquivos.
    if (/^[A-Z][A-Za-z ]+ \(\d+\)$/.test(line)) {
      section = null
      continue
    }
    if (!line || !section) continue
    if (section === 'files') {
      add('G10', `${proj}/${line}`, 'arquivo sem uso')
    } else if (section === 'dependencies' || section === 'devDependencies') {
      const dep = line.split(/\s+/)[0]
      add('G10', `${proj}/package.json`, `dependência declarada sem uso: ${dep}`)
    } else if (section === 'exports' || section === 'exported types') {
      const m = line.match(/^(\S+)\s+\S+\s+(\S+:\d+:\d+)$/) || line.match(/^(\S+)\s+(\S+:\d+:\d+)$/)
      if (m) {
        const name = m[1]
        const loc = m[2].replace(/:\d+:\d+$/, '')
        add('G10', `${proj}/${loc}`, `export sem uso: ${name}`)
      }
    }
  }
}

// -------------------------------------------------------------------- saída
const unique = [...new Set(violations)].sort()
for (const v of unique) console.log(v)
if (unique.length === 0) {
  console.log('gates: OK — nenhuma violação')
  process.exit(0)
}
console.log(`gates: ${unique.length} violação(ões)`)
process.exit(1)
