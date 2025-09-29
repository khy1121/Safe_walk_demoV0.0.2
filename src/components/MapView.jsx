// src/MapView.jsx
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";

/**
 * 카카오맵 로더 (중복 로딩 방지)
 */


// 싱글톤 프라미스: StrictMode 중복 마운트/언마운트에도 안전
let __kakaoLoaderPromise;


function loadKakao(appKey, extraParams = "autoload=false") {
  if (typeof window !== "undefined" && window.kakao?.maps) {
    return new Promise((res) => window.kakao.maps.load(() => res(window.kakao)));
  }
  if (__kakaoLoaderPromise) return __kakaoLoaderPromise;

  __kakaoLoaderPromise = new Promise((resolve, reject) => {
    const tryResolve = () => {
      if (window.kakao?.maps) {
        window.kakao.maps.load(() => resolve(window.kakao));
        return true;
      }
      return false;
    };
    // 혹시 이미 로드 완료 상태라면 즉시 처리
    if (tryResolve()) return;

    // 기존 스크립트가 있다면 재사용 (중복 삽입 방지)
    const existing = document.querySelector('script[data-kakao-loader="1"]');
    if (existing) {
      // 네트워크 느림 대비: 일정 시간 폴링으로 대기
      const t0 = Date.now();
      const timer = setInterval(() => {
        if (tryResolve()) {
          clearInterval(timer);
        } else if (Date.now() - t0 > 20000) { // 20s
          clearInterval(timer);
          reject(new Error("Kakao SDK load timeout (existing script)"));
        }
      }, 100);
      return;
    }

    // 새 스크립트 삽입
    const params = [`appkey=${encodeURIComponent(appKey)}`, extraParams].filter(Boolean).join("&");
    const src = `https://dapi.kakao.com/v2/maps/sdk.js?${params}`;
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.defer = true;
    s.setAttribute("data-kakao-loader", "1");

    // 로드 성공
    s.onload = () => {
      // 일부 환경에서 onload 시점에 window.kakao가 바로 없을 수 있어 폴링로 대기
      const t0 = Date.now();
      const timer = setInterval(() => {
        if (tryResolve()) {
          clearInterval(timer);
        } else if (Date.now() - t0 > 20000) { // 20s
          clearInterval(timer);
          reject(new Error("Kakao SDK load timeout"));
        }
      }, 100);
    };

    // 네트워크/도메인/키 오류
    s.onerror = (e) => {
      reject(new Error("Failed to load Kakao SDK"));
    };

    document.head.appendChild(s);
  });

  return __kakaoLoaderPromise;
}

/**
 * 점수 → 색상 매핑 (요구조건)
 * <=50: 빨강, 50초과~70미만: 주황, >=80: 초록, 나머지(70~79): 노랑
 */
export function colorByScore(score) {
  if (score <= 50) return "#FF3B30"; // red
  if (score < 70) return "#FF9500";  // orange
  if (score >= 80) return "#34C759"; // green
  return "#FFD60A";                  // yellow (70~79)
}

/**
 * MapView
 * props:
 *  - center: { lat: number, lng: number }
 *  - level: number (카카오맵 zoom level, 기본 4~7 적절)
 *  - onReady?: (ctx) => void  // 맵 준비 완료 시 컨텍스트 전달
 *
 * ref로 노출되는 메서드:
 *  - setCenter({lat,lng}, level?)
 *  - addMarker({lat,lng}, options?)
 *  - clearMarkers()
 *  - drawSegments([{ path: [{lat,lng}...], color: string, weight?: number, opacity?: number }])
 *  - clearPolylines()
 */
const MapView = forwardRef(function MapView(
  {
    center = { lat: 37.5665, lng: 126.9780 }, // 서울 시청
    level = 5,
    onReady,
    style, // 외부에서 스타일 전달 가능
  },
  ref
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const polylinesRef = useRef([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
  
    async function init() {
      // 1) 키 읽기 + 공백 제거
      const appKey = import.meta.env.VITE_KAKAO_APP_KEY?.trim();
      console.debug('[KAKAO]', { appKeyLen: (appKey||'').length, origin: window.location.origin });


      // 2) 디버그: 실제 키 문자열/길이 확인
      console.debug('[KAKAO KEY]', JSON.stringify(appKey), 'len=', (appKey || '').length);
  
      if (!appKey) {
        console.error("VITE_KAKAO_APP_KEY가 .env에 설정되어 있지 않습니다.");
        return;
      }
      try {
        // 3) 필요한 라이브러리 함께 요청(services, clusterer 등)
        const kakao = await loadKakao(appKey, "autoload=false&libraries=services,clusterer");
        if (cancelled) return;
  
        const map = new kakao.maps.Map(containerRef.current, {
          center: new kakao.maps.LatLng(center.lat, center.lng),
          level,
        });
        mapRef.current = map;
  
        window.addEventListener("resize", () => {
          if (!mapRef.current) return;
          kakao.maps.event.trigger(mapRef.current, "resize");
        });
  
        setReady(true);
        onReady?.({
          map,
          kakao,
          setCenter: (c, lv) => setCenter(c, lv),
          addMarker: (pos, opt) => addMarker(pos, opt),
          clearMarkers: () => clearMarkers(),
          drawSegments: (segs) => drawSegments(segs),
          clearPolylines: () => clearPolylines(),
        });
      } catch (e) {
        console.error(e);
      }
    }
  
    init();
    return () => {
      cancelled = true;
      clearMarkers();
      clearPolylines();
      mapRef.current = null;
    };
  }, []);

  // ref 메서드 노출
  useImperativeHandle(ref, () => ({
    setCenter: (c, lv) => setCenter(c, lv),
    addMarker: (pos, opt) => addMarker(pos, opt),
    clearMarkers: () => clearMarkers(),
    drawSegments: (segs) => drawSegments(segs),
    clearPolylines: () => clearPolylines(),
    getMap: () => mapRef.current,
  }));

  function setCenter(c, lv) {
    const kakao = window.kakao;
    if (!ready || !mapRef.current || !kakao?.maps) return;
    const latlng = new kakao.maps.LatLng(c.lat, c.lng);
    mapRef.current.setCenter(latlng);
    if (typeof lv === "number") {
      mapRef.current.setLevel(lv);
    }
  }

  function addMarker(pos, options = {}) {
    const kakao = window.kakao;
    if (!ready || !mapRef.current || !kakao?.maps) return null;
    const marker = new kakao.maps.Marker({
      position: new kakao.maps.LatLng(pos.lat, pos.lng),
      map: mapRef.current,
      ...options,
    });
    markersRef.current.push(marker);
    return marker;
  }

  function clearMarkers() {
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];
  }

  function drawSegments(segments) {
    // segments: [{ path: [{lat,lng}...], color, weight?, opacity? }]
    const kakao = window.kakao;
    if (!ready || !mapRef.current || !kakao?.maps) return;
    const lines = segments.map((seg) => {
      const path = seg.path.map((p) => new kakao.maps.LatLng(p.lat, p.lng));
      const poly = new kakao.maps.Polyline({
        map: mapRef.current,
        path,
        strokeWeight: seg.weight ?? 5,
        strokeColor: seg.color ?? "#3366FF",
        strokeOpacity: seg.opacity ?? 0.9,
        strokeStyle: "solid",
      });
      return poly;
    });
    polylinesRef.current.push(...lines);
  }

  function clearPolylines() {
    polylinesRef.current.forEach((l) => l.setMap(null));
    polylinesRef.current = [];
  }

  // 컨테이너 최소 높이 지정(모바일 PWA 대비)
  const containerStyle = {
    width: "100%",
    height: "100%",
    minHeight: "60vh",
    ...style,
  };

  return <div ref={containerRef} style={containerStyle} aria-label="지도" />;
});

export default MapView;
