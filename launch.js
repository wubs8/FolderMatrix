/**
 * FolderMatrix - 直接启动脚本
 *
 * 使用方式（任选一种）：
 *   方式1: node launch.js
 *   方式2: 双击 launch.bat（它会调用这个脚本）
 *
 * 这个脚本完全绕过 CMD 和 PowerShell 的编码/换行问题，
 * 直接通过 Node.js 的 child_process 启动 Electron。
 * 不依赖 shell:true，不会产生多余 CMD 窗口。
 */

const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')

const ROOT = __dirname
const DIST = path.join(ROOT, 'dist')
const DB_PATH = path.join(ROOT, 'data', 'foldermatrix.db')
const ELECTRON_CLI = path.join(ROOT, 'node_modules', 'electron', 'cli.js')

// 控制台颜色
const colors = {
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
}

console.log(colors.cyan('===================================='))
console.log(colors.cyan('  FolderMatrix - Node.js Launcher'))
console.log(colors.cyan('====================================\n'))

// 1. 检查数据库
if (fs.existsSync(DB_PATH)) {
  const size = (fs.statSync(DB_PATH).size / 1024 / 1024).toFixed(1)
  console.log(`  [OK] Database (${size} MB)`)
} else {
  console.log(`  [!] Database not found, will be created on startup`)
}

// 2. 检查 node_modules
if (!fs.existsSync(path.join(ROOT, 'node_modules'))) {
  console.log('  -> Installing dependencies...')
  const npmInstall = spawn('npm', ['install', '--no-fund', '--no-audit'], {
    cwd: ROOT,
    stdio: 'inherit',
    shell: true,
  })
  npmInstall.on('exit', (code) => {
    if (code !== 0) {
      console.log(colors.red('  [FAIL] npm install failed'))
      process.exit(1)
    }
    launchApp()
  })
} else {
  launchApp()
}

function launchApp() {
  // 3. 检查构建
  const mainOk = fs.existsSync(path.join(DIST, 'main', 'main.js'))
  const preloadOk = fs.existsSync(path.join(DIST, 'main', 'preload.js'))
  const rendererOk = fs.existsSync(path.join(DIST, 'renderer', 'index.html'))

  const builtOk = mainOk && preloadOk && rendererOk
  if (builtOk) {
    console.log('  [OK] Build artifacts ready\n')
  } else {
    console.log(colors.yellow('  [!] Build artifacts incomplete, may fail to load'))
    if (!mainOk) console.log(colors.yellow('      - main.js missing'))
    if (!preloadOk) console.log(colors.yellow('      - preload.js missing'))
    if (!rendererOk) console.log(colors.yellow('      - index.html missing'))
    console.log('')
  }

  console.log(colors.green('  Starting Electron...\n'))

  // 直接运行 node <project>/node_modules/electron/cli.js .
  // 不经过 shell:true / .cmd 文件，确保无多余窗口
  const electron = spawn(process.execPath, [ELECTRON_CLI, '.'], {
    cwd: ROOT,
    stdio: 'inherit',
  })

  electron.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.log(colors.red(`\n  App exited with code: ${code}`))
    }
    process.exit(code || 0)
  })
}
