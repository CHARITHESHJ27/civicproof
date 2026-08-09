'use client';

import React, { useState, useRef } from 'react';

interface SplitSliderProps {
  beforeUrl: string;
  afterUrl: string;
}

export default function SplitSlider({ beforeUrl, afterUrl }: SplitSliderProps) {
  const [sliderPos, setSliderPos] = useState(50);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDragging = useRef(false);

  const handleMove = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPos(pct);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length > 0) handleMove(e.touches[0].clientX);
  };

  const handleMouseDown = () => {
    isDragging.current = true;
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging.current) handleMove(e.clientX);
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      className="relative aspect-4/3 w-full rounded-xl overflow-hidden border border-white/10 select-none cursor-ew-resize"
    >
      {/* Before Image */}
      <img
        src={beforeUrl}
        alt="Original Damage"
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* After Image with dynamic clip path */}
      <img
        src={afterUrl}
        alt="Repaired Surface"
        className="absolute inset-0 w-full h-full object-cover"
        style={{
          clipPath: `polygon(${sliderPos}% 0, 100% 0, 100% 100%, ${sliderPos}% 100%)`,
        }}
      />

      {/* Center Dividing Handle */}
      <div
        className="absolute top-0 bottom-0 w-1 bg-white shadow-2xl z-20 pointer-events-none"
        style={{ left: `${sliderPos}%` }}
      >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white text-black text-xs font-bold flex items-center justify-center shadow-lg">
          ↔
        </div>
      </div>

      <span className="absolute top-3 left-3 bg-red-600/80 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-full z-30">
        Original Damage
      </span>
      <span className="absolute top-3 right-3 bg-emerald-600/80 backdrop-blur-md text-white text-[11px] font-bold px-2.5 py-1 rounded-full z-30">
        Repaired Road
      </span>
    </div>
  );
}
