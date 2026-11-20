import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env') })

export const getSafeTestDbUri = () => {
  return process.env.TEST_MONGODB_URI || process.env.MONGODB_URI
}

export const connectTestDatabase = async () => {
  const uri = getSafeTestDbUri()

  // Fail-Safe Production Guard: prevent accidental data wipes on remote Atlas clusters
  const isCloudUri = uri && (uri.includes('mongodb.net') || uri.includes('cluster0'))
  if (isCloudUri && process.env.ALLOW_CLOUD_TEST_RUN !== 'true') {
    const masked = uri.replace(/:\/\/([^:]+):([^@]+)@/, '://***:***@')
    throw new Error(
      `\n[DATABASE SAFETY GUARD] Refusing to execute mutating tests against cloud MongoDB cluster:\n` +
      `Target: ${masked}\n` +
      `Configure TEST_MONGODB_URI with an isolated local/in-memory database (e.g. mongodb://127.0.0.1:27017/distroos_test)\n` +
      `or set ALLOW_CLOUD_TEST_RUN=true if cloud testing is explicitly intended.\n`
    )
  }

  await mongoose.connect(uri)
  return mongoose.connection
}

export const disconnectTestDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}
