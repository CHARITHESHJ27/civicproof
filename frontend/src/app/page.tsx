'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import CameraCapture, { QualityData } from '@/components/CameraCapture';
import LeafletMap from '@/components/LeafletMap';
import ReportCard from '@/components/ReportCard';
import DuplicateModal from '@/components/DuplicateModal';
import { CivicProofApi } from '@/lib/api';
import { Report, DuplicateCandidate } from '@/lib/types';
import {
  ShieldCheck,
  MapPin,
  Send,
  RefreshCw,
  ShieldAlert,
  Zap,
  Activity,
  Camera,
  Layers,
  Filter,
  Compass,
  PhoneCall,
  Sparkles,
  Cpu,
  CheckCircle2,
  Share2
} from '@/components/Icons';

type TabView = 'capture' | 'radar' | 'feed' | 'lifecycle';

export default function CitizenPortal() {
  const [activeTab, setActiveTab] = useState<TabView>('capture');
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoadingReports, setIsLoadingReports] = useState(true);
  const [reportsError, setReportsError] = useState<string | null>(null);

  // Search & Filter State for Feed
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH' | 'MEDIUM'>('ALL');

  // Real GPS & Location State — null means "not yet acquired"
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLon, setUserLon] = useState<number | null>(null);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [roadName, setRoadName] = useState<string | null>(null);
  const [areaName, setAreaName] = useState<string | null>(null);
  const [city, setCity] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'pending' | 'acquired' | 'unavailable'>('pending');
  const [isResolvingGPS, setIsResolvingGPS] = useState(false);

  // Report submission state
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [qualityData, setQualityData] = useState<QualityData | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Duplicate modal state
  const [duplicateCandidate, setDuplicateCandidate] = useState<DuplicateCandidate | null>(null);
  const [isDupModalOpen, setIsDupModalOpen] = useState(false);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4500);
  };

  const loadReports = async () => {
    setIsLoadingReports(true);
    setReportsError(null);
    try {
      const data = await CivicProofApi.getReports();
      setReports(data);
    } catch (err: any) {
      console.warn('Reports load error:', err);
      setReportsError('Unable to connect to reports database. Is backend server running?');
    } finally {
      setIsLoadingReports(false);
    }
  };

  // Real reverse geocoding via OpenStreetMap Nominatim (zero-cost, open data)
  const reverseGeocode = async (lat: number, lon: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
        { headers: { 'User-Agent': 'CivicProof-App/1.0' } }
      );
      if (res.ok) {
        const data = await res.json();
        const address = data.address || {};
        const road = address.road || address.pedestrian || address.street || address.highway || null;
        const area = address.suburb || address.neighbourhood || address.residential || address.commercial || null;
        const cityName = address.city || address.town || address.county || address.state_district || null;

        setRoadName(road);
        setAreaName(area);
        setCity(cityName);
      }
    } catch (err) {
      console.warn('Reverse geocoding error:', err);
      // Leave null — don't fill fake data
    }
  };

  // Real GPS Geolocation — only real browser coordinates, never fake fallback
  const acquireRealGPS = () => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      setIsResolvingGPS(true);
      setGpsStatus('pending');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const acc = pos.coords.accuracy;

          setUserLat(lat);
          setUserLon(lon);
          setAccuracyMeters(acc);
          setGpsStatus('acquired');
          setIsResolvingGPS(false);
          reverseGeocode(lat, lon);
          showToast(`GPS fix acquired (±${Math.round(acc)}m accuracy)`, 'success');
        },
        (err) => {
          console.warn('Geolocation error:', err.message);
          setGpsStatus('unavailable');
          setIsResolvingGPS(false);
          showToast('GPS unavailable — grant location permission or enter coordinates manually', 'error');
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    } else {
      setGpsStatus('unavailable');
    }
  };

  useEffect(() => {
    acquireRealGPS();
    loadReports();
  }, []);

  // Build a fresh FormData from current React state each time — FormData body
  // streams can only be consumed once by fetch(), so duplicate check and
  // report submission must each get their own independent FormData.
  const buildFormData = (file: File): FormData => {
    const fd = new FormData();
    fd.append('title', title);
    fd.append('description', desc);
    if (userLat !== null) fd.append('latitude', userLat.toString());
    if (userLon !== null) fd.append('longitude', userLon.toString());
    if (accuracyMeters !== null) fd.append('accuracy_meters', accuracyMeters.toString());
    if (roadName) fd.append('road_name', roadName);
    if (areaName) fd.append('area_name', areaName);
    if (city) fd.append('city', city);
    fd.append('image', file);
    return fd;
  };

  const hasGPS = userLat !== null && userLon !== null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!capturedFile) {
      showToast('Please capture a road photo or choose an image file first.', 'error');
      return;
    }

    if (qualityData && !qualityData.isSufficient) {
      showToast(`Cannot submit: ${qualityData.message}`, 'error');
      return;
    }

    console.log('[CivicProof] Starting report submission pipeline...');
    console.log('[CivicProof] Image file:', capturedFile.name, capturedFile.size, 'bytes');
    console.log('[CivicProof] GPS:', userLat, userLon, '±', accuracyMeters, 'm');

    // 1. Check for real duplicate within 50m (fresh FormData)
    try {
      const dupFormData = buildFormData(capturedFile);
      const dupCheck = await CivicProofApi.checkDuplicate(dupFormData);
      console.log('[CivicProof] Duplicate check result:', dupCheck);
      if (dupCheck.is_likely_duplicate && dupCheck.candidates.length > 0) {
        setDuplicateCandidate(dupCheck.candidates[0]);
        setIsDupModalOpen(true);
        return;
      }
    } catch (err) {
      console.warn('[CivicProof] Duplicate check warning (non-blocking):', err);
    }

    // 2. Submit new report (fresh FormData)
    await executeSubmission();
  };

  const executeSubmission = async () => {
    if (!capturedFile) return;
    setIsSubmitting(true);
    try {
      const submitFormData = buildFormData(capturedFile);
      console.log('[CivicProof] Submitting report to POST /api/v1/reports...');
      const res = await CivicProofApi.submitReport(submitFormData);
      console.log('[CivicProof] Report created successfully:', res);
      showToast(`Report ${res.report_code} created! Severity: ${res.severity} | Evidence: ${res.evidence_score}%`, 'success');
      setTitle('');
      setDesc('');
      setCapturedFile(null);
      setQualityData(null);
      loadReports();
      setActiveTab('feed');
    } catch (err: any) {
      console.error('[CivicProof] Submission error:', err);
      showToast(err.message || 'Submission failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirm = async (reportId: number) => {
    try {
      const res = await CivicProofApi.confirmReport(reportId, {
        latitude: userLat ?? undefined,
        longitude: userLon ?? undefined,
        comment: 'Confirmed via live citizen portal'
      });
      showToast(res.message, 'success');
      loadReports();
    } catch (err: any) {
      showToast(err.message || 'Confirmation failed', 'error');
    }
  };

  // Filtered Community Reports
  const filteredReports = reports.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.report_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (r.location?.road_name && r.location.road_name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesSeverity = severityFilter === 'ALL' || r.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  const isFormBlocked = !capturedFile || (qualityData !== null && !qualityData.isSufficient);

  return (
    <div className="flex flex-col gap-8 animate-in fade-in duration-300">
      {/* 🌌 High-Tech Hero Cockpit with Impactful CTAs */}
      <div className="relative glass-card p-6 md:p-8 overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>

        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-bold uppercase tracking-wider mb-3">
              <Zap className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
              <span>Evidence-First Civic Infrastructure AI</span>
            </div>
            <h1 className="font-outfit text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-2 leading-tight">
              Physical Road Damage Detection & Verification
            </h1>
            <p className="text-sm text-gray-400 leading-relaxed mb-5">
              Empowering citizens with OpenCV live quality gating, ML damage contour detection, 64-bit duplicate mitigation, and municipal before/after resolution verification.
            </p>

            {/* Quick Action CTAs */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => setActiveTab('capture')}
                className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs transition cursor-pointer shadow-md ${
                  activeTab === 'capture'
                    ? 'glow-btn text-white'
                    : 'bg-white/5 border border-white/10 text-gray-200 hover:bg-white/10'
                }`}
              >
                <Camera className="w-4 h-4 text-cyan-300" />
                Capture Road Defect
              </button>

              <button
                onClick={() => setActiveTab('radar')}
                className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-bold text-xs transition cursor-pointer shadow-md ${
                  activeTab === 'radar'
                    ? 'glow-btn text-white'
                    : 'bg-white/5 border border-white/10 text-gray-200 hover:bg-white/10'
                }`}
              >
                <Compass className="w-4 h-4 text-cyan-300" />
                Explore Radar Map
              </button>

              <Link
                href="/resolution"
                className="flex items-center gap-2 py-2.5 px-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 hover:border-emerald-500/30 text-gray-200 font-bold text-xs transition cursor-pointer shadow-sm"
              >
                <Sparkles className="w-4 h-4 text-emerald-400" />
                Verify Road Repair Proof
              </Link>
            </div>
          </div>

          {/* Live System Counter Badges */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3 shrink-0 w-full lg:w-auto">
            <div className="bg-white/[0.03] border border-white/[0.08] p-3.5 rounded-2xl">
              <span className="text-[11px] font-mono text-gray-400 block mb-0.5">Recorded Reports</span>
              <span className="font-outfit font-extrabold text-xl text-cyan-400">
                {isLoadingReports ? '...' : reports.length} Active
              </span>
            </div>
            <div className="bg-white/[0.03] border border-white/[0.08] p-3.5 rounded-2xl">
              <span className="text-[11px] font-mono text-gray-400 block mb-0.5">Verified Restorations</span>
              <span className="font-outfit font-extrabold text-xl text-emerald-400">
                {isLoadingReports ? '...' : reports.filter((r) => r.status === 'verified' || r.status === 'resolved').length} Done
              </span>
            </div>
            <div className="col-span-2 sm:col-span-1 lg:col-span-2 bg-white/[0.03] border border-white/[0.08] p-3 rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="text-xs text-gray-300 font-semibold">OpenCV AI Engine</span>
              </div>
              <span className="text-[11px] font-mono text-cyan-300 font-bold">~38ms Latency</span>
            </div>
          </div>
        </div>
      </div>

      {/* 🧭 Master Cockpit Grid: Left Sidebar Widget Hub & Right Dynamic Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-8 items-start">
        {/* Left Column: Interactive Sidebar & Telemetry Widget */}
        <aside className="flex flex-col gap-6">
          {/* Navigation View Switcher */}
          <div className="glass-card p-4 flex flex-col gap-1.5 shadow-xl">
            <span className="text-[11px] font-mono uppercase tracking-wider text-gray-400 px-2 py-1 font-bold">
              Cockpit Navigation
            </span>

            <button
              onClick={() => setActiveTab('capture')}
              className={`flex items-center justify-between p-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'capture'
                  ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                  : 'text-gray-300 hover:bg-white/5 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Camera className="w-4 h-4 text-cyan-400" />
                <span>Optical HUD Ingestion</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-gray-200">
                Camera
              </span>
            </button>

            <button
              onClick={() => setActiveTab('radar')}
              className={`flex items-center justify-between p-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'radar'
                  ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                  : 'text-gray-300 hover:bg-white/5 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Compass className="w-4 h-4 text-cyan-400" />
                <span>OpenStreetMap Radar</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-gray-200">
                100m Geohash
              </span>
            </button>

            <button
              onClick={() => setActiveTab('feed')}
              className={`flex items-center justify-between p-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'feed'
                  ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                  : 'text-gray-300 hover:bg-white/5 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>Community Incident Feed</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold">
                {reports.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('lifecycle')}
              className={`flex items-center justify-between p-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                activeTab === 'lifecycle'
                  ? 'bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                  : 'text-gray-300 hover:bg-white/5 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Activity className="w-4 h-4 text-indigo-400" />
                <span>Verification Lifecycle</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 text-gray-200">
                Guide
              </span>
            </button>
          </div>

          {/* Real Device & GPS Telemetry Widget */}
          <div className="glass-card p-5 flex flex-col gap-3 shadow-lg">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                Real GPS Telemetry
              </span>
              <button
                type="button"
                onClick={acquireRealGPS}
                disabled={isResolvingGPS}
                className="text-[10px] font-semibold bg-white/5 border border-white/10 px-2 py-0.5 rounded text-gray-300 hover:bg-cyan-500/20 hover:text-cyan-300 transition cursor-pointer disabled:opacity-50"
              >
                {isResolvingGPS ? 'Locating...' : 'Refresh Fix'}
              </button>
            </div>

            <div className="bg-[#050914] border border-white/10 rounded-xl p-3.5 flex flex-col gap-1.5 text-xs">
              {gpsStatus === 'pending' && !hasGPS ? (
                <div className="flex items-center gap-2 text-gray-400">
                  <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                  <span>Acquiring GPS position...</span>
                </div>
              ) : gpsStatus === 'unavailable' && !hasGPS ? (
                <div className="text-amber-300">
                  <p className="font-bold">⚠ GPS Unavailable</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">Grant browser location permission or use a GPS-enabled device.</p>
                </div>
              ) : (
                <>
                  <p className="font-bold text-gray-100 truncate">
                    📍 {roadName || 'Road name unavailable'}
                  </p>
                  <p className="text-gray-400 text-[11px]">
                    {[areaName, city].filter(Boolean).join(', ') || 'Location details pending...'}
                  </p>
                  <div className="pt-2 mt-1 border-t border-white/10 flex justify-between items-center text-[10px] font-mono text-gray-400">
                    <span>Lat: {userLat?.toFixed(4)}° N</span>
                    <span>Lon: {userLon?.toFixed(4)}° E</span>
                  </div>
                  {accuracyMeters !== null && (
                    <div className="flex items-center gap-1 text-[10px] text-cyan-400 font-mono">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400"></span>
                      <span>±{Math.round(accuracyMeters)}m Privacy Geohash</span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Municipal Authority & Model Stats */}
          <div className="glass-card p-5 flex flex-col gap-3">
            <span className="text-xs font-bold text-gray-200 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-emerald-400" />
              Infrastructure AI Status
            </span>

            <div className="flex flex-col gap-2 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-white/5">
                <span className="text-gray-400">Model Accuracy</span>
                <span className="font-bold text-emerald-400">85.1% mAP (RDD2022)</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-white/5">
                <span className="text-gray-400">Duplicate Radius</span>
                <span className="font-mono text-cyan-300 font-bold">&lt; 50 Meters</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-gray-400">Cost Profile</span>
                <span className="font-bold text-indigo-300">100% Zero-Cost Local</span>
              </div>
            </div>

            <Link
              href="/metrics"
              className="mt-1 text-center py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-gray-300 transition"
            >
              View Full ML Observability →
            </Link>
          </div>

          {/* Emergency Road Hazard Callout */}
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3 text-xs">
            <PhoneCall className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300 block mb-0.5">Emergency Hazard Hotline</span>
              <p className="text-amber-200/80 text-[11px] leading-relaxed">
                For sudden road cave-ins, exposed electrical cables, or flooded culverts, notify municipal response at <strong>112 / 1912</strong>.
              </p>
            </div>
          </div>
        </aside>

        {/* Right Column: Dynamic Tab-Switched Workspace */}
        <main className="flex flex-col gap-6">
          {/* TAB 1: 📸 Optical HUD Camera Ingestion & Evidence Submission */}
          {activeTab === 'capture' && (
            <div className="glass-card p-6 flex flex-col gap-5 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-outfit font-bold text-2xl text-gray-100">Live Optical Camera Ingestion</h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Point camera directly at the asphalt defect. Real-time OpenCV checks block selfies and screen photos.
                  </p>
                </div>
                <span className="text-[11px] font-bold font-mono px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
                  Antifraud Active
                </span>
              </div>

              <CameraCapture
                onImageReady={(file) => setCapturedFile(file)}
                onQualityEvaluated={(q) => setQualityData(q)}
              />

              {qualityData && !qualityData.isSufficient && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5 shadow-md">
                  <ShieldAlert className="w-5 h-5 shrink-0 text-rose-400" />
                  <div>
                    <span className="font-bold block text-rose-200 uppercase tracking-wide">
                      {qualityData.category === 'FACE' ? 'Human Face Detected — Avoid People' : 'Invalid Capture Detected'}
                    </span>
                    <span>{qualityData.message}</span>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-300 mb-1.5">
                    Report Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Deep Pothole in Left Traffic Lane"
                    required
                    className="w-full bg-[#050914] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition shadow-inner"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-300 mb-1.5">
                    Description & Context
                  </label>
                  <textarea
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    rows={2}
                    placeholder="Details about road defect depth, bike safety hazard, or recent rain damage..."
                    className="w-full bg-[#050914] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-gray-100 placeholder-gray-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition shadow-inner"
                  />
                </div>

                {/* Real GPS Coordinates & Reverse Geocoded Address */}
                <div className="bg-cyan-500/5 border border-cyan-500/20 rounded-xl p-3.5 shadow-inner">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                      <MapPin className="w-4 h-4" />
                      {hasGPS ? 'Assigned Location (~100m Privacy Radius)' : 'GPS Location'}
                    </span>
                    {accuracyMeters !== null && (
                      <span className="text-[11px] font-mono text-gray-400">
                        ±{Math.round(accuracyMeters)}m accuracy
                      </span>
                    )}
                  </div>

                  {hasGPS ? (
                    <div className="flex flex-col gap-1 text-xs">
                      <p className="font-semibold text-gray-200">
                        📍 {[roadName, areaName, city].filter(Boolean).join(', ') || 'Resolving address...'}
                      </p>
                      <p className="font-mono text-[11px] text-gray-400">
                        Lat: {userLat?.toFixed(5)}° N | Lon: {userLon?.toFixed(5)}° E
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-amber-300/90 py-1">
                      <span>GPS location not yet acquired</span>
                      <button
                        type="button"
                        onClick={acquireRealGPS}
                        disabled={isResolvingGPS}
                        className="text-[11px] font-semibold text-cyan-400 hover:text-cyan-300 underline cursor-pointer disabled:opacity-50"
                      >
                        {isResolvingGPS ? 'Locating...' : 'Acquire GPS'}
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isFormBlocked}
                  className={`flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm transition shadow-lg ${
                    isFormBlocked
                      ? 'bg-gray-800/60 text-gray-500 cursor-not-allowed border border-white/5'
                      : 'glow-btn cursor-pointer'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  {isSubmitting
                    ? 'Processing with OpenCV & Road AI...'
                    : isFormBlocked
                    ? 'Capture a Valid Live Road to Submit'
                    : 'Analyze & Submit Road Evidence'}
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: 🗺️ Geospatial OpenStreetMap Radar */}
          {activeTab === 'radar' && (
            <div className="glass-card p-6 flex flex-col gap-5 animate-in fade-in">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="font-outfit font-bold text-2xl text-gray-100">Geospatial OpenStreetMap Radar</h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Real GPS location with a 100m privacy geohash zone and live community defect markers.
                  </p>
                </div>
                <button
                  onClick={acquireRealGPS}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:bg-cyan-500/20 text-gray-200 transition cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                  Re-center GPS
                </button>
              </div>

              {hasGPS ? (
                <LeafletMap reports={reports} userLat={userLat} userLon={userLon} />
              ) : (
                <div className="h-[400px] bg-[#050914] border border-white/10 rounded-xl flex items-center justify-center text-gray-400">
                  <div className="text-center">
                    <MapPin className="w-8 h-8 mx-auto mb-2 text-cyan-400 opacity-50" />
                    <p className="font-semibold">GPS Required for Map</p>
                    <p className="text-[11px] mt-1 text-gray-500">Grant location permission to view the radar map.</p>
                    <button onClick={acquireRealGPS} className="mt-3 text-xs px-4 py-1.5 bg-cyan-500/20 border border-cyan-500/30 rounded-xl text-cyan-300 hover:bg-cyan-500/30 transition cursor-pointer">Retry GPS</button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="bg-white/[0.02] border border-white/5 p-3 rounded-xl">
                  <span className="font-bold text-cyan-300 block mb-0.5">100m Geohash Privacy</span>
                  <p className="text-gray-400 text-[11px]">
                    Citizen home coordinates are blurred to protect user privacy in public feeds.
                  </p>
                </div>
                <div className="bg-white/[0.02] border border-white/5 p-3 rounded-xl">
                  <span className="font-bold text-emerald-300 block mb-0.5">Haversine Distance</span>
                  <p className="text-gray-400 text-[11px]">
                    Duplicates within 50 meters are automatically merged with community confirmation votes.
                  </p>
                </div>
                <div className="bg-white/[0.02] border border-white/5 p-3 rounded-xl">
                  <span className="font-bold text-indigo-300 block mb-0.5">Zero Paid Map Keys</span>
                  <p className="text-gray-400 text-[11px]">
                    Powered by OpenStreetMap & CartoDB dark raster tiles.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: 📋 Community Incident Feed */}
          {activeTab === 'feed' && (
            <div className="glass-card p-6 flex flex-col gap-6 animate-in fade-in">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h2 className="font-outfit font-bold text-2xl text-gray-100">Community Incident Feed</h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Live road reports stored in database. Confirm existing reports to escalate municipal priority.
                  </p>
                </div>
                <button
                  onClick={loadReports}
                  disabled={isLoadingReports}
                  className="flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded-xl bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:border-cyan-500/30 transition cursor-pointer shadow-sm disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${isLoadingReports ? 'animate-spin' : ''}`} />
                  Refresh Feed
                </button>
              </div>

              {/* Search & Severity Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by code (CP-XXXX), road name, or damage type..."
                    className="w-full bg-[#050914] border border-white/10 rounded-xl px-4 py-2.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-cyan-500 transition shadow-inner"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 bg-[#050914] p-1 border border-white/10 rounded-xl shrink-0 overflow-x-auto">
                  {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'] as const).map((sev) => (
                    <button
                      key={sev}
                      onClick={() => setSeverityFilter(sev)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        severityFilter === sev
                          ? 'bg-cyan-500 text-black shadow-sm'
                          : 'text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      {sev}
                    </button>
                  ))}
                </div>
              </div>

              {/* Feed Results */}
              {isLoadingReports && reports.length === 0 ? (
                <div className="flex flex-col gap-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="glass-card p-4 h-28 animate-pulse bg-white/[0.02]" />
                  ))}
                </div>
              ) : reportsError ? (
                <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs text-center">
                  <ShieldAlert className="w-6 h-6 mx-auto mb-1 text-rose-400" />
                  <p className="font-bold">{reportsError}</p>
                  <button
                    onClick={loadReports}
                    className="mt-2 py-1 px-3 rounded-lg bg-rose-600 text-white font-semibold text-xs cursor-pointer"
                  >
                    Retry Connection
                  </button>
                </div>
              ) : filteredReports.length === 0 ? (
                <div className="text-center p-8 text-gray-500 border border-dashed border-white/10 rounded-2xl">
                  <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-cyan-400 opacity-40" />
                  <p className="text-sm font-semibold text-gray-300">No Matching Reports Found</p>
                  <p className="text-xs text-gray-500 mt-1">Try clearing filters or report a new defect in the Capture tab!</p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {filteredReports.map((r) => (
                    <ReportCard key={r.id} report={r} onConfirm={handleConfirm} />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ⚡ Verification Lifecycle & How It Works */}
          {activeTab === 'lifecycle' && (
            <div className="glass-card p-6 flex flex-col gap-6 animate-in fade-in">
              <div>
                <h2 className="font-outfit font-bold text-2xl text-gray-100">CivicProof Verification Lifecycle</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  How evidence moves transparently from citizen intake to municipal review and public social accountability.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center shrink-0 text-cyan-300 font-bold font-mono">
                    1
                  </div>
                  <div>
                    <h3 className="font-outfit font-bold text-sm text-gray-100 mb-1">Citizen Optical Intake</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Captured via mobile camera or file. Image EXIF metadata is sanitized and coordinates are privacy-geohashed (~100m).
                    </p>
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-300 font-bold font-mono">
                    2
                  </div>
                  <div>
                    <h3 className="font-outfit font-bold text-sm text-gray-100 mb-1">OpenCV Antifraud Gate</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Haar cascades and skin clustering block human faces. Moire periodicity rejects photos of computer screens.
                    </p>
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center shrink-0 text-indigo-300 font-bold font-mono">
                    3
                  </div>
                  <div>
                    <h3 className="font-outfit font-bold text-sm text-gray-100 mb-1">Municipal Reviewer Queue</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Officers review AI bounding boxes, assess severity ranks, and officially verify reports in an RBAC-protected queue.
                    </p>
                  </div>
                </div>

                <div className="bg-white/[0.02] border border-white/5 p-4 rounded-2xl flex gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-300 font-bold font-mono">
                    4
                  </div>
                  <div>
                    <h3 className="font-outfit font-bold text-sm text-gray-100 mb-1">Before/After SSIM Proof</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Contractor uploads post-repair photo. Computer Vision calculates Structural Similarity (SSIM) and difference heatmaps.
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex justify-between items-center">
                <div>
                  <span className="font-bold text-xs text-cyan-300 block">Ready to inspect municipal queue?</span>
                  <span className="text-[11px] text-gray-300">Switch to Reviewer role to verify incoming reports.</span>
                </div>
                <Link
                  href="/reviewer"
                  className="py-2 px-3.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs transition shadow"
                >
                  Open Moderator Queue →
                </Link>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Duplicate Confirmation Modal */}
      <DuplicateModal
        candidate={duplicateCandidate}
        isOpen={isDupModalOpen}
        onClose={() => setIsDupModalOpen(false)}
        onConfirmExisting={(id) => {
          setIsDupModalOpen(false);
          handleConfirm(id);
        }}
        onProceedNew={() => {
          setIsDupModalOpen(false);
          executeSubmission();
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#0b1329] border border-cyan-500/40 text-white px-5 py-3.5 rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.8)] flex items-center gap-3 text-sm animate-in slide-in-from-bottom-5">
          <ShieldCheck className="w-5 h-5 text-cyan-400 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
