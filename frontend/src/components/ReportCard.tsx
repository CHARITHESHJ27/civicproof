'use client';

import React from 'react';
import Link from 'next/link';
import { Report } from '@/lib/types';
import { ThumbsUp, MapPin, Sparkles, Share2, ShieldCheck, Activity } from './Icons';
import { CivicProofApi } from '@/lib/api';

interface ReportCardProps {
  report: Report;
  onConfirm: (id: number) => void;
}

export default function ReportCard({ report, onConfirm }: ReportCardProps) {
  const thumbUrl = CivicProofApi.getImageUrl(report.evidence?.thumbnail_url || report.evidence?.processed_image_url);
  const damageClass = report.prediction?.damage_class.replace('_', ' ') || 'road damage';
  const confidencePct = report.prediction ? Math.round(report.prediction.confidence * 100) : 85;

  const statusClass = 
    report.status === 'verified' ? 'status-verified' :
    report.status === 'resolved' ? 'status-resolved' :
    report.status === 'processing_failed' ? 'status-failed' : 'status-pending';

  return (
    <div className="glass-card p-5 transition-all duration-300 hover:border-cyan-500/40 hover:shadow-[0_10px_30px_-5px_rgba(6,182,212,0.25)] flex flex-col md:flex-row gap-5 items-center group">
      {/* Thumbnail with overlay gradient */}
      <div className="relative w-full md:w-44 h-32 rounded-xl overflow-hidden bg-black shrink-0 border border-white/10 shadow-inner group-hover:border-cyan-500/40 transition">
        <img
          src={thumbUrl}
          alt={report.title}
          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
        <span className="absolute bottom-2 left-2 text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-black/80 text-cyan-300 border border-cyan-500/30">
          {report.report_code}
        </span>
      </div>

      <div className="flex-1 min-w-0 w-full">
        {/* Status Header Chips */}
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <span className={`status-badge ${statusClass}`}>
            {report.status.replace('_', ' ')}
          </span>
          <span className="evidence-pill">
            <ShieldCheck className="w-3 h-3 text-cyan-400" />
            Evidence: {report.evidence_score}%
          </span>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-gray-300">
            AI: {damageClass} ({confidencePct}%)
          </span>
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${
              report.severity === 'CRITICAL'
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                : report.severity === 'HIGH'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
            }`}
          >
            {report.severity || 'MEDIUM'}
          </span>
        </div>

        <h3 className="font-outfit font-bold text-lg text-gray-100 truncate mb-1 group-hover:text-cyan-300 transition">
          {report.title}
        </h3>

        <div className="flex items-center gap-3.5 text-xs text-gray-400 mb-3 flex-wrap">
          <span className="flex items-center gap-1 text-gray-300">
            <MapPin className="w-3.5 h-3.5 text-cyan-400" />
            {[report.location?.road_name, report.location?.area_name, report.location?.city].filter(Boolean).join(', ') || 'Location recorded'}
          </span>
          <span className="flex items-center gap-1">
            👥 <strong>{report.confirmation_count}</strong> confirmations
          </span>
          <span className="font-mono text-cyan-400">
            ⚡ Rank: #{report.priority_score}
          </span>
        </div>

        {report.ai_recommendation && (
          <div className="ai-box flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block text-indigo-200 text-xs">
                AI Recommendation: {report.ai_recommendation}
              </span>
              <span className="text-[10px] text-gray-400 block mt-0.5">
                Human municipal review in progress — evidence sanitized for community inspection.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Action Controls */}
      <div className="shrink-0 w-full md:w-44 flex flex-col gap-2.5">
        <button
          onClick={() => onConfirm(report.id)}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-bold text-gray-200 hover:bg-white/[0.08] hover:border-cyan-500/40 hover:text-white transition cursor-pointer shadow-sm"
        >
          <ThumbsUp className="w-3.5 h-3.5 text-cyan-400" />
          Confirm ({report.confirmation_count})
        </button>

        <Link
          href={`/public/${report.report_code}`}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs font-bold text-cyan-300 hover:bg-cyan-500/20 hover:border-cyan-400 transition no-underline text-center shadow-[0_0_15px_rgba(6,182,212,0.15)]"
        >
          <Share2 className="w-3.5 h-3.5" />
          Public Share Card
        </Link>
      </div>
    </div>
  );
}
