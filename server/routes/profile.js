import { Router } from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import User from '../models/User.js'
import requireAuth from '../middleware/requireAuth.js'
import { ensureUserStorage, getStoredFilePath, removeStoredFile } from '../services/driveStorage.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
})

const imageSignatures = [
  { mimeType: 'image/jpeg', extension: 'jpg', matches: (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
  { mimeType: 'image/png', extension: 'png', matches: (buffer) => buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mimeType: 'image/webp', extension: 'webp', matches: (buffer) => buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' },
]

router.use(requireAuth)

router.get('/', async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('email avatarName diskSpace usedSpace')
    if (!user) return res.status(404).json({ message: 'Пользователь не найден' })
    return res.json({
      user: { id: user.id, email: user.email, hasAvatar: Boolean(user.avatarName), avatarVersion: user.avatarName || null },
      diskSpace: user.diskSpace,
      usedSpace: user.usedSpace,
    })
  } catch (error) {
    return next(error)
  }
})

router.get('/avatar', async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('avatarName')
    if (!user?.avatarName) return res.status(404).json({ message: 'Аватар не загружен' })
    const avatarName = path.basename(user.avatarName)
    res.set('X-Content-Type-Options', 'nosniff')
    return res.sendFile(getStoredFilePath(req.userId, avatarName), (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    return next(error)
  }
})

router.post('/avatar', (req, res, next) => {
  upload.single('avatar')(req, res, (error) => {
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Размер изображения не должен превышать 5 МБ' })
    }
    if (error) return next(error)
    return next()
  })
}, async (req, res, next) => {
  if (!req.file) return res.status(400).json({ message: 'Выберите изображение' })
  const image = imageSignatures.find((candidate) => candidate.matches(req.file.buffer))
  if (!image) return res.status(415).json({ message: 'Поддерживаются только изображения JPG, PNG и WebP' })

  try {
    const user = await User.findById(req.userId).select('email avatarName')
    if (!user) return res.status(404).json({ message: 'Пользователь не найден' })
    const avatarName = `${randomUUID()}.${image.extension}`
    const directory = await ensureUserStorage(req.userId)
    await writeFile(path.join(directory, avatarName), req.file.buffer, { flag: 'wx' })
    const previousAvatar = user.avatarName
    user.avatarName = avatarName
    await user.save()
    if (previousAvatar) await removeStoredFile(req.userId, previousAvatar)
    return res.json({ user: { id: user.id, email: user.email, hasAvatar: true, avatarVersion: avatarName } })
  } catch (error) {
    return next(error)
  }
})

router.delete('/avatar', async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).select('email avatarName')
    if (!user) return res.status(404).json({ message: 'Пользователь не найден' })
    const previousAvatar = user.avatarName
    user.avatarName = null
    await user.save()
    if (previousAvatar) await removeStoredFile(req.userId, previousAvatar)
    return res.json({ user: { id: user.id, email: user.email, hasAvatar: false, avatarVersion: null } })
  } catch (error) {
    return next(error)
  }
})

export default router