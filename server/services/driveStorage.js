import { mkdir, unlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))
export const storageRoot = path.resolve(serverDirectory, '..', 'storage')

export async function ensureUserStorage(userId) {
  const userDirectory = path.join(storageRoot, String(userId))
  await mkdir(userDirectory, { recursive: true })
  return userDirectory
}

export function getStoredFilePath(userId, storedName) {
  return path.join(storageRoot, String(userId), path.basename(storedName))
}

export async function removeStoredFile(userId, storedName) {
  try {
    await unlink(getStoredFilePath(userId, storedName))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}