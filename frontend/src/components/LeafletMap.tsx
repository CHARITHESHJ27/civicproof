'use client';

import React, { useEffect, useState } from 'react';
import { Report } from '@/lib/types';
import 'leaflet/dist/leaflet.css';

interface LeafletMapProps {
  reports: Report[];
  userLat: number;
  userLon: number;
  onSelectReport?: (report: Report) => void;
}

export default function LeafletMap({ reports, userLat, userLon, onSelectReport }: LeafletMapProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [LeafletComponents, setLeafletComponents] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);

    // Dynamically import Leaflet modules client-side to prevent SSR window errors
    Promise.all([
      import('leaflet'),
      import('react-leaflet')
    ]).then(([L, ReactLeaflet]) => {
      // Fix default Leaflet icon paths in Next.js bundler
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      // Create custom SVG markers
      const userIcon = L.divIcon({
        className: 'custom-user-marker',
        html: `
          <div style="
            width: 20px;
            height: 20px;
            border-radius: 50%;
            background: #06b6d4;
            border: 2px solid #ffffff;
            box-shadow: 0 0 15px #06b6d4;
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <div style="width: 6px; height: 6px; border-radius: 50%; background: #030712;"></div>
          </div>
        `,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      const getReportIcon = (severity: string, status: string) => {
        const color =
          status === 'verified'
            ? '#10b981'
            : status === 'resolved'
            ? '#3b82f6'
            : severity === 'CRITICAL'
            ? '#f43f5e'
            : '#f59e0b';

        return L.divIcon({
          className: 'custom-report-marker',
          html: `
            <div style="
              width: 16px;
              height: 16px;
              border-radius: 50%;
              background: ${color};
              border: 2px solid #ffffff;
              box-shadow: 0 0 12px ${color};
              cursor: pointer;
            "></div>
          `,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        });
      };

      setLeafletComponents({
        MapContainer: ReactLeaflet.MapContainer,
        TileLayer: ReactLeaflet.TileLayer,
        Marker: ReactLeaflet.Marker,
        Popup: ReactLeaflet.Popup,
        Circle: ReactLeaflet.Circle,
        userIcon,
        getReportIcon,
        L,
      });
    });
  }, []);

  if (!isMounted || !LeafletComponents) {
    return (
      <div className="w-full h-[380px] rounded-2xl bg-[#050914] border border-white/10 flex flex-col items-center justify-center text-xs text-gray-400 gap-2">
        <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
        <span>Loading Interactive OpenStreetMap Tile Engine...</span>
      </div>
    );
  }

  const { MapContainer, TileLayer, Marker, Popup, Circle, userIcon, getReportIcon } = LeafletComponents;

  return (
    <div className="relative w-full h-[380px] rounded-2xl overflow-hidden border border-cyan-500/30 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
      <MapContainer
        center={[userLat, userLon]}
        zoom={14}
        scrollWheelZoom={false}
        className="w-full h-full z-0"
        style={{ background: '#030712' }}
      >
        {/* Dark CartoDB OpenStreetMap Tiles (Zero Paid API Key Required) */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png"
          subdomains="abcd"
          maxZoom={19}
        />

        {/* 100-Meter Privacy Geohash Radius around Citizen's Location */}
        <Circle
          center={[userLat, userLon]}
          radius={100}
          pathOptions={{
            color: '#06b6d4',
            fillColor: '#06b6d4',
            fillOpacity: 0.12,
            weight: 1.5,
            dashArray: '4, 6',
          }}
        />

        {/* Citizen's Real Location Marker */}
        <Marker position={[userLat, userLon]} icon={userIcon}>
          <Popup className="custom-leaflet-popup">
            <div className="p-1 text-xs">
              <span className="font-bold text-cyan-400 block mb-0.5">Your Real Geohash Zone</span>
              <p className="text-gray-300 text-[11px]">
                Latitude: {userLat.toFixed(5)}° N<br />
                Longitude: {userLon.toFixed(5)}° E<br />
                <span className="text-cyan-300 font-mono text-[10px]">~100m Privacy Protected</span>
              </p>
            </div>
          </Popup>
        </Marker>

        {/* Real Active Report Markers */}
        {reports.map((report) => {
          const lat = report.location?.public_latitude || report.location?.exact_latitude;
          const lon = report.location?.public_longitude || report.location?.exact_longitude;
          if (lat === undefined || lon === undefined) return null;

          const icon = getReportIcon(report.severity, report.status);

          return (
            <Marker
              key={report.id}
              position={[lat, lon]}
              icon={icon}
              eventHandlers={{
                click: () => onSelectReport?.(report),
              }}
            >
              <Popup className="custom-leaflet-popup">
                <div className="p-1.5 text-xs flex flex-col gap-1 max-w-[200px]">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-cyan-400">{report.report_code}</span>
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10 text-gray-200">
                      {report.status}
                    </span>
                  </div>
                  <p className="font-semibold text-gray-100 text-[11px] leading-tight">{report.title}</p>
                  <div className="flex items-center justify-between text-[10px] text-gray-400 pt-1 border-t border-white/10">
                    <span>Evidence: {report.evidence_score}%</span>
                    <span className="font-bold text-amber-400">{report.severity || 'MEDIUM'}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* High-Tech Map Overlay Legend */}
      <div className="absolute top-3 right-3 z-10 bg-[#030712]/85 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2 text-[11px] flex items-center gap-3 text-gray-300 shadow-xl pointer-events-auto">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping inline-block" />
          You (~100m Geohash)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
          Verified ({reports.filter((r) => r.status === 'verified').length})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
          Pending ({reports.filter((r) => r.status === 'pending_review').length})
        </span>
      </div>
    </div>
  );
}
