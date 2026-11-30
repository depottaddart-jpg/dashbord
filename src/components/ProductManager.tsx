import React, { useState } from 'react';
import { Product, ProductImage } from '../types';
import { uploadImageToDrive } from '../services/drive';
import { Plus, Upload, Trash2, CheckCircle2, AlertTriangle, ExternalLink, Image as ImageIcon, RefreshCw, Eye, Tag, DollarSign } from 'lucide-react';

interface ProductManagerProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  accessToken: string | null;
  onRequestAuth: () => void;
}

export const ProductManager: React.FC<ProductManagerProps> = ({
  products,
  setProducts,
  accessToken,
  onRequestAuth,
}) => {
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCategory, setNewCategory] = useState('Electronics');
  const [newTags, setNewTags] = useState('gadget, wireless');
  const [uploadingProductId, setUploadingProductId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedImageModal, setSelectedImageModal] = useState<ProductImage | null>(null);

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const newProd: Product = {
      id: `prod_${Math.random().toString(36).substring(2, 9)}`,
      title: newTitle.trim(),
      description: newDescription.trim(),
      price: parseFloat(newPrice) || 0.0,
      category: newCategory.trim(),
      tags: newTags.split(',').map((t) => t.trim()).filter(Boolean),
      status: 'draft',
      images: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setProducts([newProd, ...products]);
    setNewTitle('');
    setNewDescription('');
    setNewPrice('');
    setIsCreating(false);
  };

  const handleDeleteProduct = (productId: string) => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      setProducts(products.filter((p) => p.id !== productId));
    }
  };

  const handleFileChange = async (productId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    if (!accessToken) {
      onRequestAuth();
      return;
    }

    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingProductId(productId);
    setUploadProgress(10);

    try {
      const file = files[0];
      const uploadedImage = await uploadImageToDrive(accessToken, file, productId, (prog) => {
        setUploadProgress(prog);
      });

      setProducts(
        products.map((p) => {
          if (p.id === productId) {
            return {
              ...p,
              images: [...p.images, uploadedImage],
              updatedAt: new Date().toISOString(),
            };
          }
          return p;
        })
      );
    } catch (err: any) {
      console.error('Upload error:', err);
      alert(`Upload failed: ${err.message || err}`);
    } finally {
      setUploadingProductId(null);
      setUploadProgress(0);
      e.target.value = '';
    }
  };

  const handleDeleteImage = (productId: string, imageId: string) => {
    if (window.confirm('Remove this image reference from the product?')) {
      setProducts(
        products.map((p) => {
          if (p.id === productId) {
            return {
              ...p,
              images: p.images.filter((img) => img.imageId !== imageId),
              updatedAt: new Date().toISOString(),
            };
          }
          return p;
        })
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-xs border border-gray-100">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Product Image & Asset Manager</h2>
          <p className="text-sm text-gray-500 mt-1">
            Upload JPEG, PNG, and WebP images to Google Drive, configure public sharing permissions, and validate direct image URLs.
          </p>
        </div>
        <button
          onClick={() => setIsCreating(true)}
          className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-all shadow-md shadow-blue-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Product</span>
        </button>
      </div>

      {isCreating && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-gray-900">Create New Product</h3>
            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">Product Title</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Ultra Wireless Headphones"
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="99.99"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">Category</label>
                  <input
                    type="text"
                    required
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Describe features and specifications..."
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm"
                />
              </div>
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreating(false)}
                  className="px-4 py-2 border border-gray-300 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 cursor-pointer shadow-md shadow-blue-500/20"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300">
          <ImageIcon className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-800">No products yet</h3>
          <p className="text-sm text-gray-500 mt-1 mb-4">Create your first product to start uploading images to Google Drive.</p>
          <button
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center space-x-2 bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-medium shadow-md shadow-blue-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Product</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          {products.map((product) => (
            <div key={product.id} className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <div className="flex items-center space-x-3">
                    <h3 className="text-lg font-bold text-gray-900">{product.title}</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      ${product.price.toFixed(2)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                      {product.category}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">{product.description || 'No description provided.'}</p>
                  <div className="flex items-center gap-2 mt-2">
                    {product.tags.map((tag, idx) => (
                      <span key={idx} className="text-xs text-gray-500 bg-gray-50 px-2 py-0.5 rounded-md border border-gray-200">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center space-x-3 self-end sm:self-center">
                  <label className="inline-flex items-center space-x-2 bg-blue-50 hover:bg-blue-100 text-blue-700 px-3.5 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer border border-blue-200">
                    <Upload className="w-4 h-4" />
                    <span>Upload Image</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleFileChange(product.id, e)}
                    />
                  </label>
                  <button
                    onClick={() => handleDeleteProduct(product.id)}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                    title="Delete Product"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {uploadingProductId === product.id && (
                <div className="px-6 py-3 bg-blue-50/50 border-b border-blue-100 flex items-center space-x-4">
                  <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                  <div className="flex-1">
                    <div className="flex justify-between text-xs font-medium text-blue-700 mb-1">
                      <span>Uploading to Google Drive & validating permissions...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-blue-200 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-blue-600 h-full transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-6 bg-gray-50/50">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-4">
                  Google Drive Hosted Images ({product.images.length})
                </h4>
                {product.images.length === 0 ? (
                  <p className="text-sm text-gray-400 italic">No images uploaded yet. Click Upload Image to add JPEG, PNG, or WebP assets.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {product.images.map((img) => (
                      <div key={img.imageId} className="bg-white rounded-xl border border-gray-200 p-4 shadow-xs space-y-3">
                        <div className="relative aspect-video bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center border border-gray-200">
                          {img.urlValidationStatus === 'valid' ? (
                            <img src={img.validatedDisplayUrl} alt={img.filename} className="w-full h-full object-cover" />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-red-500 p-2 text-center">
                              <AlertTriangle className="w-6 h-6 mb-1" />
                              <span className="text-xs font-medium">URL Validation Failed</span>
                            </div>
                          )}
                          <div className="absolute top-2 right-2 flex space-x-1">
                            <button
                              onClick={() => setSelectedImageModal(img)}
                              className="p-1.5 bg-black/60 hover:bg-black/80 text-white rounded-lg transition-colors"
                              title="Inspect Storage Model"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteImage(product.id, img.imageId)}
                              className="p-1.5 bg-red-600/80 hover:bg-red-600 text-white rounded-lg transition-colors"
                              title="Delete Image Reference"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1 text-xs">
                          <p className="font-semibold text-gray-800 truncate" title={img.filename}>
                            {img.filename}
                          </p>
                          <div className="flex justify-between text-gray-500">
                            <span>{(img.size / 1024).toFixed(1)} KB</span>
                            <span className="uppercase">{img.mimeType.replace('image/', '')}</span>
                          </div>
                          <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                            <span className="flex items-center gap-1 text-emerald-600 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Public Reader (Anyone)
                            </span>
                            <a
                              href={img.driveViewUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:underline flex items-center gap-0.5"
                            >
                              Drive <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedImageModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-lg font-bold text-gray-900">Image Storage Model Inspection</h3>
              <button
                onClick={() => setSelectedImageModal(null)}
                className="text-gray-400 hover:text-gray-600 font-bold text-lg"
              >
                &times;
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gray-100 rounded-xl overflow-hidden aspect-video flex items-center justify-center">
                <img src={selectedImageModal.validatedDisplayUrl} alt="" className="w-full h-full object-contain" />
              </div>
              <div className="space-y-2 text-xs font-mono bg-gray-50 p-4 rounded-xl border border-gray-200 overflow-x-auto">
                <p><b>imageId:</b> {selectedImageModal.imageId}</p>
                <p><b>productId:</b> {selectedImageModal.productId}</p>
                <p><b>driveFileId:</b> {selectedImageModal.driveFileId}</p>
                <p><b>filename:</b> {selectedImageModal.filename}</p>
                <p><b>mimeType:</b> {selectedImageModal.mimeType}</p>
                <p><b>size:</b> {selectedImageModal.size} bytes</p>
                <p><b>uploadStatus:</b> {selectedImageModal.uploadStatus}</p>
                <p><b>publicPermissionStatus:</b> {selectedImageModal.publicPermissionStatus}</p>
                <p><b>urlValidationStatus:</b> {selectedImageModal.urlValidationStatus}</p>
                <p><b>createdAt:</b> {selectedImageModal.createdAt}</p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600">Validated Display URL</label>
              <input
                type="text"
                readOnly
                value={selectedImageModal.validatedDisplayUrl}
                className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs font-mono text-gray-700 select-all"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedImageModal(null)}
                className="px-4 py-2 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
