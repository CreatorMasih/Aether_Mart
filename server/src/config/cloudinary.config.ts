import { v2 as cloudinary, UploadApiResponse, UploadApiOptions } from 'cloudinary';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { createModuleLogger } from '../utils/logger';

const log = createModuleLogger('Cloudinary');

// ─── Configuration ────────────────────────────────────────────────────────────

function isCloudinaryConfigured(): boolean {
  const name = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  return Boolean(
    name && key && secret &&
    !name.includes('placeholder') &&
    !key.includes('placeholder') &&
    !secret.includes('placeholder')
  );
}

export function initializeCloudinary(): void {
  if (!isCloudinaryConfigured()) {
    log.warn('Cloudinary credentials not configured — using local /uploads disk fallback for file uploads');
    return;
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });

  log.info('Cloudinary configured');
}

// ─── Upload Helpers ───────────────────────────────────────────────────────────

export type UploadFolder =
  | 'products'
  | 'categories'
  | 'stores'
  | 'banners'
  | 'avatars'
  | 'documents';

/**
 * Upload a buffer or base64 string to Cloudinary (with local disk fallback in dev).
 * Returns the secure URL and public ID.
 */
export async function uploadToCloudinary(
  source: string | Buffer,
  folder: UploadFolder,
  options: Partial<UploadApiOptions> & { originalFilename?: string; mimetype?: string } = {}
): Promise<{ url: string; publicId: string }> {
  const { originalFilename, mimetype, ...cloudinaryOpts } = options;

  if (!isCloudinaryConfigured() && Buffer.isBuffer(source)) {
    const ext =
      (originalFilename ? path.extname(originalFilename) : '') ||
      (mimetype === 'application/pdf' ? '.pdf' : mimetype === 'image/png' ? '.png' : mimetype === 'image/webp' ? '.webp' : '.jpg');
    const filename = `${uuidv4()}${ext}`;
    const dir = path.resolve(process.cwd(), 'uploads', folder);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), source);
    const baseUrl = process.env.API_PUBLIC_URL || `http://localhost:${process.env.PORT || 5000}`;
    return {
      url: `${baseUrl}/uploads/${folder}/${filename}`,
      publicId: `local/${folder}/${filename}`,
    };
  }

  const uploadOptions: UploadApiOptions = {
    folder: `aether-mart/${folder}`,
    resource_type: folder === 'documents' ? 'auto' : 'image',
    ...(folder !== 'documents' ? { quality: 'auto', fetch_format: 'auto' } : {}),
    ...cloudinaryOpts,
  };

  let result: UploadApiResponse;

  if (Buffer.isBuffer(source)) {
    result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(uploadOptions, (err, res) => {
        if (err || !res) reject(err ?? new Error('Upload failed'));
        else resolve(res);
      });
      stream.end(source);
    });
  } else {
    result = await cloudinary.uploader.upload(source, uploadOptions);
  }

  return {
    url: result.secure_url,
    publicId: result.public_id,
  };
}

/**
 * Delete an asset from Cloudinary by its public ID.
 */
export async function deleteFromCloudinary(publicId: string): Promise<void> {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    log.error('Failed to delete from Cloudinary', { publicId, error });
  }
}

/**
 * Build a Cloudinary transformation URL for resizing/optimizing images on-the-fly.
 */
export function getTransformedUrl(
  publicId: string,
  width: number,
  height?: number
): string {
  return cloudinary.url(publicId, {
    width,
    height,
    crop: 'fill',
    quality: 'auto',
    fetch_format: 'auto',
    secure: true,
  });
}

export { cloudinary };
