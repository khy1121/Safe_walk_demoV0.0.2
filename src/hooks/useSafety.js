// src/hooks/useSafety.js
import { useMemo } from "react";
import { colorByScore } from "../components/MapView.jsx";

/**
 * 거리 계산 (하버사인, meter)
 */
function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * 경로를 목표 길이(예: 40m) 단위로 세그먼트 분할
 * coords: [{lat,lng}...]
 */
function sliceByDistance(coords, targetLen = 40) {
  if (!Array.isArray(coords) || coords.length < 2) return [];

  let acc = 0;
  let segStartIdx = 0;
  const segs = [];

  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const cur = coords[i];
    const d = haversineMeters(prev, cur);
    acc += d;

    // 세그먼트 생성 시점
    if (acc >= targetLen) {
      const path = coords.slice(segStartIdx, i + 1);
      segs.push(makeSeg(path));
      segStartIdx = i;
      acc = 0;
    }
  }

  // 마지막 잔여 구간
  if (segStartIdx < coords.length - 1) {
    const path = coords.slice(segStartIdx);
    if (path.length >= 2) {
      segs.push(makeSeg(path));
    }
  }
  return segs;
}

/**
 * 세그먼트 한 개 만들기: 중심점/길이 포함
 */
function makeSeg(path) {
  let len = 0;
  for (let i = 1; i < path.length; i++) {
    len += haversineMeters(path[i - 1], path[i]);
  }
  const center = path[Math.floor(path.length / 2)];
  return { path, center, lengthM: len };
}

/**
 * CCTV 최근접 거리(m) + 반경 내 개수
 */
function cctvStats(center, cctvPoints, densityRadius = 150) {
  if (!Array.isArray(cctvPoints) || cctvPoints.length === 0) {
    return { nearestM: Infinity, countInRadius: 0 };
  }
  let nearest = Infinity;
  let count = 0;
  for (const p of cctvPoints) {
    const d = haversineMeters(center, p);
    if (d < nearest) nearest = d;
    if (d <= densityRadius) count++;
  }
  return { nearestM: nearest, countInRadius: count };
}

/**
 * clamp helper
 */
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * 기본 점수 산식(0~100)
 * - base: 70
 * - 범죄지수 z(0~1) → -40*z
 * - CCTV 근접: d<=200m 이내 선형 보너스 최대 +20
 * - CCTV 밀도: 150m 반경 k개, k>=6 일 때 +10 (선형)
 */
function calcScore(center, crimeZFn, cctvPoints) {
  const base = 70;

  const z = clamp(Number(crimeZFn?.(center.lat, center.lng) ?? 0), 0, 1);
  const crimePenalty = 40 * z;

  const { nearestM, countInRadius } = cctvStats(center, cctvPoints);
  const proximityT = clamp((200 - nearestM) / 200, 0, 1);
  const proximityBonus = 20 * proximityT;

  const densityT = clamp((countInRadius) / 6, 0, 1);
  const densityBonus = 10 * densityT;

  const score = clamp(base - crimePenalty + proximityBonus + densityBonus, 0, 100);
  return score;
}

/**
 * useSafety 훅
 * options:
 *  - cctvPoints?: [{lat,lng}, ...]
 *  - crimeZFn?: (lat,lng) => number(0~1)  // 없으면 0으로 간주
 *  - targetSegLen?: number (meter, 기본 40)
 */
export default function useSafety(options = {}) {
  const {
    cctvPoints = [],
    crimeZFn = () => 0,
    targetSegLen = 40,
  } = options;

  // 메모이제이션된 API
  const api = useMemo(() => {
    /**
     * coords → 세그먼트 채점 → 색상 매핑
     * 반환: [{ path:[{lat,lng}...], score:number, color:string }]
     */
    function scoreSegments(coords) {
      const segs = sliceByDistance(coords, targetSegLen);
      return segs.map((seg) => {
        const score = calcScore(seg.center, crimeZFn, cctvPoints);
        const color = colorByScore(score);
        return { ...seg, score, color };
      });
    }

    /**
     * 점수 구간 라벨(선택)
     */
    function labelByScore(score) {
      if (score <= 50) return "위험";
      if (score < 70) return "조심";
      if (score >= 80) return "안전";
      return "주의"; // 70~79
    }

    return { scoreSegments, labelByScore };
  }, [cctvPoints, crimeZFn, targetSegLen]);

  return api;
}
