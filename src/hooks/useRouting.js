// src/hooks/useRouting.js
import { useCallback, useRef, useState } from "react";

/**
 * useRouting
 * - OSRM HTTP API를 호출해 경로를 받아오는 훅
 * - 외부 디코더 없이 geometries=geojson 으로 좌표를 반환
 *
 * getRoute({ points, profile, overview? })
 *   - points: [{lat, lng}, ...]  (최소 2개: 출발, 도착)
 *   - profile: 'driving' | 'foot' | 'bike' 등 (서버가 지원해야 함)
 *   - overview: 'full' | 'simplified' | 'false' (기본 full)
 * 반환: { coords:[{lat,lng}...], distance:number(m), duration:number(s), raw:any }
 *
 * ⚠️ 기본 OSRM_BASE:
 *   - VITE_OSRM_BASE 가 없으면 router.project-osrm.org 를 사용(자동차만 지원).
 *   - 도보(foot) 경로는 반드시 직접 OSRM 서버(foot 프로파일)나 다른 API를 사용하세요.
 */
export default function useRouting() {
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const abortRef = useRef(null);

  const OSRM_BASE =
    import.meta.env.VITE_OSRM_BASE?.replace(/\/+$/, "") ||
    "https://router.project-osrm.org"; // driving 전용 데모

  /**
   * 좌표 유효성 검사
   */
  function isValidPoint(p) {
    return (
      p &&
      typeof p.lat === "number" &&
      typeof p.lng === "number" &&
      isFinite(p.lat) &&
      isFinite(p.lng) &&
      p.lat >= -90 &&
      p.lat <= 90 &&
      p.lng >= -180 &&
      p.lng <= 180
    );
  }

  /**
   * [lng,lat] 세미콜론 연결 문자열
   */
  function toCoordString(points) {
    return points.map((p) => `${p.lng},${p.lat}`).join(";");
  }

  /**
   * Route fetcher
   */
  const getRoute = useCallback(
    async ({
      points,
      profile = "driving",
      overview = "full",
      // 추가 옵션이 필요하면 여기에 더 받기: steps, annotations 등
    }) => {
      setErr(null);

      // 이전 요청 중단
      if (abortRef.current) {
        try {
          abortRef.current.abort();
        } catch {}
      }
      const controller = new AbortController();
      abortRef.current = controller;

      // 검증
      if (!Array.isArray(points) || points.length < 2) {
        const e = new Error("points에는 최소 2개의 좌표(출발,도착)가 필요합니다.");
        setErr(e);
        throw e;
      }
      for (const p of points) {
        if (!isValidPoint(p)) {
          const e = new Error("좌표 형식 오류: {lat:number, lng:number} 이어야 합니다.");
          setErr(e);
          throw e;
        }
      }

      // 경고: 데모 서버는 driving만 지원
      if (OSRM_BASE.includes("router.project-osrm.org") && profile !== "driving") {
        console.warn(
          "[useRouting] 주의: OSRM 데모 서버는 driving만 지원합니다. foot/bike는 자체 서버가 필요합니다."
        );
      }

      const coordsStr = toCoordString(points);
      const url =
        `${OSRM_BASE}/route/v1/${encodeURIComponent(profile)}/` +
        `${encodeURIComponent(coordsStr)}?overview=${encodeURIComponent(overview)}` +
        `&geometries=geojson`; // 디코더 없이 사용

      setLoading(true);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          const e = new Error(`OSRM 요청 실패(${res.status}): ${txt || res.statusText}`);
          setErr(e);
          throw e;
        }
        const json = await res.json();

        if (!json.routes?.length) {
          const e = new Error("경로를 찾지 못했습니다.");
          setErr(e);
          throw e;
        }

        const best = json.routes[0];
        // best.geometry.coordinates: [[lng,lat], ...]
        const coords =
          best.geometry?.coordinates?.map(([lng, lat]) => ({ lat, lng })) ?? [];

        const data = {
          coords,
          distance: best.distance ?? 0,
          duration: best.duration ?? 0,
          raw: json,
        };

        setLoading(false);
        return data;
      } catch (e) {
        if (e.name === "AbortError") {
          // 중단된 경우 로딩만 false로
          setLoading(false);
          throw e;
        }
        setLoading(false);
        setErr(e);
        throw e;
      }
    },
    [OSRM_BASE]
  );

  return { getRoute, loading, error: err };
}
