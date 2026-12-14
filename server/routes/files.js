import { Router } from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import DriveFile from '../models/DriveFile.js'
import User from '../models/User.js'
import requireAuth from '../middleware/requireAuth.js'
import { ensureUserStorage, getStoredFilePath, removeStoredFile } from '../services/driveStorage.js'

const router = Router()
const maxUploadBytes = 1024 * 1024 * 1024
const upload = multer({
  storage: multer.diskStorage({
    destination(req, file, callback) {
      ensureUserStorage(req.userId).then((directory) => callback(null, directory), callback)
    },
    filename(req, file, callback) {
      callback(null, randomUUID())
    },
  }),
  limits: { fileSize: maxUploadBytes, files: 1 },
})

router.use(requireAuth)

async function findOwnedFolder(folderId, userId) {
  if (!folderId) return null
  const folder = await DriveFile.findOne({ _id: folderId, user: userId, type: 'dir' })
  if (!folder) {
    const error = new Error('Папка не найдена')
    error.status = 404
    throw error
  }
  return folder
}

router.get('/', async (req, res, next) => {
  try {
    const parent = await findOwnedFolder(req.query.parent, req.userId)
    const sortFields = { name: 'name', type: 'type', date: 'createdAt', size: 'size' }
    const sortField = sortFields[req.query.sort] || 'type'
    const files = await DriveFile.find({ user: req.userId, parent: parent?._id ?? null })
      .sort({ type: -1, [sortField]: 1, name: 1 })
      .lean()
    return res.json(files)
  } catch (error) {
    return next(error)
  }
})

router.get('/search', async (req, res, next) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  if (!query) return res.json([])

  try {
    const files = await DriveFile.find({
      user: req.userId,
      name: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' },
    }).sort({ name: 1 }).limit(100).lean()
    return res.json(files)
  } catch (error) {
    return next(error)
  }
})

router.post('/folders', async (req, res, next) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
  if (!name || name.length > 120 || /[\\/]/.test(name)) {
    return res.status(400).json({ message: 'Укажите имя папки до 120 символов без слешей' })
  }

  try {
    const parent = await findOwnedFolder(req.body.parent, req.userId)
    const folder = await DriveFile.create({
      name,
      storedName: randomUUID(),
      type: 'dir',
      user: req.userId,
      parent: parent?._id ?? null,
    })
    return res.status(201).json(folder)
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: 'Файл или папка с таким именем уже существует' })
    return next(error)
  }
})

router.post('/upload', (req, res, next) => {
  upload.single('file')(req, res, (error) => {
    if (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: 'Максимальный размер файла — 1 ГБ' })
      }
      return next(error)
    }
    return next()
  })
}, async (req, res, next) => {
  if (!req.file) return res.status(400).json({ message: 'Файл не выбран' })

  let quotaReserved = false
  try {
    const parent = await findOwnedFolder(req.body.parent, req.userId)
    const quotaUpdate = await User.updateOne(
      { _id: req.userId, $expr: { $lte: [{ $add: ['$usedSpace', req.file.size] }, '$diskSpace'] } },
      { $inc: { usedSpace: req.file.size } },
    )
    if (quotaUpdate.modifiedCount !== 1) {
      return res.status(413).json({ message: 'Недостаточно места в облаке' })
    }
    quotaReserved = true

    const storedFile = await DriveFile.create({
      name: path.basename(req.file.originalname).slice(0, 240) || 'file',
      storedName: req.file.filename,
      type: 'file',
      mimeType: req.file.mimetype || 'application/octet-stream',
      size: req.file.size,
      user: req.userId,
      parent: parent?._id ?? null,
    })
    return res.status(201).json(storedFile)
  } catch (error) {
    if (quotaReserved) await User.updateOne({ _id: req.userId }, { $inc: { usedSpace: -req.file.size } })
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'Файл или папка с таким именем уже существует' })
    }
    return next(error)
  } finally {
    const saved = await DriveFile.exists({ storedName: req.file.filename, user: req.userId })
    if (!saved) await removeStoredFile(req.userId, req.file.filename)
  }
})

router.get('/download/:id', async (req, res, next) => {
  try {
    const file = await DriveFile.findOne({ _id: req.params.id, user: req.userId, type: 'file' })
    if (!file) return res.status(404).json({ message: 'Файл не найден' })
    return res.download(getStoredFilePath(req.userId, file.storedName), file.name)
  } catch (error) {
    return next(error)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    const file = await DriveFile.findOne({ _id: req.params.id, user: req.userId })
    if (!file) return res.status(404).json({ message: 'Файл или папка не найдены' })

    if (file.type === 'dir') {
      const hasChildren = await DriveFile.exists({ user: req.userId, parent: file._id })
      if (hasChildren) return res.status(409).json({ message: 'Сначала удалите содержимое папки' })
    }

    await file.deleteOne()
    if (file.type === 'file') {
      await User.updateOne({ _id: req.userId }, { $inc: { usedSpace: -file.size } })
      await removeStoredFile(req.userId, file.storedName)
    }
    return res.json({ message: 'Удалено' })
  } catch (error) {
    return next(error)
  }
})

router.get('/quota', async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('diskSpace usedSpace')
    if (!user) return res.status(404).json({ message: 'Пользователь не найден' })
    return res.json({ diskSpace: user.diskSpace, usedSpace: user.usedSpace })
  } catch (error) {
    return next(error)
  }
})

export default router