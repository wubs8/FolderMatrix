const { execSync, spawn } = require('child_process')
const path = require('path')
const fs = require('fs-extra')

const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')

function log(step)             { console.log(`[dev] ${step}`) }
function ok(msg)               { console.log(`  ✔ ${msg}`) }
function warn(msg)             { console.log(`  ⚠ ${msg}`) }
function fail(msg)             { console.error(`  ✘ ${msg}`); process.exit(1) }

function checkNodeModules() {
  if (!fs.existsSync(path.join(rootDir, 'node_modules'))) {
    log('node_modules 不存在，正在安装依赖...')
    execSync('npm install --no-fund --no-audit', { cwd: rootDir, stdio: 'inherit' })
    ok('依赖安装完成')
  } else {
    ok('node_modules 已就绪')
  }
}

function checkBuild() {
  const mainPath = path.join(distDir, 'main', 'main.js')
  const preloadPath = path.join(distDir, 'main', 'preload.js')
  const rendererPath = path.join(distDir, 'renderer', 'index.html')
  let built = false

  if (!fs.existsSync(mainPath)) {
    log('dist/main 不存在，正在构建主进程...')
    execSync('npx tsc -p tsconfig.main.json', { cwd: rootDir, stdio: 'inherit' })
    built = true
  }
  if (!fs.existsSync(preloadPath)) {
    log('dist/preload 不存在，正在构建预加载脚本...')
    execSync('npx tsc -p tsconfig.preload.json', { cwd: rootDir, stdio: 'inherit' })
    built = true
  }
  if (!fs.existsSync(rendererPath)) {
    log('dist/renderer 不存在，正在构建渲染进程...')
    execSync('npx vite build', { cwd: rootDir, stdio: 'inherit' })
    built = true
  }

  if (built) ok('构建完成')
  else ok('dist 已就绪')
}

function checkUserData() {
  const dbPath = path.join(rootDir, 'data', 'foldermatrix.db')
  if (!fs.existsSync(dbPath)) {
    warn('数据库文件不存在，启动时将自动创建')
  } else {
    const size = fs.statSync(dbPath).size
    ok(`数据库文件已就绪 (${(size / 1024 / 1024).toFixed(1)} MB)`)
  }
}

function checkResources() {
  const resPath = path.join(rootDir, 'resources')
  if (!fs.existsSync(resPath)) {
    warn('resources 目录不存在（仅影响图标）')
  } else {
    ok('resources 已就绪')
  }
}

function killPort(port) {
  try {
    execSync(`powershell -Command "Get-Process -Id (Get-NetTCPConnection -LocalPort ${port} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess) -ErrorAction SilentlyContinue | Stop-Process -Force"`, { stdio: 'pipe' })
  } catch {}
}

function buildMain() {
  execSync('npx tsc -p tsconfig.main.json', { cwd: rootDir, stdio: 'inherit' })
}

function buildPreload() {
  execSync('npx tsc -p tsconfig.preload.json', { cwd: rootDir, stdio: 'inherit' })
}

async function main() {
  console.log('')
  console.log('╔═══════════════════════════════════════╗')
  console.log('║   FolderMatrix - 开发模式启动检查     ║')
  console.log('╚═══════════════════════════════════════╝')
  console.log('')

  checkUserData()
  checkResources()
  checkNodeModules()
  checkBuild()

  fs.ensureDirSync(distDir)

  killPort(5173)
  killPort(5174)
  killPort(5175)

  await new Promise((r) => setTimeout(r, 1500))

  buildMain()
  buildPreload()

  console.log('')
  console.log('[dev] 启动 Vite 开发服务器（端口 5173）...')
  const viteProc = spawn('npx', ['vite', '--port', '5173'], {
    cwd: rootDir,
    stdio: ['ignore', 'pipe', 'inherit'],
    shell: true,
  })

  viteProc.stdout.on('data', (data) => process.stdout.write(data.toString()))

  await new Promise((r) => setTimeout(r, 6000))

  console.log('[dev] 启动 Electron...')
  const electronProc = spawn('npx', ['electron', '.'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, VITE_DEV_SERVER_PORT: '5173' },
  })

  electronProc.on('close', () => {
    viteProc.kill()
    process.exit()
  })

  viteProc.on('close', () => {
    electronProc.kill()
    process.exit()
  })

  process.on('SIGINT', () => {
    viteProc.kill()
    electronProc.kill()
    process.exit()
  })
}

main().catch(console.error)
