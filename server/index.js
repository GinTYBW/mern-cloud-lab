import 'dotenv/config'
import { setServers } from 'node:dns'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import authRouter from './routes/auth.js'
import filesRouter from './routes/files.js'
import profileRouter from './routes/profile.js'

const requiredEnvironment = ['MONGODB_URI', 'JWT_SECRET']
const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name])

if (missingEnvironment.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnvironment.join(', ')}`)
}

const app = express()
const port = Number(process.env.PORT) || 5000

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }))
app.use(express.json({ limit: '10kb' }))
app.use('/api/auth', authRouter)
app.use('/api/files', filesRouter)
app.use('/api/profile', profileRouter)

app.use((error, req, res, next) => {
  console.error(error)
  if (res.headersSent) return next(error)
  return res.status(500).json({ message: 'Внутренняя ошибка сервера' })
})

try {
  setServers(['1.1.1.1'])
  await mongoose.connect(process.env.MONGODB_URI)
  app.listen(port, () => console.log(`Auth API listening on http://localhost:${port}`))
} catch (error) {
  console.error('Could not connect to MongoDB:', error.message)
  process.exitCode = 1
}