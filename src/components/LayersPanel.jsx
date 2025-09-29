// src/components/LayersPanel.jsx
import { useEffect, useRef, useState } from "react";

/**
 * props:
 *  - kakao: window.kakao (MapView onReady에서 전달)
 *  - map: kakao.maps.Map
 *  - cctvPoints?: [{lat,lng}]
 *  - crimeZones?: [{ center:{lat,lng}, radius:number(m), level: number(0~1) }]
 *     level이 높을수록 진한 붉은색으로 표시
 */
export default function LayersPanel({
  kakao,
  map,
  cctvPoints = [],
  crimeZones = [],
}) {
  const [showCCTV, setShowCCTV] = useState(false);
  const [showCrime, setShowCrime] = useState(false);

  const cctvMarkersRef = useRef([]);
  const crimeCirclesRef = useRef([]);

  // CCTV 토글 효과
  useEffect(() => {
    if (!kakao?.maps || !map) return;

    // 정리 함수
    const clearCCTV = () => {
      cctvMarkersRef.current.forEach((m) => m.setMap(null));
      cctvMarkersRef.current = [];
    };

    if (!showCCTV) {
      clearCCTV();
      return;
    }

    // 표시
    const markers = cctvPoints.map((p) => {
      return new kakao.maps.Marker({
        map,
        position: new kakao.maps.LatLng(p.lat, p.lng),
        // 기본 마커 사용(커스텀 아이콘 필요시 image 옵션 사용)
      });
    });

    cctvMarkersRef.current = markers;

    return () => clearCCTV();
  }, [showCCTV, kakao, map, cctvPoints]);

  // 범죄밀도 토글 효과 (투명 원 겹치기)
  useEffect(() => {
    if (!kakao?.maps || !map) return;

    const clearCrime = () => {
      crimeCirclesRef.current.forEach((c) => c.setMap(null));
      crimeCirclesRef.current = [];
    };

    if (!showCrime) {
      clearCrime();
      return;
    }

    const circles = crimeZones.map((z) => {
      const lvl = clamp(z.level ?? 0, 0, 1);
      const col = lerpColor({ r: 255, g: 59, b: 48 }, { r: 255, g: 149, b: 0 }, 1 - lvl); // 빨강~주황
      const stroke = `rgba(${col.r},${col.g},${col.b},0.9)`;
      const fill = `rgba(${col.r},${col.g},${col.b},0.25)`;

      return new kakao.maps.Circle({
        map,
        center: new kakao.maps.LatLng(z.center.lat, z.center.lng),
        radius: z.radius ?? 120,
        strokeWeight: 2,
        strokeColor: stroke,
        strokeOpacity: 0.9,
        strokeStyle: "solid",
        fillColor: fill,
        fillOpacity: 0.5,
      });
    });

    crimeCirclesRef.current = circles;

    return () => clearCrime();
  }, [showCrime, kakao, map, crimeZones]);

  return (
    <div style={{ padding: 12, borderTop: "1px solid #f0f0f0" }}>
      <h4 style={{ margin: "0 0 8px 0" }}>데이터 레이어</h4>
      <div style={{ display: "grid", gap: 8, fontSize: 14 }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={showCCTV}
            onChange={(e) => setShowCCTV(e.target.checked)}
          />
          CCTV 위치 표시
          <span style={{ color: "#888", fontSize: 12 }}>
            (점수 반영 여부와 무관, 시각화만)
          </span>
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input
            type="checkbox"
            checked={showCrime}
            onChange={(e) => setShowCrime(e.target.checked)}
          />
          범죄 밀도(오버레이)
        </label>

        <div style={{ fontSize: 12, color: "#666" }}>
          * 데이터는 통계 기반의 참고 지표이며 실시간 사건을 의미하지 않습니다.
        </div>
      </div>
    </div>
  );
}

// helpers
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function lerp(a, b, t) {
  return a + (b - a) * t;
}
function lerpColor(c1, c2, t) {
  return {
    r: Math.round(lerp(c1.r, c2.r, t)),
    g: Math.round(lerp(c1.g, c2.g, t)),
    b: Math.round(lerp(c1.b, c2.b, t)),
  };
}
