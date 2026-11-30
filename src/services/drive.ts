import { ProductImage } from '../types';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const UPLOAD_API_BASE = 'https://www.googleapis.com/upload/drive/v3';

/**
 * Find or create a dedicated folder in Google Drive for product assets
 */
export async function getOrCreateProductFolder(accessToken: string, folderName = 'Product Studio Assets'): Promise<string> {
  try {
    // Search for existing folder
    const query = encodeURIComponent(`name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
    const searchRes = await fetch(`${DRIVE_API_BASE}/files?q=${query}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!searchRes.ok) {
      throw new Error(`Failed to search Drive folders: ${searchRes.statusText}`);
    }
    const data = await searchRes.json();
    if (data.files && data.files.length > 0) {
      return data.files[0].id;
    }

    // Create folder if not found
    const createRes = await fetch(`${DRIVE_API_BASE}/files`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
      }),
    });
    if (!createRes.ok) {
      throw new Error(`Failed to create Drive folder: ${createRes.statusText}`);
    }
    const folderData = await createRes.json();
    return folderData.id;
  } catch (err: any) {
    console.error('Error getting/creating product folder:', err);
    throw err;
  }
}

/**
 * Validate image file type and size
 */
export function validateImageFile(file: File): { valid: boolean; error?: string } {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: `Invalid file type (${file.type || 'unknown'}). Only JPEG, PNG, and WebP images are supported.`,
    };
  }
  const maxSize = 15 * 1024 * 1024; // 15MB
  if (file.size > maxSize) {
    return {
      valid: false,
      error: `File size (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds maximum limit of 15MB.`,
    };
  }
  return { valid: true };
}

/**
 * Test if an image URL is publicly accessible and decodable
 */
export async function validateImageUrl(url: string): Promise<{ valid: boolean; status?: number; contentType?: string; error?: string }> {
  try {
    // Test URL with image load check
    return await new Promise((resolve) => {
      const img = new Image();
      const timeout = setTimeout(() => {
        resolve({ valid: false, error: 'Image load timeout (public permission or URL issue)' });
      }, 8000);

      img.onload = () => {
        clearTimeout(timeout);
        resolve({ valid: true, status: 200, contentType: 'image/*' });
      };

      img.onerror = () => {
        clearTimeout(timeout);
        resolve({ valid: false, error: 'Failed to decode image from candidate URL. Check public permissions.' });
      };

      img.src = url;
    });
  } catch (err: any) {
    return { valid: false, error: err.message || 'URL validation failed' };
  }
}

/**
 * Upload an image file to Google Drive using multipart upload, set public permissions, and validate URL
 */
export async function uploadImageToDrive(
  accessToken: string,
  file: File,
  productId: string,
  onProgress?: (progress: number) => void
): Promise<ProductImage> {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  // 1. Get or create product folder
  if (onProgress) onProgress(10);
  const folderId = await getOrCreateProductFolder(accessToken);

  // 2. Generate unique filename
  const timestamp = Date.now();
  const cleanName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
  const uniqueFilename = `product_${productId}_${timestamp}_${cleanName}`;

  if (onProgress) onProgress(30);

  // 3. Prepare multipart upload payload
  const metadata = {
    name: uniqueFilename,
    mimeType: file.type,
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  if (onProgress) onProgress(50);

  // 4. Execute upload POST request
  const uploadRes = await fetch(`${UPLOAD_API_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,webContentLink,thumbnailLink`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: form,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Google Drive upload failed (${uploadRes.status}): ${errText}`);
  }

  const fileData = await uploadRes.json();
  const fileId = fileData.id;

  if (onProgress) onProgress(70);

  // 5. Create public reader permission ("anyone", "role": "reader")
  let publicPermissionStatus: 'granted' | 'failed' = 'failed';
  const permRes = await fetch(`${DRIVE_API_BASE}/files/${fileId}/permissions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: 'anyone',
      role: 'reader',
    }),
  });

  if (permRes.ok) {
    publicPermissionStatus = 'granted';
  } else {
    console.error('Failed to set public permission:', await permRes.text());
  }

  if (onProgress) onProgress(85);

  // 6. Construct candidate direct image URLs and validate
  // Primary direct URL format for Google Drive files:
  const directCandidateUrl = `https://lh3.googleusercontent.com/d/${fileId}`;
  const ucFallbackUrl = `https://drive.google.com/uc?export=view&id=${fileId}`;

  // Test primary candidate URL
  let validatedDisplayUrl = directCandidateUrl;
  let urlValidation = await validateImageUrl(directCandidateUrl);

  if (!urlValidation.valid) {
    // Try fallback URL
    const fallbackValidation = await validateImageUrl(ucFallbackUrl);
    if (fallbackValidation.valid) {
      validatedDisplayUrl = ucFallbackUrl;
      urlValidation = fallbackValidation;
    } else if (fileData.webContentLink) {
      validatedDisplayUrl = fileData.webContentLink;
    }
  }

  if (onProgress) onProgress(100);

  const urlValidationStatus = urlValidation.valid ? 'valid' : 'invalid';
  const uploadStatus = 'success';

  return {
    imageId: `img_${Math.random().toString(36).substring(2, 9)}`,
    productId,
    driveFileId: fileId,
    filename: fileData.name || uniqueFilename,
    mimeType: fileData.mimeType || file.type,
    size: Number(fileData.size || file.size),
    driveViewUrl: fileData.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
    webContentLink: fileData.webContentLink,
    thumbnailLink: fileData.thumbnailLink,
    validatedDisplayUrl,
    uploadStatus,
    publicPermissionStatus,
    urlValidationStatus,
    errorMessage: urlValidation.valid ? undefined : urlValidation.error,
    createdAt: new Date().toISOString(),
  };
}
