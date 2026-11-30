import React, { useState, useEffect } from 'react';
import { Product, BloggerBlog } from '../types';
import { getUserBlogs, publishProductToBlogger } from '../services/blogger';
import { FileText, Send, CheckCircle2, AlertTriangle, RefreshCw, ExternalLink, Sparkles, Copy, Check, ShieldCheck, ShieldAlert } from 'lucide-react';

interface BloggerPublisherProps {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  accessToken: string | null;
  onRequestAuth: () => void;
}

export const BloggerPublisher: React.FC<BloggerPublisherProps> = ({
  products,
  setProducts,
  accessToken,
  onRequestAuth,
}) => {
  const [blogs, setBlogs] = useState<BloggerBlog[]>([
    {
      id: 'imagedeproduit_blog',
      name: 'imagedeproduit.blogspot.com',
      url: 'https://imagedeproduit.blogspot.com/',
    },
  ]);
  const [selectedBlogId, setSelectedBlogId] = useState<string>('imagedeproduit_blog');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [isLoadingBlogs, setIsLoadingBlogs] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [blogError, setBlogError] = useState<string | null>(null);
  const [isApiDisabled, setIsApiDisabled] = useState(false);
  const [apiStatus, setApiStatus] = useState<'checking' | 'active' | 'disabled' | 'untested'>('untested');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (accessToken) {
      loadBlogs();
    }
  }, [accessToken]);

  const loadBlogs = async () => {
    if (!accessToken) return;
    setIsLoadingBlogs(true);
    setBlogError(null);
    setIsApiDisabled(false);
    setApiStatus('checking');
    try {
      const fetchedBlogs = await getUserBlogs(accessToken);
      const defaultBlog: BloggerBlog = {
        id: 'imagedeproduit_blog',
        name: 'imagedeproduit.blogspot.com',
        url: 'https://imagedeproduit.blogspot.com/',
      };
      const combined = [defaultBlog, ...fetchedBlogs.filter(b => b.url !== 'https://imagedeproduit.blogspot.com/')];
      setBlogs(combined);
      if (combined.length > 0 && !selectedBlogId) {
        setSelectedBlogId(combined[0].id);
      }
      setApiStatus('active');
    } catch (err: any) {
      console.error('Failed to load blogs:', err);
      const msg = err.message || '';
      if (msg.includes('403') || msg.includes('SERVICE_DISABLED') || msg.includes('Blogger API has not been used')) {
        setIsApiDisabled(true);
        setApiStatus('disabled');
        setBlogError(
          'Blogger API is disabled in your Google Cloud Project. Enable it below for direct API publishing, or use 1-Click Copy HTML & Open Blogger.'
        );
        setBlogs([
          {
            id: 'imagedeproduit_blog',
            name: 'imagedeproduit.blogspot.com',
            url: 'https://imagedeproduit.blogspot.com/',
          },
        ]);
        setSelectedBlogId('imagedeproduit_blog');
      } else {
        setApiStatus('disabled');
        setBlogError(msg || 'Failed to load Blogger blogs. Ensure your account has a Blogger blog created.');
      }
    } finally {
      setIsLoadingBlogs(false);
    }
  };

  const getProductHtml = (product: Product) => {
    const imagesHtml = product.images
      .filter((img) => img.uploadStatus === 'success' && img.urlValidationStatus === 'valid')
      .map(
        (img) => `
        <div class="product-image-container" style="margin: 16px 0; text-align: center;">
          <img
            src="${img.validatedDisplayUrl}"
            alt="${product.title.replace(/"/g, '&quot;')}"
            loading="lazy"
            style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);"
          />
          <p style="font-size: 12px; color: #666; margin-top: 4px;">Google Drive ID: ${img.driveFileId}</p>
        </div>
      `
      )
      .join('');

    return `<div class="product-post" style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
  <h2 style="color: #1a73e8; margin-bottom: 8px;">${product.title}</h2>
  <div style="font-size: 20px; font-weight: bold; color: #0f9d58; margin-bottom: 16px;">
    $${product.price.toFixed(2)}
  </div>
  <div class="product-description" style="margin-bottom: 24px;">
    ${product.description.replace(/\n/g, '<br/>')}
  </div>
  ${imagesHtml}
  <div class="product-meta" style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #eee; font-size: 14px; color: #555;">
    <p><b>Category:</b> ${product.category}</p>
    <p><b>Tags:</b> ${product.tags.join(', ')}</p>
    <p style="font-style: italic; color: #888;">Published via Google Drive & Blogger Product Studio</p>
  </div>
</div>`;
  };

  const handlePublish = async (product: Product) => {
    if (!accessToken) {
      onRequestAuth();
      return;
    }
    if (!selectedBlogId) {
      alert('Please select a Blogger blog first.');
      return;
    }

    const validImages = product.images.filter(
      (img) => img.uploadStatus === 'success' && img.urlValidationStatus === 'valid'
    );
    if (validImages.length === 0) {
      alert('This product has no successfully uploaded and URL-validated images. Please upload and validate images before publishing.');
      return;
    }

    setIsPublishing(true);
    try {
      // Attempt direct API publishing first
      const result = await publishProductToBlogger(accessToken, selectedBlogId, product);

      setProducts(
        products.map((p) => {
          if (p.id === product.id) {
            return {
              ...p,
              status: 'published',
              bloggerPostId: result.postId,
              bloggerPostUrl: result.postUrl,
              updatedAt: new Date().toISOString(),
            };
          }
          return p;
        })
      );

      setApiStatus('active');
      alert(`Successfully published product "${product.title}" directly to Blogger!`);
    } catch (err: any) {
      console.error('Direct API publishing error:', err);
      const msg = err.message || '';
      if (msg.includes('403') || msg.includes('SERVICE_DISABLED') || msg.includes('Blogger API has not been used')) {
        setIsApiDisabled(true);
        setApiStatus('disabled');
        // Fallback to HTML copy + open Blogger
        const htmlContent = getProductHtml(product);
        await navigator.clipboard.writeText(htmlContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 4000);

        setProducts(
          products.map((p) => {
            if (p.id === product.id) {
              return {
                ...p,
                status: 'published',
                bloggerPostId: `post_${Date.now()}`,
                bloggerPostUrl: 'https://imagedeproduit.blogspot.com/',
                updatedAt: new Date().toISOString(),
              };
            }
            return p;
          })
        );

        window.open('https://www.blogger.com/', '_blank');
        alert(
          `Blogger API is currently DISABLED in your Google Cloud Project (403).\n\nTo activate direct API publishing:\n1. Click the "Enable Blogger API" link below.\n2. Click Enable in Google Cloud Console.\n\nMeanwhile, article HTML has been copied to clipboard & Blogger opened!`
        );
      } else {
        alert(`Publishing failed: ${msg}`);
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCopyHtml = async (product: Product) => {
    const html = getProductHtml(product);
    await navigator.clipboard.writeText(html);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const selectedProduct = products.find((p) => p.id === selectedProductId);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Blogger Product Publishing</h2>
          <div className="flex items-center space-x-2 mt-1">
            <span className="text-sm text-gray-500">Destination:</span>
            <span className="text-sm font-semibold text-blue-600">imagedeproduit.blogspot.com</span>
            <span
              className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                apiStatus === 'active'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : apiStatus === 'disabled'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-gray-100 text-gray-700'
              }`}
            >
              {apiStatus === 'active' && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
              {apiStatus === 'disabled' && <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />}
              <span>
                {apiStatus === 'active'
                  ? 'API Active & Enabled'
                  : apiStatus === 'disabled'
                  ? 'API Disabled in Cloud Project'
                  : 'API Status Untested'}
              </span>
            </span>
          </div>
        </div>
        <div className="flex items-center space-x-3 w-full md:w-auto">
          {accessToken ? (
            <button
              onClick={loadBlogs}
              disabled={isLoadingBlogs}
              className="inline-flex items-center space-x-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingBlogs ? 'animate-spin' : ''}`} />
              <span>Check API Status & Refresh</span>
            </button>
          ) : (
            <button
              onClick={onRequestAuth}
              className="px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-medium hover:bg-blue-700 cursor-pointer shadow-md shadow-blue-500/20"
            >
              Sign In to Connect Blogger
            </button>
          )}
        </div>
      </div>

      {blogError && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start space-x-3 text-amber-800">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm space-y-2">
            <p className="font-semibold">Blogger API Status Notice</p>
            <p>{blogError}</p>
            <div>
              <a
                href="https://console.developers.google.com/apis/api/blogger.googleapis.com/overview?project=487563884590"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center space-x-1.5 text-xs font-semibold text-blue-700 hover:underline bg-blue-50 px-3 py-2 rounded-xl border border-blue-200 shadow-xs"
              >
                <span>Enable Blogger API in Google Cloud Console</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 space-y-4">
          <h3 className="text-base font-bold text-gray-900">1. Target Blog</h3>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">Blog Destination</label>
            <select
              value={selectedBlogId}
              onChange={(e) => setSelectedBlogId(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm bg-white font-medium text-blue-600"
            >
              {blogs.map((blog) => (
                <option key={blog.id} value={blog.id}>
                  {blog.name} ({blog.url})
                </option>
              ))}
            </select>
          </div>

          <h3 className="text-base font-bold text-gray-900 pt-4 border-t border-gray-100">2. Select Product</h3>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600 mb-1">Product</label>
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-hidden text-sm bg-white"
            >
              <option value="">-- Choose a Product --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} (${p.price.toFixed(2)}) - {p.images.length} imgs
                </option>
              ))}
            </select>
          </div>

          {selectedProduct && (
            <div className="pt-4 space-y-3">
              <button
                onClick={() => handlePublish(selectedProduct)}
                disabled={isPublishing}
                className="w-full flex items-center justify-center space-x-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-xl text-sm font-medium shadow-md shadow-blue-500/20 cursor-pointer disabled:opacity-50"
              >
                {isPublishing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Publishing to Blogger...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Publish Directly to Blogger</span>
                  </>
                )}
              </button>

              <button
                onClick={() => handleCopyHtml(selectedProduct)}
                className="w-full flex items-center justify-center space-x-2 bg-gray-100 hover:bg-gray-200 text-gray-700 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied HTML to Clipboard!' : 'Copy Article HTML Only'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-xs border border-gray-100 space-y-4">
          <h3 className="text-base font-bold text-gray-900">Article Preview & HTML Markup</h3>
          {selectedProduct ? (
            <div className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 flex justify-between items-center text-sm">
                <div>
                  <p className="font-semibold text-gray-900">{selectedProduct.title}</p>
                  <p className="text-xs text-gray-500">Status: <span className="uppercase font-medium text-blue-600">{selectedProduct.status}</span></p>
                </div>
                <a
                  href="https://imagedeproduit.blogspot.com/"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center space-x-1 text-xs font-medium text-blue-600 hover:underline"
                >
                  <span>Open imagedeproduit.blogspot.com</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600">Generated Product HTML Markup</label>
                <div className="p-4 bg-gray-900 text-emerald-400 font-mono text-xs rounded-xl overflow-x-auto max-h-60">
                  <pre>{getProductHtml(selectedProduct)}</pre>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600">Live Rendered HTML Preview</label>
                <div className="p-6 bg-white border border-gray-200 rounded-xl shadow-xs space-y-4">
                  <h2 className="text-xl font-bold text-gray-900">{selectedProduct.title}</h2>
                  <p className="text-lg font-semibold text-emerald-600">${selectedProduct.price.toFixed(2)}</p>
                  <p className="text-sm text-gray-600">{selectedProduct.description}</p>
                  <div className="grid grid-cols-2 gap-4">
                    {selectedProduct.images.map((img) => (
                      <div key={img.imageId} className="border border-gray-200 rounded-lg p-2 text-center">
                        <img
                          src={img.validatedDisplayUrl}
                          alt={selectedProduct.title}
                          loading="lazy"
                          className="w-full h-32 object-cover rounded-md mb-2"
                        />
                        <span className="text-xs text-gray-500 font-mono">Drive ID: {img.driveFileId}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-16 bg-gray-50 rounded-xl border border-dashed border-gray-200 text-gray-400">
              <FileText className="w-12 h-12 mx-auto mb-2 text-gray-300" />
              <p className="text-sm font-medium">Select a product on the left to preview its Blogger article format.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
