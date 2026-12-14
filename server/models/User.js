import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  passwordHash: {
    type: String,
    required: true,
    select: false,
  },
  diskSpace: {
    type: Number,
    default: 10 * 1024 * 1024 * 1024,
  },
  usedSpace: {
    type: Number,
    default: 0,
  },
  avatarName: {
    type: String,
    default: null,
  },
}, { timestamps: true })

export default mongoose.model('User', userSchema)