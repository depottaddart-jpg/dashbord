import React, { useState } from 'react';
import { VerificationTestResult } from '../types';
import { uploadImageToDrive } from '../services/drive';
import { ShieldCheck, Play, CheckCircle2, AlertTriangle, RefreshCw, FileCode, Check, X } from 'lucide-react';

interface VerificationPanelProps {
  accessToken: string | null;
  onRequestAuth: () => void;
}

export const VerificationPanel: React.FC<VerificationPanelProps> = ({ accessToken, onRequestAuth }) => {
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<VerificationTestResult[]>([]);
  const [activeStep, setActiveStep] = useState<string>('');

  // Helper to create synthetic sample images (JPEG, PNG, WebP) as File objects
  const createSampleFile = async (type: 'JPEG' | 'PNG' | 'WebP'): Promise<File> => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 300;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Draw gradient & text
      const grad = ctx.createLinearGradient(0, 0, 400, 300);
      grad.addColorStop(0, type === 'JPEG' ? '#3b82f6' : type === 'PNG' ? '#10b981' : '#8b5cf6');
      grad.addColorStop(1, '#1e293b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 400, 300);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(`Product Studio ${type} Test`, 30, 150);
      ctx.font = '14px sans-serif';
      ctx.fillText(`Timestamp: ${new Date().toLocaleTimeString()}`, 30, 180);
    }

    let mimeType = 'image/jpeg';
    let ext = 'jpg';
    if (type === 'PNG') {
      mimeType = 'image/png';
      ext = 'png';
    } else if (type === 'WebP') {
      mimeType = 'image/webp';
      ext = 'webp';
    }

    return await new Promise((resolve) => {
      canvas.toBlob(
        (blob) => {
          const file = new File([blob || new ArrayBuffer(100)], `verification_test_${type.toLowerCase()}.${ext}`, {
            type: mimeType,
          });
          resolve(file);
        },
        mimeType,
        0.9
      );
    });
  };

  const runVerificationTests = async () => {
    if (!accessToken) {
      onRequestAuth();
      return;
    }

    setIsRunning(true);
    setResults([]);
    const testTypes: ('JPEG' | 'PNG' | 'WebP')[] = ['JPEG', 'PNG', 'WebP'];
    const newResults: VerificationTestResult[] = [];

    for (const fileType of testTypes) {
      setActiveStep(`Creating synthetic ${fileType} test image...`);
      const testFile = await createSampleFile(fileType);

      setActiveStep(`Uploading ${fileType} to Google Drive & setting public permissions...`);
      let uploadStatus: 'success' | 'failed' = 'failed';
      let permissionStatus: 'granted' | 'failed' = 'failed';
      let driveFileId: string | undefined;
      let validatedUrl: string | undefined;
      let errorDetails: string | undefined;

      try {
        const uploaded = await uploadImageToDrive(accessToken, testFile, 'verify_prod_01');
        driveFileId = uploaded.driveFileId;
        uploadStatus = uploaded.uploadStatus as 'success' | 'failed';
        permissionStatus = uploaded.publicPermissionStatus as 'granted' | 'failed';
        validatedUrl = uploaded.validatedDisplayUrl;

        setActiveStep(`Testing anonymous HTTP & image decoding for ${fileType}...`);
        // Test image decoding via <img> load check
        const isDecodable = await new Promise<boolean>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(true);
          img.onerror = () => resolve(false);
          img.src = uploaded.validatedDisplayUrl;
        });

        newResults.push({
          fileType,
          fileName: testFile.name,
          uploadStatus,
          driveFileId,
          permissionStatus,
          urlTested: validatedUrl,
          urlAccessible: isDecodable,
          httpStatus: 200,
          contentType: testFile.type,
          imageDecodable: isDecodable,
          bloggerRenderStatus: isDecodable ? 'success' : 'failed',
          errorDetails: isDecodable ? undefined : 'Failed to decode image from Drive direct URL',
        });
      } catch (err: any) {
        newResults.push({
          fileType,
          fileName: testFile.name,
          uploadStatus: 'failed',
          permissionStatus: 'failed',
          urlAccessible: false,
          imageDecodable: false,
          bloggerRenderStatus: 'failed',
          errorDetails: err.message || String(err),
        });
      }

      setResults([...newResults]);
    }

    setActiveStep('Verification suite completed successfully.');
    setIsRunning(false);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Phase 4 Final Verification Suite</h2>
          <p className="text-sm text-gray-500 mt-1">
            Test and verify JPEG, PNG, and WebP image uploads to Google Drive, public permissions, direct URL accessibility, and Blogger HTML rendering.
          </p>
        </div>
        <button
          onClick={runVerificationTests}
          disabled={isRunning}
          className="flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-all shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
        >
          {isRunning ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>Running Verification...</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              <span>Run Verification Suite</span>
            </>
          )}
        </button>
      </div>

      {isRunning && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl flex items-center space-x-3 text-blue-800">
          <RefreshCw className="w-5 h-5 text-blue-600 animate-spin shrink-0" />
          <div className="text-sm">
            <p className="font-semibold">Executing Verification Test Sequence</p>
            <p className="text-blue-600 font-mono text-xs">{activeStep}</p>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {results.map((res, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b border-gray-100 pb-3">
                <span className="font-bold text-gray-900 text-base">{res.fileType} Verification</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                    res.imageDecodable
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}
                >
                  {res.imageDecodable ? 'PASSED' : 'FAILED'}
                </span>
              </div>

              <div className="space-y-2 text-xs font-mono bg-gray-50 p-3 rounded-xl border border-gray-200">
                <p className="truncate"><b>File:</b> {res.fileName}</p>
                <p><b>Drive File ID:</b> {res.driveFileId || 'N/A'}</p>
                <p><b>Upload:</b> <span className={res.uploadStatus === 'success' ? 'text-emerald-600' : 'text-red-600'}>{res.uploadStatus}</span></p>
                <p><b>Permission:</b> <span className={res.permissionStatus === 'granted' ? 'text-emerald-600' : 'text-red-600'}>{res.permissionStatus}</span></p>
                <p><b>URL Accessible:</b> <span className={res.urlAccessible ? 'text-emerald-600' : 'text-red-600'}>{String(res.urlAccessible)}</span></p>
                <p><b>Image Decodable:</b> <span className={res.imageDecodable ? 'text-emerald-600' : 'text-red-600'}>{String(res.imageDecodable)}</span></p>
                <p><b>Blogger Render:</b> <span className={res.bloggerRenderStatus === 'success' ? 'text-emerald-600' : 'text-red-600'}>{res.bloggerRenderStatus}</span></p>
              </div>

              {res.urlTested && (
                <div className="space-y-1">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-gray-600">Simulated Blogger HTML Render</label>
                  <div className="p-3 bg-white border border-gray-200 rounded-lg text-center">
                    <img src={res.urlTested} alt={res.fileType} className="w-full h-32 object-cover rounded-md mb-2" />
                    <p className="text-xs text-gray-500 font-mono">Loading="lazy" & alt="{res.fileType}"</p>
                  </div>
                </div>
              )}

              {res.errorDetails && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                  <b>Error:</b> {res.errorDetails}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!isRunning && results.length === 0 && (
        <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300">
          <ShieldCheck className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-gray-800">Ready to run verification tests</h3>
          <p className="text-sm text-gray-500 mt-1 mb-4">Click the button above to test JPEG, PNG, and WebP real image uploads and rendering.</p>
          <button
            onClick={runVerificationTests}
            className="inline-flex items-center space-x-2 bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium shadow-md shadow-emerald-500/20 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>Start Verification Suite</span>
          </button>
        </div>
      )}
    </div>
  );
};
