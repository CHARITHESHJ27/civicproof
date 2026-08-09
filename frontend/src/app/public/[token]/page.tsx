'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { CivicProofApi } from '@/lib/api';
import { Share2, MapPin, ShieldCheck, CheckCircle2 } from '@/components/Icons';

export default function PublicReportPage() {
  const params = useParams();
  const token = params?.token as string;
  const [report, setReport] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (token) {
      CivicProofApi.getPublicReport(token)
        .then(setReport)
        .catch((err) => setError(err.message));
    }
  }, [token]);

  if (error) {
    return (
      <div className="max-w-md mx-auto my-12 text-center text-gray-400">
        <h3 className="text-lg font-bold text-gray-200 mb-1">Public Report Unavailable</h3>
        <p className="text-xs">{error}</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-md mx-auto my-12 text-center text-gray-400">
        <p className="text-sm">Loading sanitized public report...</p>
      </div>
    );
  }

  const shareText = encodeURIComponent(`🚨 CivicProof Verified Road Issue ${report.report_code}: ${report.title} (${report.area_name}, ${report.city}). Evidence strength: ${report.evidence_score}%. Fix requested!`);
  const currentUrl = typeof window !== 'undefined' ? encodeURIComponent(window.location.href) : '';
  const rawUrl = typeof window !== 'undefined' ? window.location.href : '';
  const sanitizedImg = CivicProofApi.getImageUrl(report.sanitized_image_url);

  const copyToClipboard = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(rawUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    }
  };

  return (
    <div className="max-w-xl mx-auto my-8 animate-in fade-in zoom-in-95 duration-200">
      <div className="glass-card p-6 flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <span className="font-outfit font-bold text-sm text-cyan-400">CivicProof Public Record</span>
          </div>
          <span className="status-badge status-verified">{report.status}</span>
        </div>

        <img
          src={sanitizedImg}
          alt={report.title}
          className="w-full h-72 object-cover rounded-xl border border-white/10 bg-black"
        />

        <div>
          <div className="flex justify-between items-start mb-1">
            <h2 className="font-outfit font-bold text-2xl text-gray-100">
              {report.report_code}: {report.title}
            </h2>
            <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
              Severity: {report.severity || 'MEDIUM'}
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-gray-400 mb-3 flex-wrap">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-cyan-400" />
              {report.road_name}, {report.area_name}, {report.city}
            </span>
            <span className="evidence-pill">Evidence: {report.evidence_strength} ({report.evidence_score}%)</span>
            <span>👥 {report.confirmation_count} Citizen Confirmations</span>
          </div>

          {report.ai_recommendation && (
            <div className="ai-box">
              <strong>AI Recommendation:</strong> {report.ai_recommendation}
              <span className="text-[10px] text-gray-400 block mt-0.5">
                AI-assisted recommendation — human municipal authority verification completed.
              </span>
            </div>
          )}
        </div>

        {/* Social Media Sharing Actions */}
        <div className="border-t border-white/10 pt-4 flex flex-col gap-2.5">
          <span className="text-xs font-semibold text-gray-400 block">
            📢 Share Verified Public Report on Social Media:
          </span>

          <div className="grid grid-cols-3 gap-2">
            <a
              href={`https://api.whatsapp.com/send?text=${shareText}%20${currentUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition no-underline text-center"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${shareText}&url=${currentUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs transition no-underline text-center"
            >
              <Share2 className="w-3.5 h-3.5" />
              X (Twitter)
            </a>
            <a
              href={`https://www.facebook.com/sharer/sharer.php?u=${currentUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-blue-700 hover:bg-blue-600 text-white font-semibold text-xs transition no-underline text-center"
            >
              <Share2 className="w-3.5 h-3.5" />
              Facebook
            </a>
          </div>

          <button
            onClick={copyToClipboard}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-gray-200 transition cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
            {copied ? 'Link Copied to Clipboard!' : 'Copy Sanitized Public Link'}
          </button>
        </div>
      </div>
    </div>
  );
}
