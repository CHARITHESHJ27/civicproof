'use client';

import React, { useState, useEffect } from 'react';
import { CivicProofApi } from '@/lib/api';
import { Report } from '@/lib/types';
import { Check, X, Camera, RefreshCw, Sparkles, CheckCircle2 } from '@/components/Icons';

export default function ReviewerPage() {
  const [queue, setQueue] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const loadQueue = async () => {
    setIsLoading(true);
    try {
      const data = await CivicProofApi.getModerationQueue();
      setQueue(data);
    } catch (err: any) {
      setToast(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  const handleAction = async (reportId: number, action: string) => {
    let reason: string | null = null;
    if (action === 'REQUEST_BETTER_EVIDENCE') {
      reason = prompt('Reason for requesting better photo:', 'Please capture closer to the road defect.');
      if (!reason) return;
    } else if (action === 'REJECTED') {
      reason = prompt('Reason for rejection:', 'Not civic road damage.');
      if (!reason) return;
    }

    try {
      const res = await CivicProofApi.performModerationAction(reportId, action, reason);
      setToast(`Report status updated to ${res.new_status}`);
      loadQueue();
    } catch (err: any) {
      setToast(err.message);
    }
  };

  return (
    <div className="glass-card p-6 flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h2 className="font-outfit font-bold text-2xl text-gray-100">
              Reviewer & Moderator Queue
            </h2>
            <span className="text-xs font-semibold bg-amber-500/10 border border-amber-500/30 text-amber-400 px-2.5 py-0.5 rounded-full">
              Human-in-the-Loop
            </span>
          </div>
          <p className="text-xs text-gray-400">
            Inspect OpenCV quality parameters, review AI damage bounding boxes, and execute auditable actions.
          </p>
        </div>

        <button
          onClick={loadQueue}
          className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Queue
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {isLoading ? (
          <p className="text-sm text-gray-500">Loading moderation queue...</p>
        ) : queue.length === 0 ? (
          <div className="p-8 text-center text-gray-500 border border-dashed border-white/10 rounded-xl">
            <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-400 opacity-60" />
            <p className="text-sm font-semibold">Moderation Queue is Clean!</p>
            <p className="text-xs text-gray-400 mt-1">No reports currently awaiting review.</p>
          </div>
        ) : (
          queue.map((r) => {
            const thumbUrl = CivicProofApi.getImageUrl(r.evidence?.processed_image_url || r.evidence?.thumbnail_url);
            const damage = r.prediction?.damage_class.replace('_', ' ') || 'road damage';
            const boxesCount = r.prediction?.bounding_boxes?.length || 1;

            return (
              <div
                key={r.id}
                className="glass-card p-4 flex flex-col md:flex-row gap-5 items-start md:items-center justify-between"
              >
                <div className="relative shrink-0">
                  <img
                    src={thumbUrl}
                    alt={r.title}
                    className="w-44 h-32 object-cover rounded-lg bg-black border border-white/5"
                  />
                  <div className="absolute bottom-2 left-2 bg-black/80 text-cyan-400 text-[10px] font-bold px-2 py-0.5 rounded">
                    {boxesCount} AI Bounding Box(es)
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="status-badge status-pending">{r.status}</span>
                    <span className="evidence-pill">Evidence: {r.evidence_score}%</span>
                    <span className="text-xs text-gray-300">
                      AI Conf: {Math.round(r.model_confidence * 100)}%
                    </span>
                    <span className="text-xs text-gray-400">
                      OpenCV Quality: {r.image_quality_score}%
                    </span>
                  </div>

                  <h3 className="font-outfit font-bold text-base text-gray-100 mb-1">
                    {r.report_code}: {r.title}
                  </h3>

                  <p className="text-xs text-gray-400 mb-2">
                    {r.description || 'No extra description provided.'}
                  </p>

                  {r.ai_recommendation && (
                    <div className="ai-box flex items-center gap-2">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span className="text-xs">
                        <strong>AI Action:</strong> {r.ai_recommendation}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2 shrink-0 w-full md:w-auto">
                  <button
                    onClick={() => handleAction(r.id, 'ACCEPTED')}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Verify & Accept
                  </button>
                  <button
                    onClick={() => handleAction(r.id, 'REQUEST_BETTER_EVIDENCE')}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-xs font-semibold transition cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Request Photo
                  </button>
                  <button
                    onClick={() => handleAction(r.id, 'REJECTED')}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-3.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject Report
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 border border-white/10 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 text-sm">
          <CheckCircle2 className="w-4 h-4 text-cyan-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
