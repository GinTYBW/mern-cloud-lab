import mongoose from 'mongoose'

const driveFileSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  storedName: { type: String, required: true, unique: true },
  type: { type: String, enum: ['dir', 'file'], required: true },
  mimeType: { type: String, default: 'application/octet-stream' },
  size: { type: Number, default: 0 },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  parent: { type: mongoose.Schema.Types.ObjectId, ref: 'DriveFile', default: null, index: true },
}, { timestamps: true })

driveFileSchema.index({ user: 1, parent: 1, name: 1 }, { unique: true })

export default mongoose.model('DriveFile', driveFileSchema)