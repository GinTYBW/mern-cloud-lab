import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function createToken(user) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: '1h',
  })
}

function publicUser(user) {
  return { id: user.id, email: user.email, hasAvatar: Boolean(user.avatarName), avatarVersion: user.avatarName || null }
}

router.post('/registration', async (req, res, next) => {
  const body = req.body || {}
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!emailPattern.test(email)) {
    return res.status(400).json({ message: 'Введите корректный email' })
  }
  if (password.length < 4 || password.length > 12) {
    return res.status(400).json({ message: 'Пароль должен содержать от 4 до 12 символов' })
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12)
    await User.create({ email, passwordHash })
    return res.status(201).json({ message: 'Аккаунт создан. Теперь войдите.' })
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'Пользователь с таким email уже существует' })
    }
    return next(error)
  }
})

router.post('/login', async (req, res, next) => {
  const body = req.body || {}
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!emailPattern.test(email) || password.length === 0) {
    return res.status(400).json({ message: 'Проверьте email и пароль' })
  }

  try {
    const user = await User.findOne({ email }).select('+passwordHash')
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Неверный email или пароль' })
    }

    return res.json({ token: createToken(user), user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(401).json({ message: 'Пользователь не найден' })
    return res.json({ user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

export default router