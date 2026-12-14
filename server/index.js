import 'dotenv/config'
import { setServers } from 'node:dns'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import authRouter from './routes/auth.js'
import filesRouter from './routes/files.js'
import profileRouter from './routes/profile.js'

const requiredEnvironment = ['JWT_SECRET']
const mongoUri = process.env.MONGODB_STANDARD_URI || process.env.MONGODB_URI
if (!mongoUri) requiredEnvironment.push('MONGODB_URI')
const missingEnvironment = requiredEnvironment.filter((name) => name === 'MONGODB_URI' ? !mongoUri : !process.env[name])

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

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))
const clientDist = path.resolve(serverDirectory, '..', 'dist')
app.use(express.static(clientDist))
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    return res.sendFile(path.join(clientDist, 'index.html'))
  }
  return next()
})

app.use((error, req, res, next) => {
  console.error(error)
  if (res.headersSent) return next(error)
  return res.status(500).json({ message: 'Внутренняя ошибка сервера' })
})

try {
  if (process.env.NODE_ENV !== 'production') {
    setServers(['1.1.1.1', '8.8.8.8'])
  }
  await mongoose.connect(mongoUri)
  app.listen(port, () => console.log(`Auth API listening on http://localhost:${port}`))
} catch (error) {
  console.error('Could not connect to MongoDB:', error.message)
  process.exitCode = 1
}