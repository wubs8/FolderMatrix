const { execSync } = require('child_process')
const path = require('path')
const fs = require('fs-extra')

const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')

function clean() {
  console.log('[build] Cleaning dist directory...')
  fs.removeSync(distDir)
}

function buildMain() {
  console.log('[build] Building main process...')
  execSync('npx tsc -p tsconfig.main.json', { cwd: rootDir, stdio: 'inherit' })
}

function buildPreload() {
  console.log('[build] Building preload script...')
  execSync('npx tsc -p tsconfig.preload.json', { cwd: rootDir, stdio: 'inherit' })
}

function buildRenderer() {
  console.log('[build] Building renderer process...')
  execSync('npx vite build', { cwd: rootDir, stdio: 'inherit' })
}

async function main() {
  clean()
  buildMain()
  buildPreload()
  buildRenderer()
  console.log('[build] Build completed successfully!')
  console.log('[build] Output directory:', distDir)
}

main().catch((err) => {
  console.error('[build] Build failed:', err)
  process.exit(1)
})
