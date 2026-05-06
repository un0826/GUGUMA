import { cp, mkdir, rm, stat } from 'fs/promises'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const repoRoot = path.resolve(__dirname, '..', '..')
const frontendDir = path.join(repoRoot, 'frontend')
const backendDir = path.join(repoRoot, 'backend')

const frontendDist = path.join(frontendDir, 'dist')
const backendDist = path.join(backendDir, 'dist')

const frontendStore = path.join(frontendDir, 'data', 'store.json')
const backendStoreDir = path.join(backendDir, 'data')
const backendStore = path.join(backendStoreDir, 'store.json')

const frontendUploads = path.join(frontendDir, 'public', 'uploads')
const backendUploads = path.join(backendDir, 'public', 'uploads')

async function mustBeDirectory(dirPath) {
  const info = await stat(dirPath)
  if (!info.isDirectory()) {
    throw new Error(`${dirPath} is not a directory`)
  }
}

async function mustBeFile(filePath) {
  const info = await stat(filePath)
  if (!info.isFile()) {
    throw new Error(`${filePath} is not a file`)
  }
}

await mustBeDirectory(frontendDist)
await mustBeFile(frontendStore)
await mustBeDirectory(frontendUploads)

await rm(backendDist, { recursive: true, force: true })
await mkdir(backendDist, { recursive: true })
await cp(frontendDist, backendDist, { recursive: true })

await mkdir(backendStoreDir, { recursive: true })
await cp(frontendStore, backendStore)

await mkdir(backendUploads, { recursive: true })
await cp(frontendUploads, backendUploads, { recursive: true })

// Cleanup accidental nested folders that should not be deployed
await rm(path.join(backendUploads, 'backend'), { recursive: true, force: true })
await rm(path.join(backendUploads, 'frontend'), { recursive: true, force: true })

console.log('Synced frontend -> backend')
console.log(`- dist: ${frontendDist} -> ${backendDist}`)
console.log(`- store: ${frontendStore} -> ${backendStore}`)
console.log(`- uploads: ${frontendUploads} -> ${backendUploads}`)
