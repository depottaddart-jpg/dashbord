export interface ProductImage {
  imageId: string;
  productId: string;
  driveFileId: string;
  filename: string;
  mimeType: string;
  size: number;
  driveViewUrl: string;
  webContentLink?: string;
  thumbnailLink?: string;
  validatedDisplayUrl: string;
  uploadStatus: 'uploading' | 'success' | 'failed';
  publicPermissionStatus: 'pending' | 'granted' | 'failed';
  urlValidationStatus: 'pending' | 'valid' | 'invalid';
  errorMessage?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  title: string;
  description: string;
  price: number;
  category: string;
  tags: string[];
  status: 'draft' | 'published';
  images: ProductImage[];
  bloggerPostId?: string;
  bloggerPostUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BloggerBlog {
  id: string;
  name: string;
  description?: string;
  url: string;
  posts?: {
    totalItems: number;
  };
}

export interface VerificationTestResult {
  fileType: 'JPEG' | 'PNG' | 'WebP';
  fileName: string;
  uploadStatus: 'success' | 'failed';
  driveFileId?: string;
  permissionStatus: 'granted' | 'failed';
  urlTested?: string;
  urlAccessible: boolean;
  httpStatus?: number;
  contentType?: string;
  imageDecodable: boolean;
  bloggerRenderStatus: 'success' | 'failed';
  errorDetails?: string;
}
