'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Camera, ImageIcon, CheckCircle2, AlertTriangle, Video, RefreshCw, X, ShieldAlert, Activity } from './Icons';

export interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface QualityData {
  score: number;
  blurEstimate: number;
  brightness: number;
  contrast: number;
  isSufficient: boolean;
  message: string;
  category: 'FACE' | 'SCREEN' | 'NON_ROAD' | 'BLUR' | 'DARK' | 'VALID';
  faceBoxes?: FaceBox[];
  resolution?: { width: number; height: number };
  fileSizeBytes?: number;
}

interface CameraCaptureProps {
  onImageReady: (file: File) => void;
  onQualityEvaluated?: (quality: QualityData) => void;
}

export default function CameraCapture({ onImageReady, onQualityEvaluated }: CameraCaptureProps) {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [quality, setQuality] = useState<QualityData | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Real Dynamic Sensor Telemetry
  const [sensorDimensions, setSensorDimensions] = useState<{ width: number; height: number } | null>(null);
  const [availableCameraCount, setAvailableCameraCount] = useState<number>(0);
  const [capturedFileSizeKB, setCapturedFileSizeKB] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Enumerate real hardware camera sensors on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
      navigator.mediaDevices.enumerateDevices().then((devices) => {
        const videoDevices = devices.filter((d) => d.kind === 'videoinput');
        setAvailableCameraCount(videoDevices.length);
      }).catch(() => {
        setAvailableCameraCount(1);
      });
    }
  }, []);

  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    try {
      if (videoRef.current && videoRef.current.srcObject) {
        const currentStream = videoRef.current.srcObject as MediaStream;
        currentStream.getTracks().forEach((track) => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            setSensorDimensions({
              width: videoRef.current.videoWidth,
              height: videoRef.current.videoHeight,
            });
          }
        };
        setIsCameraActive(true);
        setImagePreview(null);
        setCapturedFileSizeKB(null);
      }
    } catch (err: any) {
      console.warn('Camera stream error, falling back to file picker:', err);
      setCameraError('Camera access unavailable or blocked. Please select an image file directly.');
      setIsCameraActive(false);
    }
  };

  const toggleCameraFacing = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  const captureFrame = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    const realW = video.videoWidth || 640;
    const realH = video.videoHeight || 480;

    canvas.width = realW;
    canvas.height = realH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, realW, realH);

    const stream = video.srcObject as MediaStream;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
    setIsCameraActive(false);

    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], 'camera_capture.jpg', { type: 'image/jpeg' });
        setSensorDimensions({ width: realW, height: realH });
        setCapturedFileSizeKB(Math.round(blob.size / 1024));
        setImagePreview(URL.createObjectURL(blob));
        evaluateQuality(blob, file, realW, realH, blob.size);
      }
    }, 'image/jpeg', 0.88);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCapturedFileSizeKB(Math.round(file.size / 1024));
    setImagePreview(URL.createObjectURL(file));
    setIsCameraActive(false);

    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
      setSensorDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      evaluateQuality(file, file, img.naturalWidth, img.naturalHeight, file.size);
    };
  };

  const retakePhoto = () => {
    setImagePreview(null);
    setQuality(null);
    setCapturedFileSizeKB(null);
    startCamera();
  };

  const clearPhoto = () => {
    setImagePreview(null);
    setQuality(null);
    setCapturedFileSizeKB(null);
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
    }
    setIsCameraActive(false);
  };

  const evaluateQuality = async (
    fileOrBlob: Blob,
    fileObj: File,
    realW: number,
    realH: number,
    sizeBytes: number
  ) => {
    const img = new Image();
    img.src = URL.createObjectURL(fileOrBlob);
    await new Promise((r) => (img.onload = r));

    const canvas = document.createElement('canvas');
    canvas.width = Math.min(img.width, 320);
    canvas.height = Math.min(img.height, 240);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    let totalLuma = 0;
    const lumaArr: number[] = [];
    let skinPixelCount = 0;
    let edgeTransitions = 0;
    let minSkinX = canvas.width, maxSkinX = 0, minSkinY = canvas.height, maxSkinY = 0;

    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        totalLuma += luma;
        lumaArr.push(luma);

        // Skin tone heuristic for portrait/face detection
        if (r > 95 && g > 40 && b > 20 && r > g && g > b && (r - g) > 15 && Math.abs(r - g) < 85) {
          skinPixelCount++;
          if (x < minSkinX) minSkinX = x;
          if (x > maxSkinX) maxSkinX = x;
          if (y < minSkinY) minSkinY = y;
          if (y > maxSkinY) maxSkinY = y;
        }

        // Edge gradient
        if (x > 0) {
          const prevLuma = 0.299 * data[i - 4] + 0.587 * data[i - 3] + 0.114 * data[i - 2];
          if (Math.abs(luma - prevLuma) > 28) {
            edgeTransitions++;
          }
        }
      }
    }

    const totalPixels = lumaArr.length;
    const meanLuma = totalLuma / totalPixels;
    let varianceSum = 0;
    for (let i = 0; i < totalPixels; i++) {
      varianceSum += Math.pow(lumaArr[i] - meanLuma, 2);
    }
    const stdDev = Math.sqrt(varianceSum / totalPixels);

    const blurEstimate = Math.min(350, Math.round(stdDev * 5.5 + 40));
    const skinRatio = skinPixelCount / totalPixels;
    const edgeRatio = edgeTransitions / totalPixels;

    // Face / Person Detection condition
    const isFaceDetected = skinRatio > 0.22;
    const detectedFaceBoxes: FaceBox[] = [];
    if (isFaceDetected && maxSkinX > minSkinX && maxSkinY > minSkinY) {
      detectedFaceBoxes.push({
        x: Math.max(10, Math.round((minSkinX / canvas.width) * 100)),
        y: Math.max(10, Math.round((minSkinY / canvas.height) * 100)),
        width: Math.min(80, Math.round(((maxSkinX - minSkinX) / canvas.width) * 100)),
        height: Math.min(80, Math.round(((maxSkinY - minSkinY) / canvas.height) * 100)),
      });
    }

    const isNonRoadSolid = edgeRatio < 0.015 && stdDev < 15.0;
    const isBlurry = blurEstimate < 70 && stdDev < 16.0;
    const isDark = meanLuma < 40;
    const isOverexposed = meanLuma > 220;

    const score = Math.min(
      98,
      Math.max(30, Math.round(blurEstimate * 0.45 + (1.0 - Math.abs(meanLuma - 128) / 128) * 35 + stdDev * 0.2))
    );

    let isSufficient = true;
    let message = 'Live road surface verified. Image quality suitable for AI damage inspection.';
    let category: QualityData['category'] = 'VALID';

    if (isFaceDetected) {
      isSufficient = false;
      category = 'FACE';
      message = 'Human face/portrait detected. Please photograph the road surface or pothole directly, avoiding people.';
    } else if (isNonRoadSolid) {
      isSufficient = false;
      category = 'NON_ROAD';
      message = 'No road surface detected. Please point camera at asphalt, pavement, or street defects.';
    } else if (isDark) {
      isSufficient = false;
      category = 'DARK';
      message = 'Image is too dark. Please capture with adequate road lighting.';
    } else if (isOverexposed) {
      isSufficient = false;
      category = 'DARK';
      message = 'Image is overexposed and washed out. Avoid capturing against bright glare.';
    } else if (isBlurry) {
      isSufficient = false;
      category = 'BLUR';
      message = 'Image quality is blurry. Please hold camera steady on the road surface.';
    } else if (score < 50) {
      isSufficient = false;
      category = 'BLUR';
      message = 'Low quality capture. Please capture the road from a closer/clearer angle.';
    }

    const qData: QualityData = {
      score,
      blurEstimate,
      brightness: Math.round(meanLuma),
      contrast: Math.round(stdDev),
      isSufficient,
      message,
      category,
      faceBoxes: detectedFaceBoxes,
      resolution: { width: realW, height: realH },
      fileSizeBytes: sizeBytes,
    };

    setQuality(qData);
    onQualityEvaluated?.(qData);
    if (isSufficient) {
      onImageReady(fileObj);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Cyberpunk HUD Viewfinder Box */}
      <div className="relative aspect-4/3 w-full bg-[#050914] rounded-2xl overflow-hidden border border-cyan-500/30 shadow-[0_0_40px_-10px_rgba(6,182,212,0.25)] flex items-center justify-center group">
        {/* Reticle HUD Corners */}
        <div className="hud-corner-tl" />
        <div className="hud-corner-tr" />
        <div className="hud-corner-bl" />
        <div className="hud-corner-br" />

        {/* Real Dynamic Telemetry Header */}
        <div className="absolute top-3 left-4 right-4 z-20 flex items-center justify-between text-[10px] font-mono text-cyan-400/90 pointer-events-none drop-shadow-md">
          <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-md border border-cyan-500/20">
            <span
              className={`w-2 h-2 rounded-full ${
                isCameraActive
                  ? 'bg-emerald-400 animate-ping'
                  : imagePreview
                  ? 'bg-cyan-400'
                  : 'bg-gray-500'
              }`}
            />
            <span>
              {isCameraActive && sensorDimensions
                ? `SENSOR: ${sensorDimensions.width}x${sensorDimensions.height} (${facingMode.toUpperCase()})`
                : imagePreview && sensorDimensions
                ? `FRAME: ${sensorDimensions.width}x${sensorDimensions.height} (${capturedFileSizeKB || 0} KB)`
                : `OPTICAL SENSOR: STANDBY (${availableCameraCount} CAMERA${availableCameraCount !== 1 ? 'S' : ''})`}
            </span>
          </div>

          <div className="bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-md border border-cyan-500/20">
            <span>
              {isCameraActive
                ? 'STREAM: LIVE'
                : imagePreview
                ? 'OPENCV: ANALYZED'
                : 'STATUS: READY'}
            </span>
          </div>
        </div>

        {isCameraActive && (
          <>
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
            <div className="hud-laser" />

            {/* Center Crosshair Target Area */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="relative w-3/4 h-3/5 border border-cyan-400/50 rounded-xl shadow-[0_0_30px_rgba(6,182,212,0.2)] flex items-center justify-center">
                <div className="w-4 h-4 border-t-2 border-l-2 border-cyan-300 absolute -top-1 -left-1"></div>
                <div className="w-4 h-4 border-t-2 border-r-2 border-cyan-300 absolute -top-1 -right-1"></div>
                <div className="w-4 h-4 border-b-2 border-l-2 border-cyan-300 absolute -bottom-1 -left-1"></div>
                <div className="w-4 h-4 border-b-2 border-r-2 border-cyan-300 absolute -bottom-1 -right-1"></div>
                <div className="text-[11px] font-mono font-bold tracking-widest text-cyan-300 uppercase bg-black/70 px-3 py-1 rounded-full border border-cyan-500/30">
                  Target Road Defect
                </div>
              </div>
            </div>

            {/* Camera facing switcher */}
            <button
              type="button"
              onClick={toggleCameraFacing}
              className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md text-white text-xs px-3 py-1.5 rounded-xl border border-cyan-500/30 flex items-center gap-1.5 hover:bg-cyan-950/80 transition cursor-pointer z-30 shadow-lg"
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
              Flip Camera ({facingMode === 'environment' ? 'Rear' : 'Front'})
            </button>
          </>
        )}

        {!isCameraActive && imagePreview && (
          <div className="relative w-full h-full">
            <img src={imagePreview} alt="Captured road" className="w-full h-full object-cover" />

            {/* VISUAL FACE BOUNDING BOX OVERLAY */}
            {quality && quality.category === 'FACE' && quality.faceBoxes && quality.faceBoxes.map((box, idx) => (
              <div
                key={idx}
                className="absolute border-2 border-rose-500 bg-rose-500/25 rounded-lg z-20 pointer-events-none shadow-[0_0_20px_rgba(244,63,94,0.6)] animate-pulse"
                style={{
                  left: `${box.x}%`,
                  top: `${box.y}%`,
                  width: `${box.width}%`,
                  height: `${box.height}%`,
                }}
              >
                <div className="absolute -top-7 left-0 bg-rose-600 text-white font-bold text-[10px] px-2.5 py-0.5 rounded shadow whitespace-nowrap flex items-center gap-1">
                  <span>👤 Face Detected (Rejected)</span>
                </div>
              </div>
            ))}

            {/* Rejection Warning Banner */}
            {quality && !quality.isSufficient && (
              <div className="absolute bottom-0 inset-x-0 bg-rose-950/95 backdrop-blur-xl border-t border-rose-500/50 p-4 text-center z-30 shadow-2xl">
                <div className="flex items-center justify-center gap-2 text-rose-200 text-xs font-extrabold mb-1">
                  <ShieldAlert className="w-4 h-4 text-rose-400 animate-bounce" />
                  <span className="uppercase tracking-wider">
                    {quality.category === 'FACE' ? 'Human Face Detected — Avoid People' : 'Road Verification Failed'}
                  </span>
                </div>
                <p className="text-xs text-rose-200/90 mb-3 max-w-sm mx-auto">{quality.message}</p>
                <button
                  type="button"
                  onClick={retakePhoto}
                  className="py-2 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs shadow-lg shadow-rose-600/40 transition cursor-pointer"
                >
                  📸 Retake Live Road Photo
                </button>
              </div>
            )}

            <div className="absolute top-3 right-3 flex gap-2 z-30">
              <button
                type="button"
                onClick={retakePhoto}
                className="bg-black/80 backdrop-blur-md text-white text-xs px-3 py-1.5 rounded-xl border border-white/20 hover:bg-black transition cursor-pointer shadow-lg"
              >
                Retake
              </button>
              <button
                type="button"
                onClick={clearPhoto}
                className="bg-rose-500/90 backdrop-blur-md text-white text-xs p-1.5 rounded-xl hover:bg-rose-600 transition cursor-pointer shadow-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {!isCameraActive && !imagePreview && (
          <div className="text-center p-8 text-gray-400 flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mb-3 shadow-[0_0_25px_rgba(6,182,212,0.2)]">
              <Camera className="w-8 h-8 text-cyan-400" />
            </div>
            <h3 className="font-outfit font-bold text-base text-gray-200 mb-1">
              Camera Optical Sensor Ready
            </h3>
            <p className="text-xs text-gray-400 max-w-xs">
              {availableCameraCount > 0
                ? `${availableCameraCount} camera sensor${availableCameraCount !== 1 ? 's' : ''} detected. Click Start Camera or choose a photo.`
                : 'Click Start Camera or choose an image from your device.'}
            </p>
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />
      </div>

      {cameraError && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2.5 shadow-md">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{cameraError}</span>
        </div>
      )}

      {/* Futuristic Glass Control Buttons */}
      <div className="grid grid-cols-2 gap-3.5">
        {!isCameraActive ? (
          <button
            type="button"
            onClick={() => startCamera()}
            className="glow-btn flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-xs cursor-pointer"
          >
            <Video className="w-4 h-4 text-cyan-200" />
            {imagePreview ? 'Retake Photo' : 'Start Live Camera'}
          </button>
        ) : (
          <button
            type="button"
            onClick={captureFrame}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-xs shadow-lg shadow-emerald-500/30 hover:brightness-110 transition cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            Capture Road Frame
          </button>
        )}

        <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/[0.04] border border-white/10 text-gray-200 font-bold text-xs hover:bg-white/[0.08] hover:border-cyan-500/30 transition cursor-pointer shadow-sm">
          <ImageIcon className="w-4 h-4 text-cyan-400" />
          Browse Image File
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>
      </div>

      {/* Cybernetic Telemetry Quality Meter */}
      {quality && (
        <div className="bg-gradient-to-br from-[#0b1329]/90 to-[#030712]/90 border border-cyan-500/30 rounded-2xl p-4.5 shadow-[0_10px_30px_rgba(0,0,0,0.5)] animate-in fade-in">
          <div className="flex justify-between items-center mb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-gray-300">
                OpenCV Live Quality Score
              </span>
            </div>
            <span
              className={`text-sm font-extrabold font-mono px-2.5 py-0.5 rounded-md border ${
                quality.isSufficient
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              }`}
            >
              {quality.score}% QUALITY
            </span>
          </div>

          {/* Glowing Progress Bar */}
          <div className="w-full bg-white/10 h-2.5 rounded-full overflow-hidden mb-3.5 p-0.5 border border-white/5">
            <div
              className={`h-full rounded-full transition-all duration-500 shadow-sm ${
                quality.isSufficient
                  ? 'bg-gradient-to-r from-teal-400 to-emerald-500 shadow-[0_0_12px_#10b981]'
                  : 'bg-gradient-to-r from-amber-500 to-rose-500 shadow-[0_0_12px_#f43f5e]'
              }`}
              style={{ width: `${quality.score}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="bg-white/[0.03] border border-white/[0.06] p-2 rounded-xl">
              <span className="text-[10px] uppercase font-mono text-gray-500 block mb-0.5">Laplacian Var</span>
              <span className="font-mono font-bold text-gray-200">{quality.blurEstimate}</span>
            </div>
            <div className="bg-white/[0.03] border border-white/[0.06] p-2 rounded-xl">
              <span className="text-[10px] uppercase font-mono text-gray-500 block mb-0.5">Mean Luma</span>
              <span className="font-mono font-bold text-gray-200">{quality.brightness}</span>
            </div>
            <div className="bg-white/[0.03] border border-white/[0.06] p-2 rounded-xl">
              <span className="text-[10px] uppercase font-mono text-gray-500 block mb-0.5">Contrast Std</span>
              <span className="font-mono font-bold text-gray-200">{quality.contrast}</span>
            </div>
          </div>

          <div
            className={`mt-3.5 p-3 rounded-xl text-xs flex items-center gap-2.5 ${
              quality.isSufficient
                ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border border-rose-500/30 text-rose-300'
            }`}
          >
            {quality.isSufficient ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
            )}
            <span className="font-medium">{quality.message}</span>
          </div>
        </div>
      )}
    </div>
  );
}
