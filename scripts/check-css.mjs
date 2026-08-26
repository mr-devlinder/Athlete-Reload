import { readFile, readdir } from 'node:fs/promises'
import { basename, dirname, extname, join, normalize, relative, resolve } from 'node:path'

async function filesBelow(directory, extensions) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? filesBelow(path, extensions) : extensions.has(extname(path)) ? [path] : []
  }))
  return nested.flat()
}

const cssFiles = await filesBelow('src', new Set(['.css']))
const jsxFiles = await filesBelow('src', new Set(['.js', '.jsx']))
const selectors = new Map()
const declarations = new Map()
const cssClasses = new Set()
const jsxClasses = new Set()
const dynamicClasses = []
const architectureErrors = []
const styleEntry = normalize(join('src', 'styles', 'app.css'))
const workflowEntry = normalize(join('src', 'styles', 'workflows.css'))
const styleLoader = normalize(join('src', 'styles', 'load.js'))
const deprecatedNamePattern = /(?:rework|redesign|foundation|semantics|final)/i

const styleEntries = [styleEntry, workflowEntry]
const ownedStyles = new Set(styleEntries.map((file) => normalize(resolve(file))))
for (const entry of styleEntries) {
  const source = await readFile(entry, 'utf8')
  for (const match of source.matchAll(/@import\s+['"]([^'"]+\.css)['"]/g)) {
    ownedStyles.add(normalize(resolve(dirname(entry), match[1])))
  }
}
const loaderSource = await readFile(styleLoader, 'utf8')
for (const match of loaderSource.matchAll(/import\(\s*['"]([^'"]+\.css)['"]\s*\)/g)) {
  ownedStyles.add(normalize(resolve(dirname(styleLoader), match[1])))
}

for (const file of cssFiles) {
  const normalizedFile = normalize(file)
  if (!ownedStyles.has(normalize(resolve(normalizedFile)))) {
    architectureErrors.push(`${relative('.', file)} is not owned by the centralized style registry`)
  }
  if (deprecatedNamePattern.test(basename(file))) {
    architectureErrors.push(`${relative('.', file)} uses a temporary or historical stylesheet name`)
  }
}

for (const file of cssFiles) {
  const source = await readFile(file, 'utf8')
  for (const match of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = match[1].trim().replace(/\s+/g, ' ')
    const body = match[2].trim().replace(/\s+/g, ' ')
    if (!selector || selector.startsWith('@')) continue
    selectors.set(selector, [...(selectors.get(selector) ?? []), relative('.', file)])
    if (body) declarations.set(body, [...(declarations.get(body) ?? []), selector])
    for (const classMatch of selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)) cssClasses.add(classMatch[1])
  }
}

for (const file of jsxFiles) {
  const source = await readFile(file, 'utf8')
  for (const match of source.matchAll(/import\s+['"]([^'"]+\.css)['"]/g)) {
    const imported = normalize(resolve(dirname(file), match[1]))
    const isStyleEntry = normalize(resolve(imported)) === normalize(resolve(styleEntry))
    if (!isStyleEntry || normalize(file) !== normalize(join('src', 'main.jsx'))) {
      architectureErrors.push(`${relative('.', file)} imports ${match[1]}; only src/main.jsx may import src/styles/app.css`)
    }
  }
  for (const match of source.matchAll(/import\(\s*['"]([^'"]+\.css)['"]\s*\)/g)) {
    if (normalize(file) !== styleLoader) {
      architectureErrors.push(`${relative('.', file)} dynamically imports ${match[1]}; route styles belong in src/styles/load.js`)
    }
  }
  for (const match of source.matchAll(/className\s*=\s*["']([^"']+)["']/g)) match[1].split(/\s+/).forEach((name) => jsxClasses.add(name))
  if (/className\s*=\s*\{/.test(source)) dynamicClasses.push(relative('.', file))
}

const repeated = (map) => [...map].filter(([, locations]) => locations.length > 1)
console.log(JSON.stringify({
  duplicateSelectors: repeated(selectors),
  exactDuplicateDeclarations: repeated(declarations),
  cssClassesNotFoundStaticallyInJsx: [...cssClasses].filter((name) => !jsxClasses.has(name)).sort(),
  jsxStaticClassesWithoutCssSelector: [...jsxClasses].filter((name) => !cssClasses.has(name)).sort(),
  filesWithDynamicClasses: dynamicClasses,
  architectureErrors,
  note: 'Dynamic class names are reported separately and must be reviewed manually; this script never deletes CSS.',
}, null, 2))

if (architectureErrors.length > 0) process.exitCode = 1
