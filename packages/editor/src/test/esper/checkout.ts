import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {lstatSync, readFileSync, realpathSync} from 'node:fs'
import {resolve, sep} from 'node:path'

const roots = [
  'src',
  'tests',
  'gherkin-tests',
  'gherkin-spec',
  'vitest.config.ts',
  'react-compiler-sources.ts',
]

export function checkout(root: string) {
  const files: Record<string, string> = {}
  const problems: string[] = []
  function git(...args: string[]) {
    return execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 1024 * 1024,
    })
  }
  try {
    const head = git('rev-parse', 'HEAD').trim()
    const paths =
      git(
        'diff',
        '--no-ext-diff',
        '--no-textconv',
        '--no-renames',
        '--relative',
        '--name-only',
        '-z',
        head,
        '--',
        ...roots,
      ) +
      git('ls-files', '--others', '--exclude-standard', '-z', '--', ...roots)
    const sources = [
      ...new Set(
        paths.split('\0').filter((path) => /\.(tsx?|feature)$/.test(path)),
      ),
    ].sort()
    if (sources.length > 256) {
      problems.push('over 256 changed files')
    }
    for (const path of sources.slice(0, 256)) {
      const file = resolve(root, path)
      try {
        const before = lstatSync(file, {throwIfNoEntry: false})
        if (!before) {
          files[path] = 'missing'
        } else if (
          !file.startsWith(root + sep) ||
          !before.isFile() ||
          before.size > 1024 * 1024 ||
          realpathSync(file) !== file
        ) {
          problems.push(`not hashed: ${path}`)
        } else {
          files[path] = createHash('sha256')
            .update(readFileSync(file))
            .digest('hex')
          const after = lstatSync(file)
          if (before.ino !== after.ino || before.ctimeMs !== after.ctimeMs) {
            problems.push(`unstable: ${path}`)
          }
        }
      } catch {
        problems.push(`unavailable: ${path}`)
      }
    }
    return {head, files, problems}
  } catch {
    return {head: null, files, problems: ['checkout unavailable']}
  }
}
