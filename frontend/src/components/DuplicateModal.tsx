'use client';

import React from 'react';
import { DuplicateCandidate } from '@/lib/types';
import { AlertCircle, Check, X } from './Icons';

interface DuplicateModalProps {
  candidate: DuplicateCandidate | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirmExisting: (id: number) => void;
  onProceedNew: () => void;
}

export default function DuplicateModal({
  candidate,
  isOpen,
  onClose,
  onConfirmExisting,
  onProceedNew,
}: DuplicateModalProps) {
  if (!isOpen || !candidate) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#111827] border border-white/10 rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2 text-amber-400 font-bold font-outfit text-lg">
            <AlertCircle className="w-5 h-5" />
            Potential Duplicate Detected
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-gray-300 mb-4">
          A very similar road damage report already exists nearby. Confirming the existing report boosts priority and alerts authorities faster!
        </p>

        <div className="bg-black/40 border border-white/10 rounded-xl p-3.5 flex gap-4 items-center mb-5">
          <img
            src={candidate.public_thumbnail_url}
            alt={candidate.title}
            className="w-24 h-20 object-cover rounded-lg bg-black shrink-0 border border-white/5"
          />
          <div>
            <h4 className="font-outfit font-bold text-sm text-gray-100 mb-1">
              {candidate.report_code}: {candidate.title}
            </h4>
            <div className="text-xs text-gray-400 space-y-0.5">
              <p>📍 Distance: {Math.round(candidate.spatial_distance_meters)}m away</p>
              <p>🎯 Visual Match: {candidate.visual_similarity_score}%</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => onConfirmExisting(candidate.report_id)}
            className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-500/20 transition cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Confirm Existing Report
          </button>
          <button
            onClick={onProceedNew}
            className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 text-xs font-semibold transition cursor-pointer"
          >
            Submit As New Report
          </button>
        </div>
      </div>
    </div>
  );
}
