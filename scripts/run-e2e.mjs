import { spawnSync } from 'node:child_process'

const isWindows = process.platform === 'win32'
const command = isWindows ? 'cmd.exe' : 'npx'
const args = isWindows
  ? ['/d', '/c', 'npx.cmd', 'playwright', 'test', ...process.argv.slice(2)]
  : ['playwright', 'test', ...process.argv.slice(2)]
const result = spawnSync(command, args, {
  env: process.env,
  shell: false,
  stdio: 'inherit',
})

process.exit(result.status ?? 1)
