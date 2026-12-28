// Lets node import the JSX this package and the @xeplr UI packages ship as
// source, file by file (esbuild's transform, an inline source map each), so
// the tests import src/ itself and coverage counts its own lines. CSS imports
// are empty; JSON imports (a bundler's, with no `with { type: 'json' }`) are
// modules exporting the JSON. Loaded with --import (each test file's @flags line).
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { transformSync } from 'esbuild'

// The @xeplr UI packages write JSX in .js files too.
const jsxInJs = (url) => /\/node_modules\/@xeplr\/ui-[^/]+\/src\//.test(url)

registerHooks({
  resolve(specifier, context, nextResolve) {
    return nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (!url.startsWith('file:')) return nextLoad(url, context)
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    // Only an ES import: these hooks see require() too, which reads JSON itself.
    if (url.endsWith('.json') && jsxInJs(url) && !(context.importAttributes && context.importAttributes.type)) {
      return { format: 'module', source: 'export default ' + readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true }
    }
    if (url.endsWith('.jsx') || (url.endsWith('.js') && jsxInJs(url))) {
      const file = fileURLToPath(url)
      const out = transformSync(readFileSync(file, 'utf8'), {
        loader: 'jsx', jsx: 'automatic', format: 'esm', sourcemap: 'inline', sourcefile: file
      })
      return { format: 'module', source: out.code, shortCircuit: true }
    }
    return nextLoad(url, context)
  }
})
