'use client';

import React, { useState, useEffect } from 'react';
import SplitSlider from '@/components/SplitSlider';
import { CivicProofApi } from '@/lib/api';
import { Report, ResolutionMetrics } from '@/lib/types';
import { CheckCircle2, Upload, Sparkles } from '@/components/Icons';

export default function ResolutionPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string>('');
  const [afterFile, setAfterFile] = useState<File | null>(null);
  const [afterPreview, setAfterPreview] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [resolutionResult, setResolutionResult] = useState<ResolutionMetrics | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const selectedReport = reports.find((r) => r.id === parseInt(selectedReportId));
  const beforeImageUrl = selectedReport?.evidence?.processed_image_url
    ? CivicProofApi.getImageUrl(selectedReport.evidence.processed_image_url)
    : 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="480" height="360" fill="%23111827"%3E%3Crect width="480" height="360"/%3E%3Ctext x="50%" y="50%" text-anchor="middle" fill="%239ca3af" font-size="14"%3ESelect a report to preview original damage%3C/text%3E%3C/svg%3E';

  useEffect(() => {
    CivicProofApi.getReports().then(setReports).catch(console.error);
  }, []);

  const handleAfterFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAfterFile(file);
      setAfterPreview(URL.createObjectURL(file));
    }
  };

  const runResolutionVerification = async () => {
    if (!selectedReportId || !afterFile) {
      setToast('Please select a reported issue and post-repair proof image.');
      setTimeout(() => setToast(null), 3000);
      return;
    }

    setIsVerifying(true);
    const formData = new FormData();
    formData.append('image', afterFile);
    formData.append('notes', 'Repaired road surface verified by citizen evidence in Next.js portal');

    try {
      const res = await CivicProofApi.submitResolutionEvidence(parseInt(selectedReportId), formData);
      setResolutionResult(res);
      setToast(`Resolution verified! Strength: ${res.resolution_evidence_score}%`);
      setTimeout(() => setToast(null), 4000);
    } catch (err: any) {
      setToast(err.message || 'Verification failed');
      setTimeout(() => setToast(null), 4000);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      <div className="glass-card p-6">
        <div className="flex justify-between items-center mb-1">
          <h2 className="font-outfit font-bold text-2xl text-gray-100">
            Resolution Verification Engine
          </h2>
          <span className="text-xs font-semibold bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-3 py-1 rounded-full">
            Before / After Computer Vision
          </span>
        </div>
        <p className="text-xs text-gray-400 mb-6">
          Upload post-repair proof to verify road restorations using Structural Similarity (SSIM), ORB feature alignment, and damage cavity reduction analysis.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                1. Select Reported Road Damage
              </label>
              <select
                value={selectedReportId}
                onChange={(e) => setSelectedReportId(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
              >
                <option value="">-- Choose a reported issue --</option>
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.report_code}: {r.title} ({r.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                2. Upload Post-Repair Photo
              </label>
              <div className="aspect-16/9 w-full bg-black/30 rounded-xl overflow-hidden border border-white/10 flex items-center justify-center mb-3">
                {afterPreview ? (
                  <img src={afterPreview} alt="After repair" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center text-gray-500 text-xs">
                    <Upload className="w-8 h-8 mx-auto mb-1 opacity-40 text-emerald-400" />
                    <span>Upload repair proof photo</span>
                  </div>
                )}
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleAfterFileChange}
                className="block w-full text-xs text-gray-400 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-white/5 file:text-gray-200 hover:file:bg-white/10 file:cursor-pointer"
              />
            </div>

            <button
              onClick={runResolutionVerification}
              disabled={isVerifying || !selectedReportId || !afterFile}
              className="glow-btn flex items-center justify-center gap-2 py-3 rounded-lg font-semibold text-sm cursor-pointer disabled:opacity-50 mt-2"
            >
              <Sparkles className="w-4 h-4" />
              {isVerifying ? 'Analyzing with OpenCV & SSIM...' : 'Run Computer Vision Comparison'}
            </button>
          </div>

          {/* Right: Split Slider and Resolution Heatmap */}
          <div>
            <label className="block text-xs font-semibold text-gray-300 mb-1.5">
              Interactive Split Comparison Slider
            </label>

            <SplitSlider
              beforeUrl={beforeImageUrl}
              afterUrl={
                resolutionResult?.comparison_heatmap_url
                  ? CivicProofApi.getImageUrl(resolutionResult.comparison_heatmap_url)
                  : afterPreview || beforeImageUrl
              }
            />

            {resolutionResult && (
              <div className="mt-4 bg-black/40 border border-white/10 rounded-xl p-4 animate-in fade-in">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-outfit font-bold text-sm text-gray-100">
                    {resolutionResult.resolution_status.replace('_', ' ').toUpperCase()}
                  </span>
                  <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                    {Math.round(resolutionResult.resolution_evidence_score)}% Evidence Strength
                  </span>
                </div>
                <p className="text-xs text-gray-400 mb-3">{resolutionResult.guidance_message}</p>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-white/5 p-2 rounded-md">
                    <span className="text-gray-500 block">Cavity Delta</span>
                    <span className="font-semibold text-emerald-300">
                      {resolutionResult.damage_region_reduction_pct}%
                    </span>
                  </div>
                  <div className="bg-white/5 p-2 rounded-md">
                    <span className="text-gray-500 block">SSIM Score</span>
                    <span className="font-semibold text-gray-200">
                      {resolutionResult.structural_similarity_index}
                    </span>
                  </div>
                  <div className="bg-white/5 p-2 rounded-md">
                    <span className="text-gray-500 block">ORB Features</span>
                    <span className="font-semibold text-gray-200">
                      {resolutionResult.orb_feature_matches}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 border border-white/10 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
