import mongoose from 'mongoose'

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI)

    console.log(`\n✅ MongoDB connected: ${conn.connection.host}`)
    console.log(`📦 Database name: ${conn.connection.name}\n`)

  } catch (err) {
    console.error(`\n❌ [FATAL] MongoDB connection failed: ${err.message}`)
    if (err.name === 'MongooseServerSelectionError' || err.message?.includes('IP')) {
      console.error('\n💡 HINT: Check your MongoDB Atlas Network Access rules!')
      console.error('Render dynamic hosting requires allowing access from anywhere:')
      console.error('1. Go to MongoDB Atlas (cloud.mongodb.com)')
      console.error('2. Navigate to "Network Access" under Security')
      console.error('3. Click "Add IP Address" -> Select "Allow Access from Anywhere" (0.0.0.0/0)')
      console.error('4. Save and redeploy on Render.\n')
    }
    process.exit(1)
  }
}

export default connectDB
