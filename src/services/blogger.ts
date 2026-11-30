import { BloggerBlog, Product } from '../types';

const BLOGGER_API_BASE = 'https://www.googleapis.com/blogger/v3';

export async function getUserBlogs(accessToken: string): Promise<BloggerBlog[]> {
  try {
    const res = await fetch(`${BLOGGER_API_BASE}/users/self/blogs`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to fetch Blogger blogs (${res.status}): ${errText}`);
    }
    const data = await res.json();
    return data.items || [];
  } catch (err: any) {
    console.error('Error fetching blogs:', err);
    throw err;
  }
}

export async function getBlogIdByUrl(accessToken: string, url: string): Promise<string> {
  const res = await fetch(`${BLOGGER_API_BASE}/blogs/byurl?url=${encodeURIComponent(url)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to resolve blog ID by URL (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.id;
}

export async function publishProductToBlogger(
  accessToken: string,
  blogId: string,
  product: Product
): Promise<{ postId: string; postUrl: string }> {
  try {
    let targetBlogId = blogId;
    if (blogId === 'imagedeproduit_blog') {
      try {
        targetBlogId = await getBlogIdByUrl(accessToken, 'https://imagedeproduit.blogspot.com/');
      } catch (resolveErr) {
        // If resolution fails, try fetching user blogs and picking the first one
        const blogs = await getUserBlogs(accessToken);
        if (blogs.length > 0) {
          targetBlogId = blogs[0].id;
        } else {
          throw resolveErr;
        }
      }
    }

    // Build rich HTML containing validated Google Drive image URLs
    const imagesHtml = product.images
      .filter((img) => img.uploadStatus === 'success' && img.urlValidationStatus === 'valid')
      .map(
        (img) => `
        <div class="product-image-container" style="margin: 16px 0; text-align: center;">
          <img
            src="${img.validatedDisplayUrl}"
            alt="${escapeHtml(product.title)}"
            loading="lazy"
            style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);"
          />
          <p style="font-size: 12px; color: #666; margin-top: 4px;">Google Drive ID: ${img.driveFileId}</p>
        </div>
      `
      )
      .join('');

    const contentHtml = `
      <div class="product-post" style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <h2 style="color: #1a73e8; margin-bottom: 8px;">${escapeHtml(product.title)}</h2>
        <div style="font-size: 20px; font-weight: bold; color: #0f9d58; margin-bottom: 16px;">
          $${product.price.toFixed(2)}
        </div>
        <div class="product-description" style="margin-bottom: 24px;">
          ${escapeHtml(product.description).replace(/\n/g, '<br/>')}
        </div>
        ${imagesHtml}
        <div class="product-meta" style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #eee; font-size: 14px; color: #555;">
          <p><b>Category:</b> ${escapeHtml(product.category)}</p>
          <p><b>Tags:</b> ${product.tags.join(', ')}</p>
          <p style="font-style: italic; color: #888;">Published via Google Drive & Blogger Product Studio</p>
        </div>
      </div>
    `;

    const postBody = {
      title: product.title,
      content: contentHtml,
      labels: [product.category, ...product.tags, 'Product Studio'],
    };

    const res = await fetch(`${BLOGGER_API_BASE}/blogs/${targetBlogId}/posts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(postBody),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to publish Blogger article (${res.status}): ${errText}`);
    }

    const postData = await res.json();
    return {
      postId: postData.id,
      postUrl: postData.url || postData.selfLink,
    };
  } catch (err: any) {
    console.error('Error publishing to Blogger:', err);
    throw err;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
