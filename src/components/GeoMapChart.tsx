import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup
} from 'react-simple-maps';
import { ProvinceGeoData } from '../data/geoTalentData';

// Local asset — raw.githubusercontent.com sering diblokir/lambat di Indonesia,
// yang bikin peta tampil kosong tanpa pesan error. File di-serve dari /assets.
const geoUrl = '/assets/geo/indonesia-provinces.json';

interface MapChartProps {
  mapData: Record<string, ProvinceGeoData>;
  onSelectRegion: (provinceId: string) => void;
  selectedRegionId: string | null;
}

const MapChart: React.FC<MapChartProps> = ({ mapData, onSelectRegion, selectedRegionId }) => {
  const [geoData, setGeoData] = useState<any>(null);
  const [geoError, setGeoError] = useState(false);
  const [hovered, setHovered] = useState<string | null>(null);

  const loadGeo = useCallback(async () => {
    setGeoError(false);
    try {
      const res = await fetch(geoUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json || !Array.isArray(json.features) || json.features.length === 0) {
        throw new Error('GeoJSON kosong');
      }
      setGeoData(json);
    } catch {
      setGeoError(true);
    }
  }, []);

  useEffect(() => {
    loadGeo();
  }, [loadGeo]);

  const selectedProvince = selectedRegionId ? mapData[selectedRegionId] : null;
  const mapCenter = selectedProvince
    ? [selectedProvince.coordinates[0], selectedProvince.coordinates[1]]
    : [118, -2];
  const mapZoom = selectedProvince ? 4.2 : 1;

  const countFor = (provinceId: string) =>
    mapData[provinceId]?.cities.reduce((n, c) => n + c.creators.length, 0) ?? 0;

  if (geoError) {
    return (
      <div className="w-full h-[400px] sm:h-[460px] bg-kiri-dark-950 rounded-2xl overflow-hidden flex flex-col items-center justify-center gap-3 relative border border-red-500/30 text-center px-6">
        <p className="text-white font-bold text-sm">Gagal memuat data peta</p>
        <p className="text-xs text-gray-400 max-w-xs">
          File peta provinsi tidak bisa diakses. Coba muat ulang.
        </p>
        <button
          onClick={loadGeo}
          className="px-4 py-2 rounded-lg bg-kiri-gold-500 text-kiri-dark-950 text-xs font-bold hover:brightness-110 transition"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  if (!geoData) {
    return (
      <div className="w-full h-[400px] sm:h-[460px] bg-kiri-dark-950 rounded-2xl overflow-hidden flex items-center justify-center relative border border-kiri-gold-500/20">
        <div className="flex items-center gap-2 text-xs text-kiri-gold-300">
          <span className="w-2.5 h-2.5 rounded-full bg-kiri-gold-400 animate-pulse" />
          <span>Memuat peta Nusantara…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-[400px] sm:h-[460px] bg-kiri-dark-950 rounded-2xl overflow-hidden flex items-center justify-center relative border border-kiri-gold-500/20 shadow-inner">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{
          scale: 1050,
          center: [118, -2] // Base center over Indonesia
        }}
        width={800}
        height={400}
        style={{
          width: '100%',
          height: '100%'
        }}
      >
        <ZoomableGroup
          zoom={mapZoom}
          center={mapCenter as [number, number]}
          filterZoomEvent={(e: any) => {
            if (e && (e.type === 'wheel' || e.type === 'mousewheel')) return false;
            return true;
          }}
          minZoom={1}
          maxZoom={6}
          style={{ transition: 'transform 800ms ease-in-out' }}
        >
          <Geographies geography={geoData}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const provinceId = (geo.properties as any)?.Propinsi ?? '';
                const isHighlight = Object.keys(mapData).includes(provinceId);
                const isSelected = selectedRegionId === provinceId;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    onClick={() => {
                      if (isHighlight) {
                        onSelectRegion(provinceId);
                      }
                    }}
                    onMouseEnter={() => setHovered(provinceId)}
                    onMouseLeave={() => setHovered(null)}
                    fill={isSelected ? '#D8AE5A' : isHighlight ? '#F5B041' : '#162E25'}
                    stroke="#001710"
                    strokeWidth={0.7}
                    style={{
                      outline: 'none',
                      cursor: isHighlight ? 'pointer' : 'default',
                      transition: 'fill 300ms ease'
                    }}
                    className={isHighlight ? 'hover:brightness-125' : ''}
                  />
                );
              })
            }
          </Geographies>
        </ZoomableGroup>
      </ComposableMap>

      {/* Tooltip provinsi yang di-hover */}
      {hovered && (
        <div className="absolute top-3 right-3 bg-black/85 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/20 text-white text-[11px] pointer-events-none">
          <span className="font-semibold">
            {mapData[hovered]?.name ||
              hovered.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase())}
          </span>
          {countFor(hovered) > 0 && (
            <span className="text-kiri-gold-300"> · {countFor(hovered)} kreator</span>
          )}
        </div>
      )}
    </div>
  );
};

export default memo(MapChart);
