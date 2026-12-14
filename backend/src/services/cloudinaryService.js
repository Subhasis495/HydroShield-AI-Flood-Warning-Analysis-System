const { v2: cloudinary } = require('cloudinary');
const {
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_API_KEY,
  CLOUDINARY_API_SECRET
} = require('../config/env');

const isCloudinaryConfigured = () =>
  Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET);

if (isCloudinaryConfigured()) {
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true
  });
}

/**
 * Upload a base64 image data URI to Cloudinary and return normalized Cloudinary data strings.
 */
const uploadProfileImage = async (imageDataUri, { userId }) => {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary credentials are not configured.');
  }

  const publicId = `user_${String(userId)}`;

  const result = await cloudinary.uploader.upload(imageDataUri, {
    folder: 'hydroshield/avatars',
    public_id: publicId,
    overwrite: true,
    invalidate: true,
    resource_type: 'image',
    transformation: [
      { width: 512, height: 512, crop: 'limit', quality: 'auto', fetch_format: 'auto' }
    ]
  });

  return {
    secureUrl: result.secure_url,
    publicId: result.public_id,
    cloudinaryData: {
      public_id: result.public_id || '',
      asset_id: result.asset_id || '',
      secure_url: result.secure_url || '',
      url: result.url || '',
      format: result.format || '',
      resource_type: result.resource_type || 'image',
      version: result.version !== undefined ? String(result.version) : '',
      signature: result.signature || '',
      original_filename: result.original_filename || '',
      created_at: result.created_at || new Date().toISOString()
    }
  };
};

/**
 * Delete an existing profile image from Cloudinary by public_id.
 */
const deleteProfileImage = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured()) return null;
  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (error) {
    console.warn(`[Cloudinary] Failed to delete asset ${publicId}:`, error.message);
    return null;
  }
};

module.exports = {
  cloudinary,
  isCloudinaryConfigured,
  uploadProfileImage,
  deleteProfileImage
};
