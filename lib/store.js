const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('fs')
const path = require('path')

/**
 * File-based local store (same idea as the previous Next.js API demo store).
 * NOTE: On Render free instances, filesystem persistence may be ephemeral.
 */

const PROJECT_DIR = path.resolve(__dirname, '..')
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(PROJECT_DIR, 'data')
const DATA_FILE = process.env.DATA_FILE ? path.resolve(process.env.DATA_FILE) : path.join(DATA_DIR, 'store.json')
const BUNDLED_DATA_FILE = path.join(PROJECT_DIR, 'data', 'store.json')

function ensureDataDirectory() {
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true })
  }
}

function createDefaultProfileData() {
  return {
    imageUrl: '',
    introduction:
      '안녕하세요, GUGUMA(구구마)입니다.\n일러스트와 캐릭터 모델링 및 배경을 위주로 작업하며 2D와 3D 분야를 접목 및 활용 가능합니다.\n\n업무 연락 및 문의는 이메일로 부탁합니다.',
    workEnvironment: {
      mainPrograms: 'Clip Studio Paint, After Effects',
      subPrograms: 'Photoshop'
    },
    contact: 'artist@example.com'
  }
}

function createDefaultWorkItems() {
  return [
    {
      id: '1',
      title: '못난이',
      youtubeUrl: '',
      description: '루시 "못난이" 뮤직비디오 작업',
      programs: ['After Effects', 'Clip Studio Paint'],
      processImages: [],
      category: 'lucy-motnani',
      createdAt: new Date().toISOString()
    },
    {
      id: '2',
      title: 'Live Love Laugh',
      youtubeUrl: '',
      description: '키스오브라이프 "Live Love Laugh" 작업',
      programs: ['After Effects', 'Premiere Pro'],
      processImages: [],
      category: 'kol-lll',
      createdAt: new Date().toISOString()
    },
    {
      id: '3',
      title: '블루아워',
      youtubeUrl: '',
      description: '"블루아워" 프로젝트 작업',
      programs: ['After Effects', 'Clip Studio Paint'],
      processImages: [],
      category: 'bluehour',
      createdAt: new Date().toISOString()
    }
  ]
}

function createDefaultStoreData() {
  return {
    profileData: createDefaultProfileData(),
    artItems: [],
    workItems: createDefaultWorkItems()
  }
}

function normalizeWorkEnvironment(value, current) {
  if (!value) {
    return current
  }

  if (typeof value === 'string') {
    return {
      mainPrograms: value,
      subPrograms: current.subPrograms
    }
  }

  return {
    mainPrograms: value.mainPrograms ?? current.mainPrograms,
    subPrograms: value.subPrograms ?? current.subPrograms
  }
}

function normalizeProfileData(raw) {
  const defaults = createDefaultProfileData()
  const source = raw ?? {}

  return {
    imageUrl: typeof source.imageUrl === 'string' ? source.imageUrl : defaults.imageUrl,
    introduction: typeof source.introduction === 'string' ? source.introduction : defaults.introduction,
    workEnvironment: normalizeWorkEnvironment(source.workEnvironment, defaults.workEnvironment),
    contact: typeof source.contact === 'string' ? source.contact : defaults.contact
  }
}

const ART_CATEGORIES = ['illustration', 'sketch', 'comic', '3d']

function normalizeArtItems(raw) {
  if (!Array.isArray(raw)) {
    return []
  }

  return raw.map((item, index) => {
    const source = item ?? {}
    const category = ART_CATEGORIES.includes(source.category) ? source.category : 'illustration'

    return {
      id: typeof source.id === 'string' ? source.id : `${Date.now()}-${index}`,
      title: typeof source.title === 'string' ? source.title : '',
      description: typeof source.description === 'string' ? source.description : '',
      images: Array.isArray(source.images) ? source.images.filter((v) => typeof v === 'string') : [],
      category,
      createdAt: typeof source.createdAt === 'string' ? source.createdAt : new Date().toISOString()
    }
  })
}

function normalizeWorkItems(raw, fallback) {
  if (!Array.isArray(raw) || raw.length === 0) {
    return fallback
  }

  return raw.map((item, index) => {
    const source = item ?? {}
    const processImages = Array.isArray(source.processImages)
      ? source.processImages.filter((v) => typeof v === 'string')
      : []

    return {
      id: typeof source.id === 'string' ? source.id : `${Date.now()}-${index}`,
      title: typeof source.title === 'string' ? source.title : '',
      youtubeUrl: typeof source.youtubeUrl === 'string' ? source.youtubeUrl : '',
      description: typeof source.description === 'string' ? source.description : '',
      programs: Array.isArray(source.programs) ? source.programs.filter((v) => typeof v === 'string') : [],
      processImages,
      category: typeof source.category === 'string' ? source.category : '',
      createdAt: typeof source.createdAt === 'string' ? source.createdAt : new Date().toISOString()
    }
  })
}

function writeStoreData(data) {
  ensureDataDirectory()
  writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8')
}

function loadStoreData() {
  const defaults = createDefaultStoreData()

  try {
    if (!existsSync(DATA_FILE)) {
      if (DATA_FILE !== BUNDLED_DATA_FILE && existsSync(BUNDLED_DATA_FILE)) {
        const bundledRaw = readFileSync(BUNDLED_DATA_FILE, 'utf-8')
        const bundledParsed = JSON.parse(bundledRaw) ?? {}

        const bundledNormalized = {
          profileData: normalizeProfileData(bundledParsed.profileData),
          artItems: normalizeArtItems(bundledParsed.artItems),
          workItems: normalizeWorkItems(bundledParsed.workItems, defaults.workItems)
        }

        writeStoreData(bundledNormalized)
        return bundledNormalized
      }

      writeStoreData(defaults)
      return defaults
    }

    const raw = readFileSync(DATA_FILE, 'utf-8')
    const parsed = JSON.parse(raw) ?? {}

    const normalized = {
      profileData: normalizeProfileData(parsed.profileData),
      artItems: normalizeArtItems(parsed.artItems),
      workItems: normalizeWorkItems(parsed.workItems, defaults.workItems)
    }

    writeStoreData(normalized)
    return normalized
  } catch (error) {
    console.error('Failed to load persisted store data:', error)
    return defaults
  }
}

let store = loadStoreData()

function persistStoreData() {
  try {
    writeStoreData(store)
  } catch (error) {
    console.error('Failed to persist store data:', error)
  }
}

// Profile
function getProfile() {
  const normalized = normalizeWorkEnvironment(store.profileData.workEnvironment, {
    mainPrograms: '',
    subPrograms: ''
  })

  const changed =
    store.profileData.workEnvironment.mainPrograms !== normalized.mainPrograms ||
    store.profileData.workEnvironment.subPrograms !== normalized.subPrograms

  if (changed) {
    store = {
      ...store,
      profileData: {
        ...store.profileData,
        workEnvironment: normalized
      }
    }

    persistStoreData()
  }

  return store.profileData
}

function updateProfile(data) {
  const nextWorkEnvironment = normalizeWorkEnvironment(data.workEnvironment, store.profileData.workEnvironment)

  store = {
    ...store,
    profileData: {
      ...store.profileData,
      ...data,
      workEnvironment: nextWorkEnvironment
    }
  }

  persistStoreData()
  return store.profileData
}

// Art
function getArtItems(category) {
  if (category) {
    return store.artItems.filter((item) => item.category === category)
  }
  return store.artItems
}

function getArtItem(id) {
  return store.artItems.find((item) => item.id === id)
}

function addArtItem(item) {
  const newItem = {
    ...item,
    id: Date.now().toString(),
    createdAt: new Date().toISOString()
  }

  store = {
    ...store,
    artItems: [newItem, ...store.artItems]
  }

  persistStoreData()
  return newItem
}

function deleteArtItem(id) {
  const index = store.artItems.findIndex((item) => item.id === id)
  if (index === -1) return false

  const next = [...store.artItems]
  next.splice(index, 1)
  store = {
    ...store,
    artItems: next
  }

  persistStoreData()
  return true
}

function updateArtItem(id, data) {
  const index = store.artItems.findIndex((item) => item.id === id)
  if (index === -1) return undefined

  const next = [...store.artItems]
  next[index] = { ...next[index], ...data }

  store = {
    ...store,
    artItems: next
  }

  persistStoreData()
  return next[index]
}

// Works
function getWorkItems() {
  return store.workItems
}

function getWorkItemByCategory(category) {
  return store.workItems.find((item) => item.category === category)
}

function updateWorkItem(id, data) {
  const index = store.workItems.findIndex((item) => item.id === id)
  if (index === -1) return undefined

  const next = [...store.workItems]
  next[index] = { ...next[index], ...data }

  store = {
    ...store,
    workItems: next
  }

  persistStoreData()
  return next[index]
}

const ADMIN_PASSWORD = '0906'

function verifyAdminPassword(password) {
  return password === ADMIN_PASSWORD
}

module.exports = {
  getProfile,
  updateProfile,
  getArtItems,
  getArtItem,
  addArtItem,
  deleteArtItem,
  updateArtItem,
  getWorkItems,
  getWorkItemByCategory,
  updateWorkItem,
  verifyAdminPassword
}
