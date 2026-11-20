import multer from 'multer'
import { CloudinaryStorage } from 'multer-storage-cloudinary'
import cloudinary from '../config/cloudinary.js'
import { ApiError, StatusCode } from '../utils/apiError.utils.js'

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'distroos/products',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  }
})

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
    if (allowed.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new ApiError(StatusCode.BAD_REQUEST, 'Only JPG, JPEG, PNG, and WebP product images are allowed.'), false)
    }
  },
})

export default upload
