import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { initAuth, googleSignIn, logout, getAccessToken } from './services/auth';
import { Product } from './types';
import { Header } from './components/Header';
import { ProductManager } from './components/ProductManager';
import { BloggerPublisher } from './components/BloggerPublisher';
import { VerificationPanel } from './components/VerificationPanel';
import { Cloud, Lock, Sparkles, ArrowRight } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'products' | 'blogger' | 'verification'>('products');
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [products, setProducts] = useState<Product[]>([
    {
      id: 'prod_sample_1',
      title: 'Google Pixel 9 Pro (Sample)',
      description: 'Experience cutting-edge AI photography and lightning-fast performance with Google Tensor.',
      price: 999.0,
      category: 'Smartphones',
      tags: ['pixel', 'google', 'flagship'],
      status: 'draft',
      images: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setAccessToken(token);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setAccessToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      console.error('Sign-in failed:', err);
      alert(`Sign-in failed: ${err.message || err}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-gray-900">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
        isLoggingIn={isLoggingIn}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {needsAuth && !user ? (
          <div className="max-w-md mx-auto mt-16 bg-white rounded-3xl p-8 shadow-xl border border-gray-100 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto shadow-inner">
              <Cloud className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-gray-900">Google Workspace Sign-In Required</h2>
              <p className="text-sm text-gray-500">
                Sign in with Google to connect Google Drive (image storage & public sharing) and Blogger API v3 (product article publishing).
              </p>
            </div>
            <button
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="w-full gsi-material-button flex items-center justify-center space-x-3 py-3.5 px-6 border border-gray-300 rounded-2xl shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-all cursor-pointer disabled:opacity-50"
            >
              <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
              </svg>
              <span>{isLoggingIn ? 'Connecting to Google...' : 'Sign in with Google'}</span>
            </button>
            <p className="text-xs text-gray-400">Least-privilege scopes: drive.file & blogger</p>
          </div>
        ) : (
          <div className="space-y-6">
            {activeTab === 'products' && (
              <ProductManager
                products={products}
                setProducts={setProducts}
                accessToken={accessToken}
                onRequestAuth={handleLogin}
              />
            )}
            {activeTab === 'blogger' && (
              <BloggerPublisher
                products={products}
                setProducts={setProducts}
                accessToken={accessToken}
                onRequestAuth={handleLogin}
              />
            )}
            {activeTab === 'verification' && (
              <VerificationPanel accessToken={accessToken} onRequestAuth={handleLogin} />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
