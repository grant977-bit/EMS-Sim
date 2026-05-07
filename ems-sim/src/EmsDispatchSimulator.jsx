import React, { useState, useEffect, useRef } from 'react';
import {
  Plane, Radio, Fuel, Users, AlertTriangle, CheckCircle2, XCircle,
  Clock, MapPin, Heart, Wind, Cloud, Activity, Power, RotateCcw,
  ChevronRight, Zap, AlertCircle, TrendingUp, FileText, ClipboardList,
  Hospital, ArrowRightLeft
} from 'lucide-react';

// ─────────────────────────────────────────────────────────────────────────────
// DATA: Airport pool within ~230 NM of KGJT (distances are approximate —
// always verify against ForeFlight / actual flight plan before launch)
// ─────────────────────────────────────────────────────────────────────────────
const AIRPORTS = [
  { icao: 'KRIL', name: 'Rifle Garfield County', dist: 49, rwy: 7000, city: 'Rifle, CO', lat: 39.5263, lon: -107.7268 },
  { icao: 'KMTJ', name: 'Montrose Regional', dist: 54, rwy: 10000, city: 'Montrose, CO', lat: 38.5098, lon: -107.8941 },
  { icao: 'KCNY', name: 'Canyonlands Regional', dist: 62, rwy: 7100, city: 'Moab, UT', lat: 38.7551, lon: -109.7549 },
  { icao: 'KVEL', name: 'Vernal Regional', dist: 91, rwy: 7000, city: 'Vernal, UT', lat: 40.4400, lon: -109.5099 },
  { icao: 'KCEZ', name: 'Cortez Municipal', dist: 109, rwy: 7205, city: 'Cortez, CO', lat: 37.3030, lon: -108.6281 },
  { icao: 'KHDN', name: 'Yampa Valley Regional', dist: 112, rwy: 10000, city: 'Hayden, CO', lat: 40.4812, lon: -107.2176 },
  { icao: 'KDWX', name: 'Dixon Airport', dist: 124, rwy: 6340, city: 'Dixon, WY', lat: 41.0270, lon: -107.4980 },
  { icao: 'KFMN', name: 'Four Corners Regional', dist: 127, rwy: 6501, city: 'Farmington, NM', lat: 36.7411, lon: -108.2300 },
  { icao: 'KDRO', name: 'Durango–La Plata County', dist: 141, rwy: 9201, city: 'Durango, CO', lat: 37.1515, lon: -107.7538 },
  { icao: 'KPUC', name: 'Carbon County Regional', dist: 145, rwy: 8316, city: 'Price, UT', lat: 39.6139, lon: -110.7508 },
  { icao: 'KRKS', name: 'Rock Springs–Sweetwater', dist: 157, rwy: 10000, city: 'Rock Springs, WY', lat: 41.5942, lon: -109.0651 },
  { icao: 'KBDG', name: 'Blanding Municipal', dist: 168, rwy: 5781, city: 'Blanding, UT', lat: 37.5833, lon: -109.4833 },
  { icao: 'KEVW', name: 'Evanston–Uinta County', dist: 195, rwy: 7300, city: 'Evanston, WY', lat: 41.2748, lon: -111.0347 },
  { icao: 'KPVU', name: 'Provo Municipal', dist: 198, rwy: 8599, city: 'Provo, UT', lat: 40.2192, lon: -111.7227 },
];

const TRANSFER_FACILITIES = [
  { icao: 'KSLC', name: 'Univ. of Utah Hospital', region: 'Salt Lake', distFromGJT: 188 },
  { icao: 'U42', name: 'Intermountain Medical Ctr', region: 'Salt Lake', distFromGJT: 178 },
  { icao: 'KAPA', name: 'Sky Ridge / Swedish', region: 'Denver', distFromGJT: 192 },
  { icao: 'KBJC', name: 'St. Anthony Hospital', region: 'Denver', distFromGJT: 197 },
];

const PATIENT_CONDITIONS = [
  { cond: 'Acute MI – cath lab transfer needed', tier: 'critical' },
  { cond: 'Suspected stroke, GCS 13', tier: 'critical' },
  { cond: 'Polytrauma from MVC, stable', tier: 'urgent' },
  { cond: 'GI bleed with active hypotension', tier: 'critical' },
  { cond: 'Acute pancreatitis, deteriorating', tier: 'urgent' },
  { cond: 'Diabetic ketoacidosis, AMS', tier: 'urgent' },
  { cond: 'Complex orthopedic fracture', tier: 'routine' },
  { cond: 'Post-seizure, unstable airway', tier: 'critical' },
  { cond: 'Septic shock, on pressors', tier: 'critical' },
  { cond: 'Pediatric respiratory distress', tier: 'critical' },
  { cond: 'Burn patient, 25% TBSA', tier: 'critical' },
  { cond: 'Head trauma, GCS 11', tier: 'critical' },
];

const DECLINE_REASONS = [
  'Weather below minimums',
  'No longer medically necessary',
  'Ground unit transported patient',
  'Crew duty/fatigue',
  'Aircraft unserviceable',
  'Patient weight/fuel limits exceeded',
  'Other',
];

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const fmtTime = (d) => d.toTimeString().slice(0, 5);
const fmtClock = (d) =>
  `${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
const lbToKg = (lb) => Math.round(lb / 2.205);

// Simulated METAR — used as fallback when live fetch fails
const simulatedMETAR = (icao) => {
  const wind = rand(0, 36) * 10;
  const spd = rand(3, 18);
  const vis = pick([10, 10, 10, 8, 6]);
  const sky = pick(['CLR', 'FEW050', 'SCT080', 'BKN100', 'CLR']);
  const t = rand(15, 32);
  const dp = t - rand(5, 18);
  const alt = (29.85 + Math.random() * 0.35).toFixed(2);
  return `${icao} ${String(wind).padStart(3, '0')}${String(spd).padStart(2, '0')}KT ${vis}SM ${sky} ${t}/${dp} A${alt.replace('.', '')}`;
};

// Haversine distance in nautical miles
const haversineNM = (lat1, lon1, lat2, lon2) => {
  const R = 3440.07; // earth radius in NM
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

// Live METAR fetcher with nearest-station fallback
// Returns { raw, source: 'live' | 'nearest' | 'simulated', station, distance? }
const fetchMETAR = async (airport) => {
  // Step 1: try the airport's own ICAO
  try {
    const url = `https://aviationweather.gov/api/data/metar?ids=${airport.icao}&format=raw&hours=2`;
    const res = await fetch(url);
    if (res.ok) {
      const text = (await res.text()).trim();
      if (text && text.length > 10) {
        const raw = text.split('\n')[0].trim();
        return { raw, source: 'live', station: airport.icao };
      }
    }
  } catch (err) {
    // fall through to nearest-station search
  }

  // Step 2: search for nearest reporting station via bounding box
  if (airport.lat != null && airport.lon != null) {
    try {
      const pad = 1.0; // ~60 NM box
      const bbox = [
        airport.lat - pad, airport.lon - pad,
        airport.lat + pad, airport.lon + pad,
      ].join(',');
      const url = `https://aviationweather.gov/api/data/metar?bbox=${bbox}&format=json&hours=2`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          // Compute distance for each, sort ascending
          const ranked = data
            .filter((m) => m.lat != null && m.lon != null && m.rawOb)
            .map((m) => ({
              ...m,
              _dist: haversineNM(airport.lat, airport.lon, m.lat, m.lon),
            }))
            .filter((m) => m.icaoId !== airport.icao)
            .sort((a, b) => a._dist - b._dist);
          if (ranked.length > 0) {
            const n = ranked[0];
            return {
              raw: n.rawOb,
              source: 'nearest',
              station: n.icaoId,
              distance: Math.round(n._dist),
            };
          }
        }
      }
    } catch (err) {
      // fall through
    }
  }

  // Step 3: simulated fallback
  return { raw: simulatedMETAR(airport.icao), source: 'simulated', station: airport.icao };
};

// Live TAF fetcher — Aviation Weather Center (FAA) public API
// KGJT base reference
const KGJT = { icao: 'KGJT', name: 'Grand Junction Regional', lat: 39.1224, lon: -108.5267 };

// Major medical centers for interfacility transfers
const MED_CENTERS = [
  { icao: 'KSLC', name: 'Univ. of Utah Hospital', region: 'Salt Lake', lat: 40.7884, lon: -111.9778, distFromGJT: 188 },
  { icao: 'U42', name: 'Intermountain Medical', region: 'Salt Lake', lat: 40.6190, lon: -111.9930, distFromGJT: 178 },
  { icao: 'KAPA', name: 'Sky Ridge / Swedish', region: 'Denver', lat: 39.5701, lon: -104.8497, distFromGJT: 192 },
  { icao: 'KBJC', name: 'St. Anthony / Good Sam.', region: 'Denver', lat: 39.9088, lon: -105.1172, distFromGJT: 197 },
  { icao: 'KCPR', name: 'Wyoming Medical Center', region: 'Casper', lat: 42.9080, lon: -106.4644, distFromGJT: 245 },
];

// MMOPA-style FRAT scoring config
// HAA FRAT structure per FAA AC 135-14B Appendix A (Sample Risk Analysis Tools).
// Med-Trans and other GMR-family operators build their internal FRATs against
// this AC + 14 CFR §135.617. The four categories below mirror the AC's required
// risk factors: Pilot/Crew, Weather, Aircraft, and Mission/Environment.
const FRAT_FIELDS = {
  pilot: {
    title: 'Pilot & Crew',
    items: [
      { id: 'hoursInType', type: 'tier', label: 'Hours in type',
        tiers: [[100, 10], [300, 5], [500, 2], [Infinity, 0]], default: 200, suffix: 'hrs' },
      { id: 'hours90', type: 'tier', label: 'Hours flown in last 90 days',
        tiers: [[10, 10], [20, 5], [30, 2], [Infinity, 0]], default: 10, suffix: 'hrs' },
      { id: 'monthsTraining', type: 'tier', label: 'Months since last recurrent training',
        tiers: [[6, 0], [12, 3], [18, 5], [Infinity, 10]], default: 1, suffix: 'mo' },
      { id: 'hoursAwake', type: 'tier', label: 'Hours since wake-up (PIC)',
        tiers: [[8, 0], [12, 2], [14, 5], [Infinity, 10]], default: 4, suffix: 'hrs' },
      { id: 'tiredIll', type: 'toggle', label: 'Crew member tired, ill, or under significant stress?', whenYes: 10 },
      { id: 'pressure', type: 'toggle', label: 'Undue external pressure to complete the flight?', whenYes: 5 },
      { id: 'unfamCrew', type: 'toggle', label: 'Crew has not flown together recently?', whenYes: 3 },
      { id: 'cfiiAtp', type: 'toggle', label: 'PIC is CFII or ATP rated?', whenYes: -2 },
      { id: 'secondPilot', type: 'toggle', label: 'Second IFR-qualified pilot in seat?', whenYes: -3 },
    ],
  },
  weather: {
    title: 'Weather',
    items: [
      { id: 'depCeilVis', type: 'toggle', label: 'Departure ceiling & vis exceed 1,000\u2032 / 3 SM?', whenNo: 5 },
      { id: 'wxReporting', type: 'toggle', label: 'Approved weather reporting at destination?', whenNo: 5 },
      { id: 'destCeilVis', type: 'toggle', label: 'Destination ceiling & vis exceed 1,000\u2032 / 3 SM?', whenNo: 5 },
      { id: 'approach', type: 'cycle', label: 'Approach type at destination',
        options: [['Precision', 0], ['Non-Precision', 2], ['Visual', 0], ['Circling', 3]], default: 0 },
      { id: 'altSelected', type: 'toggle', label: 'Alternate airport selected & briefed?', whenNo: 5 },
      { id: 'altMarginal', type: 'toggle', label: 'Marginal weather at alternate?', whenYes: 5 },
      { id: 'icing', type: 'toggle', label: 'Moderate or severe icing reported / forecast?', whenYes: 10 },
      { id: 'thunderstorms', type: 'toggle', label: 'Thunderstorms, heavy precip, or severe turbulence?', whenYes: 10 },
      { id: 'highWinds', type: 'toggle', label: 'Surface winds > 30 kt or crosswind > 15 kt?', whenYes: 5 },
      { id: 'imcEnroute', type: 'toggle', label: 'Forecast IMC or marginal VFR enroute (VFR ops)?', whenYes: 5 },
      { id: 'winterOps', type: 'toggle', label: 'Winter operations — contaminated runway?', whenYes: 5 },
      { id: 'smokeHaze', type: 'toggle', label: 'Smoke, haze, or active wildfire along route?', whenYes: 3 },
      { id: 'nightOps', type: 'toggle', label: 'Night operating segments?', whenYes: 3 },
    ],
  },
  aircraft: {
    title: 'Aircraft',
    items: [
      { id: 'firstAfterMx', type: 'toggle', label: 'First flight after maintenance?', whenYes: 3 },
      { id: 'after15Days', type: 'toggle', label: 'First flight after 15+ days non-use or outside storage?', whenYes: 3 },
      { id: 'newAvionics', type: 'toggle', label: 'Less than 25 hours with newly-installed avionics?', whenYes: 3 },
      { id: 'mxDiscrep', type: 'toggle', label: 'Known maintenance discrepancies (open MEL items)?', whenYes: 5 },
      { id: 'noAutopilot', type: 'toggle', label: 'Inoperative or no autopilot for IFR flight?', whenYes: 5 },
      { id: 'tawsInop', type: 'toggle', label: 'Inoperative TAWS / EGPWS / radar altimeter?', whenYes: 5 },
      { id: 'overdueAnnual', type: 'toggle', label: 'More than 6 months since annual / 100-hr inspection?', whenYes: 2 },
    ],
  },
  mission: {
    title: 'Mission & Environment',
    items: [
      { id: 'highTerrain', type: 'toggle', label: 'High terrain along route or near destination?', whenYes: 3 },
      { id: 'highDA', type: 'toggle', label: 'High density altitude with max-weight takeoff?', whenYes: 3 },
      { id: 'shortRwy', type: 'toggle', label: 'Runway length less than 1.5\u00d7 accelerate-stop?', whenYes: 5 },
      { id: 'unfamAirport', type: 'toggle', label: 'Uncontrolled and/or unfamiliar airport?', whenYes: 3 },
      { id: 'helishopping', type: 'toggle', label: 'Mission previously declined by another operator?', whenYes: 10 },
      { id: 'lowReserve', type: 'toggle', label: 'Projected reserve fuel below 1 hour?', whenYes: 5 },
      { id: 'patientPressure', type: 'toggle', label: 'Patient acuity creating crew time pressure?', whenYes: 3 },
    ],
  },
};

// Computes total FRAT score from a state object { fieldId: value }
const calcFRAT = (data) => {
  let total = 0;
  const breakdown = {};
  for (const section of Object.keys(FRAT_FIELDS)) {
    breakdown[section] = 0;
    for (const item of FRAT_FIELDS[section].items) {
      const v = data[item.id];
      let pts = 0;
      if (item.type === 'toggle') {
        if (v === true && item.whenYes != null) pts = item.whenYes;
        if (v === false && item.whenNo != null) pts = item.whenNo;
        if (v === undefined && item.whenNo != null) pts = item.whenNo;
      } else if (item.type === 'tier') {
        const num = typeof v === 'number' ? v : item.default;
        for (const [threshold, points] of item.tiers) {
          if (num < threshold) { pts = points; break; }
        }
      } else if (item.type === 'cycle') {
        const idx = typeof v === 'number' ? v : (item.default ?? 0);
        pts = item.options[idx]?.[1] ?? 0;
      }
      total += pts;
      breakdown[section] += pts;
    }
  }
  return { total, breakdown };
};

// AC 135-14B-aligned thresholds. HAA programs typically have three tiers
// with PIC-only authority below the lower threshold, supervisor concurrence
// in the middle, and director-level approval (or refusal) above the upper.
const fratStatus = (score) => {
  if (score > 30) return { label: 'NO-GO', color: '#ef4444', bg: '#1f0f0f', text: '#fca5a5',
    advice: 'Director-level approval required. Default action: decline or mitigate.' };
  if (score > 15) return { label: 'CAUTION', color: '#f59e0b', bg: '#1f1a0d', text: '#fcd34d',
    advice: 'OCC supervisor concurrence required before launch. Mitigate where possible.' };
  return { label: 'GO', color: '#10b981', bg: '#0d1f17', text: '#6ee7b7',
    advice: 'PIC authority. Continue normal pre-flight planning.' };
};

// Storage helpers — wraps window.storage with safe fallback
const STORAGE_KEY = 'ems_sim_state_v1';
const HISTORY_KEY = 'ems_sim_history_v1';
const HISTORY_LIMIT = 500;

const saveState = async (state) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) { /* silent */ }
};
const loadState = async () => {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v) return JSON.parse(v);
  } catch (err) { /* silent */ }
  return null;
};
const clearState = async () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) { /* silent */ }
};

const loadHistory = async () => {
  try {
    const v = localStorage.getItem(HISTORY_KEY);
    if (v) return JSON.parse(v);
  } catch (err) { /* silent */ }
  return [];
};
const saveHistory = async (history) => {
  try {
    const capped = history.slice(0, HISTORY_LIMIT);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(capped));
  } catch (err) { /* silent */ }
};

const fetchTAF = async (icao) => {
  try {
    const url = `https://aviationweather.gov/api/data/taf?ids=${icao}&format=raw`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = (await res.text()).trim();
    if (text && text.length > 10) {
      return { raw: text, source: 'live' };
    }
    return { raw: null, source: 'unavailable' };
  } catch (err) {
    return { raw: null, source: 'unavailable' };
  }
};

const generateMission = (count, baseColor) => {
  const pickup = pick(AIRPORTS);
  const cond = pick(PATIENT_CONDITIONS);
  const ptLb = rand(120, 215);
  return {
    id: `EMS-${String(count).padStart(2, '0')}`,
    pickup,
    destination: 'KGJT',
    patient: { weightLb: ptLb, weightKg: lbToKg(ptLb), condition: cond.cond, tier: cond.tier },
    metar: null,
    metarSource: 'loading',
    metarStation: null,
    metarDistance: null,
    taf: null,
    tafSource: 'idle',
    baseMetar: null,
    baseMetarSource: 'idle',
    fra: null,
    crew: { CDR: null, PLT: null, MED: null },
    status: 'pending',
    receivedAt: new Date(),
    responseLimitMin: baseColor === 'yellow' ? 65 : 45,
    fuelAtDispatch: null,
    declineReason: null,
    timeline: [],
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
export default function EmsDispatchSimulator() {
  // Inject fonts once
  useEffect(() => {
    const link = document.createElement('link');
    link.href =
      'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=JetBrains+Mono:wght@400;500;700&family=Archivo:wght@400;500;700;900&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, []);

  // Phase: setup | active | ended
  const [phase, setPhase] = useState('setup');
  const [shift, setShift] = useState({
    start: '08:00', end: '13:00',
    cdr: 'Herman G. Gerhardt',
    plt: 'Brandon Price',
    med: 'Ryan Chamberlain',
    fuel: 60,
    baseColor: 'yellow',
  });
  const [now, setNow] = useState(new Date());
  const [missionCount, setMissionCount] = useState(0);
  const [currentMission, setCurrentMission] = useState(null);
  const [missionLog, setMissionLog] = useState([]);
  const [fuelOnBoard, setFuelOnBoard] = useState(60);
  const [baseColor, setBaseColor] = useState('yellow');
  const [cooldownUntil, setCooldownUntil] = useState(null);
  const [showDeclineModal, setShowDeclineModal] = useState(false);
  const [declineReasonChoice, setDeclineReasonChoice] = useState('Weather below minimums');
  const [showDepartureModal, setShowDepartureModal] = useState(false);
  const [departureLeg, setDepartureLeg] = useState('outbound'); // outbound | inbound | toTransfer
  const [departureForm, setDepartureForm] = useState({ souls: 3, fuel: 60, ete: 45 });
  const [missionPhase, setMissionPhase] = useState('idle'); // idle | outbound | onscene | inbound | transferOffered | enrouteTransfer | atTransfer
  const [sceneArrivalAt, setSceneArrivalAt] = useState(null);
  const [transferDest, setTransferDest] = useState(null);

  // FRAT modal state
  const [showFRAT, setShowFRAT] = useState(false);
  const [fratData, setFratData] = useState({});

  // History viewer
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);
  const [detailMission, setDetailMission] = useState(null); // mission object | null
  const [confirmDelete, setConfirmDelete] = useState(null); // {mission, source: 'log'|'history'} | null

  // Duty time tracking (Part 135 — 2 pilot ops: 10h flight, 14h duty)
  const [shiftStartedAt, setShiftStartedAt] = useState(null);
  const [flightMinutes, setFlightMinutes] = useState(0);

  // KGJT base METAR
  const [baseMetar, setBaseMetar] = useState({ raw: null, source: 'idle', station: null, distance: null });

  // Persistence: load on mount
  const [hasLoaded, setHasLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      const saved = await loadState();
      if (saved && saved.phase === 'active') {
        setPhase(saved.phase);
        setShift(saved.shift);
        setFuelOnBoard(saved.fuelOnBoard);
        setBaseColor(saved.baseColor);
        setMissionCount(saved.missionCount);
        setMissionLog(saved.missionLog || []);
        setShiftStartedAt(saved.shiftStartedAt ? new Date(saved.shiftStartedAt) : null);
        setFlightMinutes(saved.flightMinutes || 0);
        if (saved.cooldownUntil) setCooldownUntil(new Date(saved.cooldownUntil));
        if (saved.currentMission) {
          const cm = saved.currentMission;
          if (cm.receivedAt) cm.receivedAt = new Date(cm.receivedAt);
          if (cm.timeline) cm.timeline = cm.timeline.map(t => ({ ...t, time: new Date(t.time) }));
          setCurrentMission(cm);
          setMissionPhase(saved.missionPhase || 'idle');
          if (saved.sceneArrivalAt) setSceneArrivalAt(new Date(saved.sceneArrivalAt));
          if (saved.transferDest) setTransferDest(saved.transferDest);
        }
      }
      // Load all-time history
      const h = await loadHistory();
      setHistory(h);
      setHasLoaded(true);
    })();
  }, []);

  // Persistence: save on relevant changes
  useEffect(() => {
    if (!hasLoaded) return;
    if (phase !== 'active') {
      if (phase === 'ended') clearState();
      return;
    }
    saveState({
      phase, shift, fuelOnBoard, baseColor,
      missionCount, missionLog, currentMission, missionPhase,
      sceneArrivalAt: sceneArrivalAt?.toISOString(),
      shiftStartedAt: shiftStartedAt?.toISOString(),
      flightMinutes,
      cooldownUntil: cooldownUntil?.toISOString(),
      transferDest,
    });
  }, [phase, shift, fuelOnBoard, baseColor, missionCount, missionLog,
      currentMission, missionPhase, sceneArrivalAt, shiftStartedAt,
      flightMinutes, cooldownUntil, transferDest, hasLoaded]);

  // Tick clock every second
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // ───────────── ACTIONS ─────────────
  const startShift = async () => {
    setFuelOnBoard(shift.fuel);
    setBaseColor(shift.baseColor);
    setPhase('active');
    setMissionLog([]);
    setMissionCount(0);
    setShiftStartedAt(new Date());
    setFlightMinutes(0);
    // Pull live KGJT METAR up front
    setBaseMetar({ raw: null, source: 'loading', station: null, distance: null });
    const r = await fetchMETAR(KGJT);
    setBaseMetar({ raw: r.raw, source: r.source, station: r.station, distance: r.distance ?? null });
  };

  const refreshBaseMetar = async () => {
    setBaseMetar((p) => ({ ...p, source: 'loading' }));
    const r = await fetchMETAR(KGJT);
    setBaseMetar({ raw: r.raw, source: r.source, station: r.station, distance: r.distance ?? null });
  };

  const dispatchNow = async () => {
    if (baseColor === 'red') {
      alert('Base is RED — no dispatches allowed.');
      return;
    }
    // Duty time enforcement (Part 135, 2-pilot ops)
    if (flightMinutes >= 600) {
      alert('Maximum flight time (10 hr) reached. RTB required — no further missions.');
      return;
    }
    if (shiftStartedAt && (now - shiftStartedAt) / 60000 >= 840) {
      alert('Maximum duty time (14 hr) reached. Shift must end.');
      return;
    }
    if (cooldownUntil && now < cooldownUntil) {
      const ok = confirm(
        `Manual cooldown active until ${fmtTime(cooldownUntil)}. Override?`
      );
      if (!ok) return;
    }
    const newCount = missionCount + 1;
    setMissionCount(newCount);
    const m = generateMission(newCount, baseColor);
    m.fuelAtDispatch = fuelOnBoard;
    // 25% chance this is a KGJT-originating interfacility transfer
    if (Math.random() < 0.25) {
      const center = pick(MED_CENTERS);
      m.isOriginTransfer = true;
      m.transferTo = center;
    }
    setCurrentMission(m);
    setCooldownUntil(null);

    // Fetch live METAR
    const metarResult = await fetchMETAR(m.pickup);
    setCurrentMission((prev) => prev && prev.id === m.id
      ? {
          ...prev,
          metar: metarResult.raw,
          metarSource: metarResult.source,
          metarStation: metarResult.station,
          metarDistance: metarResult.distance ?? null,
        }
      : prev);
  };

  const refreshMETAR = async () => {
    if (!currentMission) return;
    setCurrentMission((m) => ({ ...m, metarSource: 'loading' }));
    const metarResult = await fetchMETAR(currentMission.pickup);
    setCurrentMission((prev) => prev
      ? {
          ...prev,
          metar: metarResult.raw,
          metarSource: metarResult.source,
          metarStation: metarResult.station,
          metarDistance: metarResult.distance ?? null,
        }
      : prev);
  };

  const loadTAF = async () => {
    if (!currentMission) return;
    setCurrentMission((m) => ({ ...m, tafSource: 'loading' }));
    const tafResult = await fetchTAF(currentMission.pickup.icao);
    setCurrentMission((prev) => prev
      ? { ...prev, taf: tafResult.raw, tafSource: tafResult.source }
      : prev);
  };

  const loadBaseMETAR = async () => {
    if (!currentMission) return;
    setCurrentMission((m) => ({ ...m, baseMetarSource: 'loading' }));
    const result = await fetchMETAR({ icao: 'KGJT', lat: 39.1224, lon: -108.5267 });
    setCurrentMission((prev) => prev
      ? {
          ...prev,
          baseMetar: result.raw,
          baseMetarSource: result.source,
          baseMetarStation: result.station,
          baseMetarDistance: result.distance ?? null,
        }
      : prev);
  };

  const updateCrew = (role, val) => {
    setCurrentMission((m) => ({ ...m, crew: { ...m.crew, [role]: val } }));
  };

  const updateFRA = (val) => {
    setCurrentMission((m) => ({ ...m, fra: val }));
  };

  const toggleTest = () => {
    setCurrentMission((m) => ({ ...m, isTest: !m.isTest }));
  };

  const acceptMission = () => {
    const m = currentMission;
    if (m.fra === null || m.fra > 30) {
      alert('FRA must be entered and ≤30 to accept (>30 = NO-GO per HAA threshold).');
      return;
    }
    if (Object.values(m.crew).some((v) => v !== 'YES')) {
      alert('All three crew members must say YES to accept.');
      return;
    }
    setMissionPhase('outbound');
    setDepartureLeg('outbound');
    setDepartureForm({ souls: 3, fuel: fuelOnBoard, ete: Math.round(m.pickup.dist / 170 * 60) });
    setShowDepartureModal(true);
  };

  const declineMission = () => {
    setShowDeclineModal(true);
  };

  const confirmDecline = () => {
    const m = { ...currentMission, status: 'declined', declineReason: declineReasonChoice };
    setMissionLog((log) => [...log, m]);
    setCurrentMission(null);
    setShowDeclineModal(false);
    // 5–10 min cooldown after decline
    const cd = new Date(Date.now() + rand(5, 10) * 60 * 1000);
    setCooldownUntil(cd);
    setMissionPhase('idle');
  };

  const confirmDeparture = () => {
    const m = { ...currentMission };
    const burn = Math.round((departureForm.ete / 60) * 16 * 10) / 10;
    const projLanding = departureForm.fuel - burn;
    m.timeline.push({
      leg: departureLeg,
      time: new Date(),
      souls: departureForm.souls,
      fuel: departureForm.fuel,
      ete: departureForm.ete,
      projLanding,
    });
    setCurrentMission(m);
    setShowDepartureModal(false);
    // Accumulate flight time as soon as we depart
    setFlightMinutes((prev) => prev + departureForm.ete);
    if (departureLeg === 'outbound') {
      // If KGJT-originating transfer, the destination IS the med center
      setMissionPhase('outbound');
    } else if (departureLeg === 'toTransfer') {
      setMissionPhase('enrouteTransfer');
    } else {
      setMissionPhase('inbound');
      // Auto-fetch KGJT METAR for the return leg
      setTimeout(() => loadBaseMETAR(), 100);
    }
  };

  const arriveOnScene = () => {
    setSceneArrivalAt(new Date());
    setMissionPhase('onscene');
  };

  const departScene = () => {
    // KGJT-originating transfer: scene becomes the only stop, then return to KGJT
    if (currentMission?.isOriginTransfer) {
      setDepartureLeg('inbound');
      const lastFuel = currentMission.timeline[0].projLanding;
      setDepartureForm({
        souls: 3,
        fuel: Math.round(lastFuel),
        ete: Math.round(currentMission.pickup.dist / 170 * 60),
      });
      setShowDepartureModal(true);
      return;
    }
    // 25% chance the receiving facility wants the patient at a higher level of care
    if (Math.random() < 0.25) {
      // Pick the closest med center to the pickup
      const sorted = [...MED_CENTERS]
        .map((c) => ({ ...c, _d: haversineNM(currentMission.pickup.lat, currentMission.pickup.lon, c.lat, c.lon) }))
        .sort((a, b) => a._d - b._d);
      const offer = sorted[0];
      setTransferDest({ ...offer, distFromPickup: Math.round(offer._d) });
      setMissionPhase('transferOffered');
      return;
    }
    // Normal return-to-base
    setDepartureLeg('inbound');
    const lastFuel = currentMission.timeline[0].projLanding;
    setDepartureForm({
      souls: 4,
      fuel: Math.round(lastFuel),
      ete: Math.round(currentMission.pickup.dist / 170 * 60),
    });
    setShowDepartureModal(true);
  };

  const acceptTransfer = () => {
    setDepartureLeg('toTransfer');
    const lastFuel = currentMission.timeline[0].projLanding;
    setDepartureForm({
      souls: 4,
      fuel: Math.round(lastFuel),
      ete: Math.round(transferDest.distFromPickup / 170 * 60),
    });
    setShowDepartureModal(true);
  };

  const declineTransfer = () => {
    setTransferDest(null);
    setDepartureLeg('inbound');
    const lastFuel = currentMission.timeline[0].projLanding;
    setDepartureForm({
      souls: 4,
      fuel: Math.round(lastFuel),
      ete: Math.round(currentMission.pickup.dist / 170 * 60),
    });
    setShowDepartureModal(true);
  };

  const arriveAtTransfer = () => {
    // Now departing transfer back to KGJT
    setMissionPhase('atTransfer');
  };

  const departTransfer = () => {
    setDepartureLeg('inbound');
    const lastFuel = currentMission.timeline[currentMission.timeline.length - 1].projLanding;
    setDepartureForm({
      souls: 3,
      fuel: Math.round(lastFuel),
      ete: Math.round(transferDest.distFromGJT / 170 * 60),
    });
    setShowDepartureModal(true);
  };

  const completeMission = () => {
    const m = { ...currentMission, status: 'completed', transferDest };

    if (m.isTest) {
      // Test/sim mission — reverse any flight time accumulated and skip log/fuel/cooldown
      const totalEte = (m.timeline || []).reduce((sum, leg) => sum + (leg.ete || 0), 0);
      setFlightMinutes((prev) => Math.max(0, prev - totalEte));
      setCurrentMission(null);
      setMissionPhase('idle');
      setSceneArrivalAt(null);
      setTransferDest(null);
      // Don't add to log, don't change fuel, don't trigger cooldown
      return;
    }

    setMissionLog((log) => [...log, m]);
    const finalFuel = m.timeline[m.timeline.length - 1]?.projLanding ?? fuelOnBoard;
    setFuelOnBoard(Math.max(0, Math.round(finalFuel)));
    setCurrentMission(null);
    setMissionPhase('idle');
    setSceneArrivalAt(null);
    setTransferDest(null);
    // 30–45 min cooldown after completion
    const cd = new Date(Date.now() + rand(30, 45) * 60 * 1000);
    setCooldownUntil(cd);
  };

  const endShift = () => {
    if (currentMission || missionPhase !== 'idle') {
      const ok = confirm('Mission still in progress. End shift anyway?');
      if (!ok) return;
    }
    // Archive this shift's missions into all-time history with shift metadata
    if (missionLog.length > 0) {
      const shiftId = shiftStartedAt
        ? shiftStartedAt.toISOString()
        : new Date().toISOString();
      const shiftLabel = shiftStartedAt
        ? `${shiftStartedAt.toISOString().slice(0, 10)} ${shift.start}–${shift.end}`
        : new Date().toISOString().slice(0, 10);
      const archived = missionLog.map((m) => ({
        ...m,
        shiftId,
        shiftLabel,
        archivedAt: new Date().toISOString(),
      }));
      const updated = [...archived, ...history];
      setHistory(updated);
      saveHistory(updated);
    }
    setPhase('ended');
    clearState();
  };

  const newShift = () => {
    setPhase('setup');
    setMissionLog([]);
    setMissionCount(0);
    setCurrentMission(null);
    setCooldownUntil(null);
    setMissionPhase('idle');
    setSceneArrivalAt(null);
  };

  // Remove a mission from the current shift's log
  const removeFromLog = (missionId) => {
    setMissionLog((log) => log.filter((m) => m.id !== missionId));
  };

  // Remove a mission from all-time history
  const removeFromHistory = (missionId) => {
    setHistory((h) => {
      const updated = h.filter((m) => m.id !== missionId);
      saveHistory(updated);
      return updated;
    });
  };

  // Clear all history (with confirmation in caller)
  const clearAllHistory = () => {
    setHistory([]);
    saveHistory([]);
  };

  // ───────────── RENDER ─────────────
  const fontStack = { fontFamily: "'Archivo', system-ui, sans-serif" };
  const monoFont = { fontFamily: "'JetBrains Mono', ui-monospace, monospace" };
  const displayFont = { fontFamily: "'Bebas Neue', 'Archivo', sans-serif", letterSpacing: '0.04em' };

  if (phase === 'setup') {
    return <SetupScreen shift={shift} setShift={setShift} startShift={startShift}
      fontStack={fontStack} monoFont={monoFont} displayFont={displayFont} />;
  }

  if (phase === 'ended') {
    return <EndedScreen log={missionLog} shift={shift} newShift={newShift}
      fontStack={fontStack} monoFont={monoFont} displayFont={displayFont} />;
  }

  // ACTIVE
  const accepted = missionLog.filter((m) => m.status === 'completed').length;
  const declined = missionLog.filter((m) => m.status === 'declined').length;

  return (
    <div
      className="min-h-screen text-stone-100"
      style={{ ...fontStack, backgroundColor: '#0a0b0f' }}
    >
      {/* Top status strip */}
      <div className="border-b-2 border-amber-500/40" style={{ backgroundColor: '#16181f' }}>
        <div className="px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="relative">
              <Radio className="w-5 h-5 text-amber-400" />
              <div className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            </div>
            <div>
              <div style={displayFont} className="text-amber-400 text-xl leading-none">KGJT DISPATCH</div>
              <div style={monoFont} className="text-[10px] text-amber-300/70 tracking-widest uppercase">
                Fixed-Wing EMS · OCC
              </div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <div style={monoFont} className="text-2xl tracking-wider text-stone-50 font-bold">{fmtClock(now)}</div>
              <div style={monoFont} className="text-[10px] text-stone-300 uppercase tracking-widest">
                {now.toLocaleDateString()} · MDT
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Status row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-amber-500/10">
        <StatusTile
          label="BASE STATUS"
          value={baseColor.toUpperCase()}
          accent={baseColor}
          onChange={(v) => setBaseColor(v)}
          options={['green', 'yellow', 'red']}
          mono={monoFont}
        />
        <StatusTile
          label="FUEL ONBOARD"
          value={`${fuelOnBoard} GAL`}
          accent={fuelOnBoard < 30 ? 'red' : fuelOnBoard < 50 ? 'yellow' : 'green'}
          editable
          numeric
          onValueChange={(v) => setFuelOnBoard(parseInt(v) || 0)}
          mono={monoFont}
        />
        <StatusTile
          label="SHIFT"
          value={`${shift.start}–${shift.end}`}
          accent="dim"
          mono={monoFont}
        />
        <StatusTile
          label="FLIGHT TIME"
          value={`${Math.floor(flightMinutes / 60)}:${String(flightMinutes % 60).padStart(2, '0')}`}
          accent={flightMinutes >= 600 ? 'red' : flightMinutes >= 480 ? 'yellow' : 'dim'}
          mono={monoFont}
        />
      </div>

      <div className="max-w-5xl mx-auto p-4 space-y-4">
        {/* KGJT METAR banner */}
        <BaseMetarBanner metar={baseMetar} onRefresh={refreshBaseMetar} mono={monoFont} />

        {/* Cooldown banner */}
        {cooldownUntil && now < cooldownUntil && !currentMission && (
          <div
            className="border-2 border-amber-500/50 px-4 py-2 flex items-center gap-3"
            style={{ backgroundColor: '#1f1a0d' }}
          >
            <Clock className="w-4 h-4 text-amber-400" />
            <div style={{ ...monoFont, color: '#fcd34d' }} className="text-xs font-bold">
              COOLDOWN ACTIVE · DISPATCH ELIGIBLE AT {fmtTime(cooldownUntil)}
            </div>
          </div>
        )}

        {/* Duty time warnings */}
        {flightMinutes >= 600 && (
          <div className="border-2 px-4 py-2 flex items-center gap-3"
            style={{ borderColor: '#ef4444', backgroundColor: '#1f0f0f' }}>
            <AlertTriangle className="w-4 h-4" style={{ color: '#f87171' }} />
            <div style={{ ...monoFont, color: '#fca5a5' }} className="text-xs font-bold">
              MAX FLIGHT TIME REACHED · NO FURTHER MISSIONS · RTB
            </div>
          </div>
        )}
        {flightMinutes < 600 && flightMinutes >= 480 && (
          <div className="border-2 px-4 py-2 flex items-center gap-3"
            style={{ borderColor: '#f59e0b', backgroundColor: '#1f1a0d' }}>
            <AlertTriangle className="w-4 h-4" style={{ color: '#fbbf24' }} />
            <div style={{ ...monoFont, color: '#fcd34d' }} className="text-xs font-bold">
              APPROACHING FLIGHT TIME LIMIT · {Math.floor((600 - flightMinutes) / 60)}H {(600 - flightMinutes) % 60}M REMAINING
            </div>
          </div>
        )}

        {/* Mission panel or idle */}
        {currentMission ? (
          <MissionPanel
            m={currentMission}
            missionPhase={missionPhase}
            sceneArrivalAt={sceneArrivalAt}
            transferDest={transferDest}
            now={now}
            updateCrew={updateCrew}
            updateFRA={updateFRA}
            toggleTest={toggleTest}
            openFRAT={() => setShowFRAT(true)}
            acceptMission={acceptMission}
            declineMission={declineMission}
            arriveOnScene={arriveOnScene}
            departScene={departScene}
            acceptTransfer={acceptTransfer}
            declineTransfer={declineTransfer}
            arriveAtTransfer={arriveAtTransfer}
            departTransfer={departTransfer}
            completeMission={completeMission}
            refreshMETAR={refreshMETAR}
            loadTAF={loadTAF}
            loadBaseMETAR={loadBaseMETAR}
            mono={monoFont}
            display={displayFont}
          />
        ) : (
          <IdlePanel
            dispatchNow={dispatchNow}
            baseColor={baseColor}
            cooldownUntil={cooldownUntil}
            now={now}
            mono={monoFont}
            display={displayFont}
          />
        )}

        {/* Mission log */}
        <MissionLog log={missionLog}
          onView={(m) => setDetailMission(m)}
          onDelete={(m) => setConfirmDelete({ mission: m, source: 'log' })}
          mono={monoFont} display={displayFont} />

        {/* Bottom actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => setShowHistory(true)}
            className="flex-1 border-2 px-4 py-3 transition-all font-bold"
            style={{ ...monoFont, borderColor: '#22d3ee', backgroundColor: '#0c1b22', color: '#67e8f9' }}
          >
            <FileText className="w-4 h-4 inline mr-2" />
            <span className="text-xs tracking-widest">FLIGHT HISTORY ({history.length})</span>
          </button>
          <button
            onClick={endShift}
            className="flex-1 border-2 border-stone-600 hover:border-red-500 px-4 py-3 transition-all font-bold"
            style={{ ...monoFont, backgroundColor: '#1c1917', color: '#e7e5e4' }}
          >
            <Power className="w-4 h-4 inline mr-2" />
            <span className="text-xs tracking-widest">END SHIFT</span>
          </button>
        </div>

        <div className="text-[10px] text-center pb-4 font-bold" style={{ ...monoFont, color: '#a8a29e' }}>
          ⚠ DISTANCES APPROXIMATE · ALWAYS VERIFY VIA FOREFLIGHT BEFORE LAUNCH
        </div>
      </div>

      {/* DECLINE MODAL */}
      {showDeclineModal && (
        <Modal>
          <div className="border-2 border-amber-400 p-6 max-w-md w-full" style={{ backgroundColor: '#16181f' }}>
            <div style={{ ...displayFont, color: '#fbbf24' }} className="text-2xl mb-1 font-bold">DECLINE MISSION</div>
            <div style={{ ...monoFont, color: '#e7e5e4' }} className="text-xs tracking-widest mb-5 font-bold">
              {currentMission?.id} · {currentMission?.pickup.icao}
            </div>
            <div style={{ ...monoFont, color: '#fcd34d' }} className="text-xs mb-2 tracking-wider font-bold">REASON</div>
            <div className="space-y-1 mb-5">
              {DECLINE_REASONS.map((r) => (
                <button
                  key={r}
                  onClick={() => setDeclineReasonChoice(r)}
                  className="w-full text-left px-3 py-2 border-2 text-sm transition-all font-bold"
                  style={declineReasonChoice === r
                    ? { borderColor: '#fbbf24', backgroundColor: '#1f1a0d', color: '#fcd34d' }
                    : { borderColor: '#44403c', backgroundColor: '#1c1917', color: '#d6d3d1' }
                  }
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowDeclineModal(false)}
                className="flex-1 border-2 px-4 py-3 font-bold"
                style={{ ...monoFont, borderColor: '#57534e', backgroundColor: '#1c1917', color: '#e7e5e4' }}
              >
                <span className="text-xs tracking-widest">CANCEL</span>
              </button>
              <button
                onClick={confirmDecline}
                className="flex-1 border-2 px-4 py-3 font-bold"
                style={{ ...monoFont, borderColor: '#ef4444', backgroundColor: '#ef4444', color: '#000' }}
              >
                <span className="text-xs tracking-widest">CONFIRM DECLINE</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* DEPARTURE MODAL */}
      {showDepartureModal && (
        <Modal>
          <div className="border-2 border-amber-400 p-6 max-w-md w-full" style={{ backgroundColor: '#16181f' }}>
            <div style={{ ...displayFont, color: '#fbbf24' }} className="text-2xl mb-1 font-bold">
              DEPARTURE · {departureLeg === 'outbound' ? 'OUTBOUND' : 'INBOUND'}
            </div>
            <div style={{ ...monoFont, color: '#e7e5e4' }} className="text-xs tracking-widest mb-5 font-bold">
              {departureLeg === 'outbound'
                ? `KGJT → ${currentMission?.pickup.icao}`
                : `${currentMission?.pickup.icao} → KGJT`}
            </div>
            <div className="space-y-3 mb-5">
              <DepInput label="SOULS ON BOARD" value={departureForm.souls}
                onChange={(v) => setDepartureForm({ ...departureForm, souls: parseInt(v) || 0 })}
                mono={monoFont} />
              <DepInput label="FUEL (GAL)" value={departureForm.fuel}
                onChange={(v) => setDepartureForm({ ...departureForm, fuel: parseInt(v) || 0 })}
                mono={monoFont} />
              <DepInput label="ETE (MIN)" value={departureForm.ete}
                onChange={(v) => setDepartureForm({ ...departureForm, ete: parseInt(v) || 0 })}
                mono={monoFont} />
            </div>
            {/* Fuel preview */}
            <FuelPreview form={departureForm} mono={monoFont} />
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowDepartureModal(false)}
                className="flex-1 border-2 px-4 py-3 font-bold"
                style={{ ...monoFont, borderColor: '#57534e', backgroundColor: '#1c1917', color: '#e7e5e4' }}
              >
                <span className="text-xs tracking-widest">CANCEL</span>
              </button>
              <button
                onClick={confirmDeparture}
                className="flex-1 border-2 px-4 py-3 font-bold"
                style={{ ...monoFont, borderColor: '#fbbf24', backgroundColor: '#fbbf24', color: '#000' }}
              >
                <span className="text-xs tracking-widest">DEPART</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* FRAT MODAL */}
      {showFRAT && (
        <FRATModal
          fratData={fratData}
          setFratData={setFratData}
          onApply={(score) => { updateFRA(score); setShowFRAT(false); }}
          onClose={() => setShowFRAT(false)}
          mono={monoFont}
          display={displayFont}
        />
      )}

      {/* HISTORY MODAL */}
      {showHistory && (
        <HistoryModal
          history={history}
          onClose={() => setShowHistory(false)}
          onView={(m) => setDetailMission(m)}
          onDelete={(m) => setConfirmDelete({ mission: m, source: 'history' })}
          onClearAll={() => {
            if (confirm(`Permanently clear all ${history.length} historical records? This cannot be undone.`)) {
              clearAllHistory();
            }
          }}
          mono={monoFont}
          display={displayFont}
        />
      )}

      {/* MISSION DETAIL MODAL */}
      {detailMission && (
        <MissionDetailModal
          mission={detailMission}
          onClose={() => setDetailMission(null)}
          mono={monoFont}
          display={displayFont}
        />
      )}

      {/* DELETE CONFIRM MODAL */}
      {confirmDelete && (
        <Modal>
          <div className="border-2 max-w-sm w-full"
            style={{ borderColor: '#ef4444', backgroundColor: '#0a0b0f' }}>
            <div className="px-4 py-3 border-b-2 flex items-center gap-2"
              style={{ borderColor: '#ef4444', backgroundColor: '#1f0f0f' }}>
              <AlertTriangle className="w-4 h-4" style={{ color: '#fca5a5' }} />
              <div style={{ ...displayFont, color: '#fca5a5' }} className="text-lg font-bold">
                CONFIRM RECORD REMOVAL
              </div>
            </div>
            <div className="p-4 space-y-3">
              <div style={{ ...monoFont, color: '#fafaf9' }} className="text-xs leading-relaxed">
                You are about to permanently remove the following flight record from the
                {confirmDelete.source === 'log' ? ' current shift log' : ' all-time history'}:
              </div>
              <div className="border-2 p-3"
                style={{ borderColor: '#57534e', backgroundColor: '#1c1917' }}>
                <div style={{ ...monoFont, color: '#fbbf24' }} className="text-xs font-bold tracking-widest mb-1">
                  {confirmDelete.mission.id}
                </div>
                <div style={{ ...monoFont, color: '#fafaf9' }} className="text-xs">
                  {confirmDelete.mission.pickup?.icao} · {confirmDelete.mission.pickup?.name}
                </div>
                <div style={{ ...monoFont, color: '#a8a29e' }} className="text-[10px] mt-1">
                  {confirmDelete.mission.status === 'completed' ? '✓ COMPLETED' : '✗ DECLINED'}
                  {confirmDelete.mission.shiftLabel && ` · ${confirmDelete.mission.shiftLabel}`}
                </div>
              </div>
              <div style={{ ...monoFont, color: '#fcd34d' }} className="text-[10px] tracking-wider font-bold">
                ⚠ THIS ACTION CANNOT BE UNDONE
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button onClick={() => setConfirmDelete(null)}
                  className="border-2 py-3 font-bold"
                  style={{ ...monoFont, borderColor: '#57534e', backgroundColor: '#1c1917', color: '#e7e5e4' }}>
                  <span className="text-[10px] tracking-widest">CANCEL</span>
                </button>
                <button onClick={() => {
                  if (confirmDelete.source === 'log') {
                    removeFromLog(confirmDelete.mission.id);
                  } else {
                    removeFromHistory(confirmDelete.mission.id);
                  }
                  setConfirmDelete(null);
                }}
                  className="border-2 py-3 font-bold"
                  style={{ ...monoFont, borderColor: '#ef4444', backgroundColor: '#ef4444', color: '#000' }}>
                  <span className="text-[10px] tracking-widest">REMOVE</span>
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// SUBCOMPONENTS
// ─────────────────────────────────────────────────────────────────────────────
function SetupScreen({ shift, setShift, startShift, fontStack, monoFont, displayFont }) {
  return (
    <div className="min-h-screen bg-black text-stone-100 p-4 flex items-center justify-center" style={fontStack}>
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div style={displayFont} className="text-5xl text-amber-400 leading-none drop-shadow-[0_0_20px_rgba(251,191,36,0.3)]">KGJT</div>
          <div style={displayFont} className="text-2xl text-stone-100 mt-1">EMS DISPATCH</div>
          <div style={monoFont} className="text-[10px] text-amber-400/80 tracking-[0.3em] mt-2 uppercase">
            Fixed-Wing Operations · Pre-Shift Brief
          </div>
        </div>

        <div className="border border-amber-500/40 bg-[#1a1d26] p-6 space-y-5 shadow-[0_0_40px_rgba(0,0,0,0.6)]">
          <div>
            <div style={monoFont} className="text-[11px] text-amber-300/90 tracking-[0.25em] mb-2 font-semibold">SHIFT WINDOW (MDT)</div>
            <div className="grid grid-cols-2 gap-2">
              <input type="time" value={shift.start}
                onChange={(e) => setShift({ ...shift, start: e.target.value })}
                className="bg-black border-2 border-stone-600 focus:border-amber-400 outline-none px-3 py-2 text-stone-100 text-base" style={monoFont} />
              <input type="time" value={shift.end}
                onChange={(e) => setShift({ ...shift, end: e.target.value })}
                className="bg-black border-2 border-stone-600 focus:border-amber-400 outline-none px-3 py-2 text-stone-100 text-base" style={monoFont} />
            </div>
          </div>

          <div>
            <div style={monoFont} className="text-[11px] text-amber-300/90 tracking-[0.25em] mb-2 font-semibold">CREW</div>
            <div className="space-y-2">
              <SetupRow label="CDR" val={shift.cdr} onChange={(v) => setShift({ ...shift, cdr: v })} mono={monoFont} />
              <SetupRow label="PLT" val={shift.plt} onChange={(v) => setShift({ ...shift, plt: v })} mono={monoFont} />
              <SetupRow label="MED" val={shift.med} onChange={(v) => setShift({ ...shift, med: v })} mono={monoFont} />
            </div>
          </div>

          <div>
            <div style={monoFont} className="text-[11px] text-amber-300/90 tracking-[0.25em] mb-2 font-semibold">FUEL ON BOARD (GAL)</div>
            <input type="number" value={shift.fuel}
              onChange={(e) => setShift({ ...shift, fuel: parseInt(e.target.value) || 0 })}
              className="w-full bg-black border-2 border-stone-600 focus:border-amber-400 outline-none px-3 py-2 text-stone-100 text-base" style={monoFont} />
          </div>

          <div>
            <div style={monoFont} className="text-[11px] text-amber-300/90 tracking-[0.25em] mb-2 font-semibold">BASE STATUS</div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { v: 'green', label: 'GREEN', desc: 'NORMAL' },
                { v: 'yellow', label: 'YELLOW', desc: '+20 MIN' },
                { v: 'red', label: 'RED', desc: 'OOS' },
              ].map((b) => (
                <button key={b.v}
                  onClick={() => setShift({ ...shift, baseColor: b.v })}
                  className={`py-3 border-2 transition-all ${
                    shift.baseColor === b.v
                      ? b.v === 'green' ? 'border-emerald-400 bg-emerald-400/20 text-emerald-200 shadow-[0_0_15px_rgba(52,211,153,0.3)]'
                        : b.v === 'yellow' ? 'border-amber-400 bg-amber-400/20 text-amber-200 shadow-[0_0_15px_rgba(251,191,36,0.3)]'
                        : 'border-red-400 bg-red-400/20 text-red-200 shadow-[0_0_15px_rgba(248,113,113,0.3)]'
                      : 'border-stone-700 bg-black text-stone-400 hover:border-stone-500 hover:text-stone-200'
                  }`}
                  style={monoFont}>
                  <div className="text-sm tracking-widest font-bold">{b.label}</div>
                  <div className="text-[9px] mt-1 opacity-70">{b.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button onClick={startShift}
            className="w-full bg-amber-400 hover:bg-amber-300 border-2 border-amber-400 py-4 text-black transition-all shadow-[0_0_30px_rgba(251,191,36,0.4)]"
            style={displayFont}>
            <span className="text-2xl tracking-[0.2em] font-bold">START SHIFT</span>
          </button>
        </div>

        <div className="text-[10px] text-stone-500 text-center mt-4" style={monoFont}>
          DISTANCES APPROXIMATE · VERIFY VIA FOREFLIGHT
        </div>
      </div>
    </div>
  );
}

function SetupRow({ label, val, onChange, mono }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-12 text-amber-300 text-xs tracking-widest font-bold" style={mono}>{label}</div>
      <input value={val} onChange={(e) => onChange(e.target.value)}
        className="flex-1 bg-black border-2 border-stone-600 focus:border-amber-400 outline-none px-3 py-2 text-base text-stone-100" style={mono} />
    </div>
  );
}

function StatusTile({ label, value, accent, options, onChange, mono, editable, numeric, onValueChange }) {
  const tileColors = {
    green: { bg: '#0d1f17', text: '#34d399', border: '#10b981' },
    yellow: { bg: '#1f1a0d', text: '#fbbf24', border: '#f59e0b' },
    red: { bg: '#1f0f0f', text: '#f87171', border: '#ef4444' },
    dim: { bg: '#16181f', text: '#f5f5f4', border: '#57534e' },
  };
  const c = tileColors[accent] || tileColors.dim;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(value);

  return (
    <div
      className="p-3 border-l-4"
      style={{ backgroundColor: c.bg, borderLeftColor: c.border }}
    >
      <div style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-[0.25em] mb-1 font-bold">{label}</div>
      {options ? (
        <div className="relative">
          <button onClick={() => setOpen(!open)}
            className="text-lg font-bold flex items-center gap-1"
            style={{ ...mono, color: c.text }}>
            {value} <ChevronRight className={`w-3 h-3 transition-transform ${open ? 'rotate-90' : ''}`} />
          </button>
          {open && (
            <div className="absolute top-full left-0 mt-1 z-10 min-w-[100px] border-2"
              style={{ backgroundColor: '#16181f', borderColor: '#57534e' }}>
              {options.map((o) => (
                <button key={o}
                  onClick={() => { onChange(o); setOpen(false); }}
                  className="w-full text-left px-3 py-2 text-xs hover:opacity-80"
                  style={{ ...mono, color: tileColors[o].text, backgroundColor: tileColors[o].bg }}>
                  {o.toUpperCase()}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : editable ? (
        editing ? (
          <input
            autoFocus
            type={numeric ? 'number' : 'text'}
            value={editVal}
            onChange={(e) => setEditVal(e.target.value)}
            onBlur={() => { onValueChange(editVal); setEditing(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { onValueChange(editVal); setEditing(false); } }}
            className="border-b-2 text-lg w-20 outline-none font-bold"
            style={{ ...mono, color: c.text, backgroundColor: 'transparent', borderBottomColor: c.border }}
          />
        ) : (
          <button onClick={() => { setEditVal(parseInt(value) || value); setEditing(true); }}
            className="text-lg font-bold"
            style={{ ...mono, color: c.text }}>
            {value}
          </button>
        )
      ) : (
        <div className="text-lg font-bold" style={{ ...mono, color: c.text }}>{value}</div>
      )}
    </div>
  );
}

function IdlePanel({ dispatchNow, baseColor, mono, display }) {
  return (
    <div
      className="border-2 border-stone-600 p-8 text-center"
      style={{ backgroundColor: '#16181f' }}
    >
      <div className="inline-block relative mb-4">
        <Plane className="w-12 h-12 text-stone-300" />
        <div className="absolute inset-0 animate-ping opacity-30">
          <Plane className="w-12 h-12 text-amber-400" />
        </div>
      </div>
      <div style={{ ...display, color: '#f5f5f4' }} className="text-2xl mb-1 font-bold">STANDING BY</div>
      <div style={{ ...mono, color: '#a8a29e' }} className="text-[10px] tracking-[0.3em] mb-6 font-bold">
        AWAITING DISPATCH
      </div>
      <button
        onClick={dispatchNow}
        disabled={baseColor === 'red'}
        className="px-8 py-3 border-2 transition-all font-bold"
        style={baseColor === 'red'
          ? { ...mono, borderColor: '#44403c', color: '#57534e', cursor: 'not-allowed' }
          : { ...mono, borderColor: '#fbbf24', backgroundColor: '#fbbf24', color: '#000' }
        }
      >
        <Zap className="w-4 h-4 inline mr-2" />
        <span className="text-xs tracking-[0.3em]">DISPATCH NOW</span>
      </button>
      {baseColor === 'red' && (
        <div style={{ ...mono, color: '#f87171' }} className="text-[10px] mt-3 tracking-widest font-bold">
          BASE OUT OF SERVICE
        </div>
      )}
    </div>
  );
}

function MissionPanel({ m, missionPhase, sceneArrivalAt, transferDest, now, updateCrew, updateFRA,
  toggleTest, openFRAT, acceptMission, declineMission, arriveOnScene, departScene,
  acceptTransfer, declineTransfer, arriveAtTransfer, departTransfer,
  completeMission, refreshMETAR, loadTAF, loadBaseMETAR, mono, display }) {

  const tierColor = {
    critical: 'text-red-400 border-red-400/30',
    urgent: 'text-amber-300 border-amber-400/30',
    routine: 'text-emerald-300 border-emerald-400/30',
  }[m.patient.tier];

  const sceneMin = sceneArrivalAt ? Math.floor((now - sceneArrivalAt) / 60000) : 0;
  const sceneReady = sceneMin >= 45;

  return (
    <div className="border-2" style={{
      borderColor: m.isTest ? '#f0abfc' : '#fbbf2499',
      backgroundColor: '#16181f',
    }}>
      {/* Header */}
      <div
        className="border-b-2 px-4 py-2 flex items-center justify-between"
        style={{
          borderColor: m.isTest ? '#f0abfc66' : '#fbbf2466',
          backgroundColor: m.isTest ? '#1f0d1f' : '#1f1a0d',
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2 h-2 rounded-full animate-pulse shrink-0"
            style={{ backgroundColor: m.isTest ? '#f0abfc' : '#fbbf24' }} />
          <span style={{ ...mono, color: m.isTest ? '#f5d0fe' : '#fbbf24' }} className="text-xs tracking-[0.3em] font-bold truncate">
            {missionPhase === 'idle' && (m.isOriginTransfer ? 'INTERFACILITY · KGJT TRANSFER' : 'INCOMING DISPATCH')}
            {missionPhase === 'outbound' && 'EN ROUTE — OUTBOUND'}
            {missionPhase === 'onscene' && 'ON SCENE'}
            {missionPhase === 'transferOffered' && 'TRANSFER REQUEST'}
            {missionPhase === 'enrouteTransfer' && 'EN ROUTE — TRANSFER'}
            {missionPhase === 'atTransfer' && 'AT TRANSFER FACILITY'}
            {missionPhase === 'inbound' && 'EN ROUTE — INBOUND'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button onClick={toggleTest}
            className="border-2 px-2 py-0.5 text-[9px] tracking-widest font-bold"
            style={{ ...mono,
              borderColor: m.isTest ? '#f0abfc' : '#57534e',
              backgroundColor: m.isTest ? '#f0abfc' : '#1c1917',
              color: m.isTest ? '#000' : '#a8a29e',
            }}
            title="Toggle TEST/SIM — flights marked TEST are not logged">
            {m.isTest ? '● TEST' : 'MARK TEST'}
          </button>
          <span style={{ ...mono, color: '#e7e5e4' }} className="text-xs font-bold">{m.id}</span>
        </div>
      </div>

      {/* TEST/SIM banner */}
      {m.isTest && (
        <div className="px-4 py-2 border-b-2 flex items-center gap-2"
          style={{ borderColor: '#f0abfc66', backgroundColor: '#2a0d2a' }}>
          <AlertCircle className="w-4 h-4 shrink-0" style={{ color: '#f0abfc' }} />
          <div style={{ ...mono, color: '#f5d0fe' }} className="text-[10px] font-bold tracking-wider">
            TEST / SIMULATED FLIGHT — WILL NOT BE LOGGED · NO FUEL DEDUCTED · NO FLIGHT TIME
          </div>
        </div>
      )}

      <div className="p-4 space-y-4">
        {/* Origin transfer banner */}
        {m.isOriginTransfer && missionPhase === 'idle' && (
          <div className="border-2 p-3" style={{ borderColor: '#a78bfa', backgroundColor: '#1a132a' }}>
            <div className="flex items-center gap-2 mb-1">
              <Hospital className="w-4 h-4" style={{ color: '#c4b5fd' }} />
              <span style={{ ...mono, color: '#c4b5fd' }} className="text-[10px] tracking-[0.25em] font-bold">
                TRANSFER → {m.transferTo?.icao}
              </span>
            </div>
            <div style={{ color: '#fafaf9' }} className="text-sm font-bold">
              KGJT → {m.pickup.icao} → {m.transferTo?.icao} ({m.transferTo?.region})
            </div>
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[10px] mt-1">
              {m.transferTo?.name}
            </div>
          </div>
        )}

        {/* Pickup */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="PICKUP" mono={mono}>
            <div style={{ ...display, color: '#fafaf9' }} className="text-2xl font-bold">{m.pickup.icao}</div>
            <div className="text-xs" style={{ color: '#e7e5e4' }}>{m.pickup.name}</div>
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[10px]">{m.pickup.city}</div>
          </Field>
          <Field label="DISTANCE" mono={mono}>
            <div style={{ ...display, color: '#fbbf24' }} className="text-2xl font-bold">{m.pickup.dist} NM</div>
            <div style={{ ...mono, color: '#d6d3d1' }} className="text-[10px]">RWY {m.pickup.rwy.toLocaleString()} ft</div>
            <div style={{ ...mono, color: '#fbbf24' }} className="text-[9px] mt-1 font-bold">⚠ VERIFY IN FOREFLIGHT</div>
          </Field>
        </div>

        {/* Patient */}
        <div className="border-2 border-stone-600 p-3" style={{ backgroundColor: '#1c1917' }}>
          <div className="flex items-center gap-2 mb-2">
            <Heart className="w-3 h-3 text-red-400" />
            <span style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-[0.25em] font-bold">PATIENT</span>
            <span
              style={{
                ...mono,
                color: m.patient.tier === 'critical' ? '#fca5a5' : m.patient.tier === 'urgent' ? '#fcd34d' : '#6ee7b7',
                borderColor: m.patient.tier === 'critical' ? '#ef4444' : m.patient.tier === 'urgent' ? '#f59e0b' : '#10b981',
                backgroundColor: m.patient.tier === 'critical' ? '#1f0f0f' : m.patient.tier === 'urgent' ? '#1f1a0d' : '#0d1f17',
              }}
              className="text-[10px] tracking-widest px-2 py-0.5 border-2 ml-auto font-bold"
            >
              {m.patient.tier.toUpperCase()}
            </span>
          </div>
          <div className="text-sm font-bold mb-2" style={{ color: '#fafaf9' }}>{m.patient.condition}</div>
          <div className="flex gap-4 text-xs font-bold" style={{ ...mono, color: '#e7e5e4' }}>
            <span>{m.patient.weightLb} LB</span>
            <span style={{ color: '#78716c' }}>·</span>
            <span>{m.patient.weightKg} KG</span>
          </div>
        </div>

        {/* METAR */}
        <div className="border-2 border-stone-600 p-3" style={{ backgroundColor: '#0f1115' }}>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Cloud className="w-3 h-3 text-cyan-400" />
            <span style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-[0.25em] font-bold">
              METAR · {m.pickup.icao}
            </span>
            {m.metarSource === 'live' && (
              <span style={mono} className="text-[9px] tracking-widest px-1.5 py-0.5 border border-emerald-400/40 text-emerald-300 bg-emerald-400/5 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                LIVE
              </span>
            )}
            {m.metarSource === 'nearest' && (
              <BarberPoleFlag
                mono={mono}
                variant="yellow"
                label={m.metarStation}
                sublabel={`${m.metarDistance} NM`}
              />
            )}
            {m.metarSource === 'simulated' && <BarberPoleFlag mono={mono} />}
            {m.metarSource === 'loading' && (
              <span style={mono} className="text-[9px] tracking-widest text-stone-500">
                FETCHING…
              </span>
            )}
            <button
              onClick={refreshMETAR}
              disabled={m.metarSource === 'loading'}
              className="ml-auto text-stone-500 hover:text-cyan-300 disabled:opacity-30"
              title="Refresh METAR"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
          {m.metarSource === 'loading' ? (
            <div style={{ ...mono, color: '#a8a29e' }} className="text-xs italic">Fetching from aviationweather.gov…</div>
          ) : (
            <div style={{
              ...mono,
              color: m.metarSource === 'simulated' ? '#fca5a5' :
                     m.metarSource === 'nearest' ? '#fcd34d' :
                     '#67e8f9',
            }} className="text-xs break-all font-bold">{m.metar}</div>
          )}
          {m.metarSource === 'nearest' && (
            <div style={{ ...mono, color: '#fbbf24' }} className="text-[9px] mt-2 tracking-wider font-bold">
              ⚠ NO METAR AT {m.pickup.icao} — USING {m.metarStation} ({m.metarDistance} NM AWAY)
            </div>
          )}
          {m.metarSource === 'simulated' && (
            <div style={{ ...mono, color: '#f87171' }} className="text-[9px] mt-2 tracking-wider font-bold">
              ⚠ NO LIVE DATA AVAILABLE — VERIFY ACTUAL CONDITIONS BEFORE LAUNCH
            </div>
          )}
          {m.metarSource === 'live' && (
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[9px] mt-1">
              SOURCE: AVIATIONWEATHER.GOV (FAA)
            </div>
          )}

          {/* TAF section */}
          <div className="mt-3 pt-3 border-t-2 border-stone-700">
            {m.tafSource === 'idle' && (
              <button
                onClick={loadTAF}
                style={{ ...mono, color: '#22d3ee' }}
                className="text-[10px] hover:opacity-80 tracking-widest font-bold"
              >
                + LOAD TAF FORECAST
              </button>
            )}
            {m.tafSource === 'loading' && (
              <div style={{ ...mono, color: '#a8a29e' }} className="text-[10px] italic">Fetching forecast…</div>
            )}
            {m.tafSource === 'unavailable' && (
              <div className="flex items-center gap-2">
                <BarberPoleFlag mono={mono} compact />
                <span style={{ ...mono, color: '#d6d3d1' }} className="text-[10px] font-bold">NO TAF AVAILABLE FOR THIS STATION</span>
              </div>
            )}
            {m.tafSource === 'live' && m.taf && (
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span style={mono} className="text-[10px] text-stone-400 tracking-[0.25em]">TAF</span>
                  <span style={mono} className="text-[9px] tracking-widest px-1.5 py-0.5 border border-emerald-400/40 text-emerald-300 bg-emerald-400/5">
                    LIVE
                  </span>
                </div>
                <pre style={mono} className="text-[10px] text-cyan-200/70 whitespace-pre-wrap break-all leading-relaxed">
{m.taf}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Base METAR — appears during inbound phase */}
        {missionPhase === 'inbound' && (
          <div className="border border-emerald-400/20 bg-emerald-400/5 p-3">
            <div className="flex items-center gap-2 mb-1">
              <Cloud className="w-3 h-3 text-emerald-400" />
              <span style={mono} className="text-[10px] text-stone-300 tracking-[0.25em]">
                METAR · KGJT (BASE)
              </span>
              {m.baseMetarSource === 'live' && (
                <span style={mono} className="text-[9px] tracking-widest px-1.5 py-0.5 border border-emerald-400/40 text-emerald-300 bg-emerald-400/5 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE
                </span>
              )}
              {m.baseMetarSource === 'nearest' && (
                <BarberPoleFlag
                  mono={mono}
                  variant="yellow"
                  label={m.baseMetarStation}
                  sublabel={`${m.baseMetarDistance} NM`}
                />
              )}
              {m.baseMetarSource === 'simulated' && <BarberPoleFlag mono={mono} />}
              {m.baseMetarSource === 'loading' && (
                <span style={mono} className="text-[9px] tracking-widest text-stone-500">FETCHING…</span>
              )}
              <button
                onClick={loadBaseMETAR}
                disabled={m.baseMetarSource === 'loading'}
                className="ml-auto text-stone-500 hover:text-emerald-300 disabled:opacity-30"
                title="Refresh base METAR"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
            {m.baseMetarSource === 'loading' ? (
              <div style={mono} className="text-xs text-stone-600 italic">Fetching KGJT…</div>
            ) : (
              <div style={mono} className="text-xs text-emerald-200/80 break-all">{m.baseMetar}</div>
            )}
          </div>
        )}

        {/* Decision controls (only when pending) */}
        {missionPhase === 'idle' && (
          <>
            <div className="border-2 border-stone-600 p-3" style={{ backgroundColor: '#1c1917' }}>
              <div style={{ ...mono, color: '#fbbf24' }} className="text-[10px] tracking-[0.25em] mb-3 font-bold">CREW CONSENSUS</div>
              <div className="space-y-2">
                {['CDR', 'PLT', 'MED'].map((role) => (
                  <CrewToggle key={role} role={role} val={m.crew[role]} onChange={(v) => updateCrew(role, v)} mono={mono} />
                ))}
              </div>
            </div>

            <div className="border-2 border-stone-600 p-3" style={{ backgroundColor: '#1c1917' }}>
              <div style={{ ...mono, color: '#fbbf24' }} className="text-[10px] tracking-[0.25em] mb-2 font-bold">
                FLIGHT RISK ASSESSMENT (≤26 TO ACCEPT)
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="number" min="0" max="50"
                  value={m.fra ?? ''}
                  onChange={(e) => updateFRA(parseInt(e.target.value) || null)}
                  placeholder="0–50"
                  className="border-2 px-3 py-2 w-20 text-base font-bold outline-none focus:border-amber-400"
                  style={{ ...mono, backgroundColor: '#000', borderColor: '#57534e', color: '#fafaf9' }}
                />
                <button
                  onClick={openFRAT}
                  className="border-2 px-3 py-2 font-bold flex items-center gap-1.5"
                  style={{ ...mono, borderColor: '#22d3ee', backgroundColor: '#0c1b22', color: '#67e8f9' }}
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span className="text-[10px] tracking-widest">OPEN FRAT</span>
                </button>
                {m.fra !== null && (
                  <div className="text-sm tracking-widest font-bold px-3 py-1"
                    style={{ ...mono,
                      color: '#000',
                      backgroundColor: m.fra > 30 ? '#ef4444' : m.fra > 15 ? '#f59e0b' : '#10b981',
                    }}>
                    {m.fra > 30 ? 'NO-GO' : m.fra > 15 ? 'CAUTION' : 'GO'}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button onClick={declineMission}
                className="border-2 py-3 font-bold"
                style={{ ...mono, borderColor: '#ef4444', backgroundColor: '#ef4444', color: '#000' }}>
                <XCircle className="w-4 h-4 inline mr-2" />
                <span className="text-xs tracking-widest">DECLINE</span>
              </button>
              <button onClick={acceptMission}
                className="border-2 py-3 font-bold"
                style={{ ...mono, borderColor: '#10b981', backgroundColor: '#10b981', color: '#000' }}>
                <CheckCircle2 className="w-4 h-4 inline mr-2" />
                <span className="text-xs tracking-widest">ACCEPT</span>
              </button>
            </div>
          </>
        )}

        {/* Outbound state */}
        {missionPhase === 'outbound' && (
          <div className="border-2 border-amber-400 p-4 text-center" style={{ backgroundColor: '#1f1a0d' }}>
            <Plane className="w-8 h-8 text-amber-400 mx-auto mb-2" style={{ transform: 'rotate(-45deg)' }} />
            <div style={{ ...display, color: '#fcd34d' }} className="text-xl mb-1 font-bold">EN ROUTE TO PICKUP</div>
            <div style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-widest mb-4 font-bold">
              PROJ LANDING FUEL: {m.timeline[0]?.projLanding?.toFixed(1)} GAL
            </div>
            <button onClick={arriveOnScene}
              className="px-6 py-3 border-2 font-bold"
              style={{ ...mono, borderColor: '#fbbf24', backgroundColor: '#fbbf24', color: '#000' }}>
              <span className="text-xs tracking-widest">ARRIVED ON SCENE</span>
            </button>
          </div>
        )}

        {/* On scene */}
        {missionPhase === 'onscene' && (
          <div className="border-2 border-cyan-400 p-4 text-center" style={{ backgroundColor: '#0c1b22' }}>
            <Activity className="w-8 h-8 text-cyan-400 mx-auto mb-2" />
            <div style={{ ...display, color: '#67e8f9' }} className="text-xl mb-1 font-bold">ON SCENE · {m.pickup.icao}</div>
            <div style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-widest mb-1 font-bold">
              SCENE TIME: {sceneMin} MIN
            </div>
            <div style={{ ...mono, color: sceneReady ? '#34d399' : '#fbbf24' }} className="text-[10px] tracking-widest mb-4 font-bold">
              {sceneReady ? '✓ MIN SCENE TIME MET' : `MIN 45 MIN — ${45 - sceneMin} REMAINING`}
            </div>
            <button onClick={departScene}
              className="px-6 py-3 border-2 font-bold"
              style={{ ...mono, borderColor: '#06b6d4', backgroundColor: '#06b6d4', color: '#000' }}>
              <span className="text-xs tracking-widest">DEPART SCENE</span>
            </button>
          </div>
        )}

        {/* Transfer Offered */}
        {missionPhase === 'transferOffered' && transferDest && (
          <div className="border-2 p-4 text-center" style={{ borderColor: '#a78bfa', backgroundColor: '#1a132a' }}>
            <Hospital className="w-8 h-8 mx-auto mb-2" style={{ color: '#c4b5fd' }} />
            <div style={{ ...display, color: '#c4b5fd' }} className="text-xl mb-1 font-bold">INTERFACILITY TRANSFER</div>
            <div style={{ ...mono, color: '#e7e5e4' }} className="text-xs mb-1 font-bold">
              Patient requires higher level of care
            </div>
            <div style={{ ...mono, color: '#c4b5fd' }} className="text-sm mb-1 font-bold tracking-widest">
              → {transferDest.icao} · {transferDest.region.toUpperCase()}
            </div>
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[10px] mb-3 font-bold">
              {transferDest.name} · {transferDest.distFromPickup} NM from {m.pickup.icao}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={declineTransfer}
                className="border-2 py-3 font-bold"
                style={{ ...mono, borderColor: '#57534e', backgroundColor: '#1c1917', color: '#e7e5e4' }}>
                <span className="text-xs tracking-widest">DECLINE · RTB</span>
              </button>
              <button onClick={acceptTransfer}
                className="border-2 py-3 font-bold"
                style={{ ...mono, borderColor: '#a78bfa', backgroundColor: '#a78bfa', color: '#000' }}>
                <ArrowRightLeft className="w-4 h-4 inline mr-1" />
                <span className="text-xs tracking-widest">ACCEPT</span>
              </button>
            </div>
          </div>
        )}

        {/* Enroute to Transfer */}
        {missionPhase === 'enrouteTransfer' && transferDest && (
          <div className="border-2 p-4 text-center" style={{ borderColor: '#a78bfa', backgroundColor: '#1a132a' }}>
            <Plane className="w-8 h-8 mx-auto mb-2" style={{ color: '#c4b5fd', transform: 'rotate(-45deg)' }} />
            <div style={{ ...display, color: '#c4b5fd' }} className="text-xl mb-1 font-bold">
              EN ROUTE → {transferDest.icao}
            </div>
            <div style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-widest mb-4 font-bold">
              PROJ LANDING FUEL: {m.timeline[m.timeline.length - 1]?.projLanding?.toFixed(1)} GAL
            </div>
            <button onClick={arriveAtTransfer}
              className="px-6 py-3 border-2 font-bold"
              style={{ ...mono, borderColor: '#a78bfa', backgroundColor: '#a78bfa', color: '#000' }}>
              <span className="text-xs tracking-widest">ARRIVED · {transferDest.icao}</span>
            </button>
          </div>
        )}

        {/* At Transfer Facility */}
        {missionPhase === 'atTransfer' && transferDest && (
          <div className="border-2 p-4 text-center" style={{ borderColor: '#a78bfa', backgroundColor: '#1a132a' }}>
            <Hospital className="w-8 h-8 mx-auto mb-2" style={{ color: '#c4b5fd' }} />
            <div style={{ ...display, color: '#c4b5fd' }} className="text-xl mb-1 font-bold">
              AT {transferDest.icao}
            </div>
            <div style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-widest mb-1 font-bold">
              PATIENT TRANSFERRED
            </div>
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[10px] tracking-widest mb-4 font-bold">
              {transferDest.distFromGJT} NM TO KGJT
            </div>
            <button onClick={departTransfer}
              className="px-6 py-3 border-2 font-bold"
              style={{ ...mono, borderColor: '#10b981', backgroundColor: '#10b981', color: '#000' }}>
              <span className="text-xs tracking-widest">DEPART → KGJT</span>
            </button>
          </div>
        )}

        {/* Inbound */}
        {missionPhase === 'inbound' && (
          <div className="border-2 border-emerald-400 p-4 text-center" style={{ backgroundColor: '#0d1f17' }}>
            <Plane className="w-8 h-8 text-emerald-400 mx-auto mb-2" style={{ transform: 'rotate(45deg)' }} />
            <div style={{ ...display, color: '#6ee7b7' }} className="text-xl mb-1 font-bold">RETURNING TO BASE</div>
            <div style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-widest mb-4 font-bold">
              PROJ LANDING FUEL: {m.timeline[m.timeline.length - 1]?.projLanding?.toFixed(1)} GAL
            </div>
            <button onClick={completeMission}
              className="px-6 py-3 border-2 font-bold"
              style={{ ...mono, borderColor: '#10b981', backgroundColor: '#10b981', color: '#000' }}>
              <span className="text-xs tracking-widest">LANDED · COMPLETE</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function BarberPoleFlag({ mono, compact = false, variant = 'red', label, sublabel }) {
  // Classic candy-stripe diagonal flag — red for simulated, yellow for nearest-station
  const colors = variant === 'yellow'
    ? { stripe: '#fbbf24', border: 'rgba(251,191,36,0.5)', text: 'text-amber-200' }
    : { stripe: '#dc2626', border: 'rgba(220,38,38,0.5)', text: 'text-red-300' };
  const defaultLabel = variant === 'yellow'
    ? (compact ? 'NEAR' : 'NEAREST')
    : (compact ? 'SIM' : 'SIMULATED');
  const stripes = `repeating-linear-gradient(
    -45deg,
    ${colors.stripe} 0px,
    ${colors.stripe} 4px,
    #fafafa 4px,
    #fafafa 8px
  )`;
  return (
    <span
      className="inline-flex items-center gap-1.5 px-1.5 py-0.5 border"
      style={{
        background: 'rgba(0,0,0,0.4)',
        borderColor: colors.border,
      }}
      title={variant === 'yellow'
        ? 'Using nearest reporting station — not the destination field'
        : 'Simulated data — not from a live reporting station'}
    >
      <span
        aria-hidden
        style={{
          backgroundImage: stripes,
          backgroundSize: '11.3px 11.3px',
          width: '14px',
          height: '14px',
          display: 'inline-block',
          animation: 'barberpole 1.2s linear infinite',
          border: '1px solid rgba(0,0,0,0.4)',
        }}
      />
      <span style={mono} className={`text-[9px] tracking-widest font-bold ${colors.text}`}>
        {label || defaultLabel}
      </span>
      {sublabel && (
        <span style={mono} className={`text-[9px] tracking-widest ${colors.text} opacity-70`}>
          {sublabel}
        </span>
      )}
      <style>{`
        @keyframes barberpole {
          0%   { background-position: 0 0; }
          100% { background-position: 0 -22.6px; }
        }
      `}</style>
    </span>
  );
}

function CrewToggle({ role, val, onChange, mono }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-10 text-xs tracking-widest font-bold" style={{ ...mono, color: '#fbbf24' }}>{role}</div>
      <button onClick={() => onChange('YES')}
        className="flex-1 py-2 border-2 text-xs tracking-widest transition-all font-bold"
        style={val === 'YES'
          ? { ...mono, borderColor: '#10b981', backgroundColor: '#10b981', color: '#000' }
          : { ...mono, borderColor: '#44403c', backgroundColor: '#1c1917', color: '#a8a29e' }
        }>YES</button>
      <button onClick={() => onChange('NO')}
        className="flex-1 py-2 border-2 text-xs tracking-widest transition-all font-bold"
        style={val === 'NO'
          ? { ...mono, borderColor: '#ef4444', backgroundColor: '#ef4444', color: '#000' }
          : { ...mono, borderColor: '#44403c', backgroundColor: '#1c1917', color: '#a8a29e' }
        }>NO</button>
    </div>
  );
}

function Field({ label, children, mono }) {
  return (
    <div className="border-2 border-stone-600 p-3" style={{ backgroundColor: '#1c1917' }}>
      <div style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-[0.25em] mb-1 font-bold">{label}</div>
      {children}
    </div>
  );
}

function DepInput({ label, value, onChange, mono }) {
  return (
    <div>
      <div style={{ ...mono, color: '#e7e5e4' }} className="text-[10px] tracking-[0.25em] mb-1 font-bold">{label}</div>
      <input type="number" value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full border-2 px-3 py-2 text-base font-bold outline-none focus:border-amber-400"
        style={{ ...mono, backgroundColor: '#000', borderColor: '#57534e', color: '#fafaf9' }} />
    </div>
  );
}

function FuelPreview({ form, mono }) {
  const burn = (form.ete / 60) * 16;
  const proj = form.fuel - burn;
  const ok = proj >= 25;
  const pref = proj >= 30;
  return (
    <div className="border-2 border-stone-600 p-3 space-y-1" style={{ ...mono, backgroundColor: '#0f1115' }}>
      <div className="flex justify-between text-xs font-bold" style={{ color: '#e7e5e4' }}>
        <span>BURN</span><span>{burn.toFixed(1)} GAL</span>
      </div>
      <div className="flex justify-between text-xs font-bold">
        <span style={{ color: '#e7e5e4' }}>PROJ LANDING</span>
        <span style={{ color: pref ? '#34d399' : ok ? '#fbbf24' : '#f87171' }}>
          {proj.toFixed(1)} GAL
        </span>
      </div>
      {!ok && (
        <div className="text-[10px] pt-1 tracking-widest font-bold" style={{ color: '#f87171' }}>
          ⚠ BELOW 25 GAL MINIMUM
        </div>
      )}
      {ok && !pref && (
        <div className="text-[10px] pt-1 tracking-widest font-bold" style={{ color: '#fbbf24' }}>
          ⚠ BELOW 30 GAL PREFERRED
        </div>
      )}
    </div>
  );
}

function MissionLog({ log, onView, onDelete, mono, display }) {
  if (log.length === 0) return null;
  return (
    <div className="border-2 border-stone-600" style={{ backgroundColor: '#0f1115' }}>
      <div className="border-b-2 border-stone-600 px-4 py-2 flex items-center gap-2" style={{ backgroundColor: '#16181f' }}>
        <FileText className="w-3 h-3 text-amber-400" />
        <span style={{ ...mono, color: '#fbbf24' }} className="text-[10px] tracking-[0.3em] font-bold">SHIFT LOG · {log.length} ENTRIES</span>
        <span style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-widest font-bold ml-auto">TAP FOR DETAIL</span>
      </div>
      <div>
        {log.slice().reverse().map((m, i) => (
          <div key={m.id} className="flex items-stretch border-b border-stone-800"
            style={{ backgroundColor: i % 2 === 0 ? '#16181f' : '#1c1917' }}>
            <button onClick={() => onView && onView(m)}
              className="flex-1 px-4 py-2 flex items-center gap-3 text-xs text-left hover:opacity-90 active:opacity-70 min-w-0">
              <span style={{ ...mono, color: '#e7e5e4' }} className="w-16 font-bold shrink-0">{m.id}</span>
              <span style={{ ...mono, color: '#fafaf9' }} className="w-14 font-bold shrink-0">{m.pickup.icao}</span>
              <span style={{ ...mono, color: '#fbbf24' }} className="w-14 font-bold shrink-0 text-right">{m.pickup.dist} NM</span>
              {m.status === 'completed' ? (
                <span style={{ ...mono, color: '#34d399' }} className="tracking-widest text-[10px] font-bold shrink-0">✓ COMPLETED</span>
              ) : (
                <>
                  <span style={{ ...mono, color: '#f87171' }} className="tracking-widest text-[10px] font-bold shrink-0">✗ DECLINED</span>
                  <span style={{ color: '#d6d3d1' }} className="truncate text-[10px]">— {m.declineReason}</span>
                </>
              )}
            </button>
            {onDelete && (
              <button onClick={() => onDelete(m)}
                className="px-3 border-l border-stone-800 hover:bg-red-900/30 active:bg-red-900/50 transition-colors"
                style={{ color: '#f87171' }}
                title="Remove from log">
                <XCircle className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function EndedScreen({ log, shift, newShift, fontStack, monoFont, displayFont }) {
  const completed = log.filter((m) => m.status === 'completed').length;
  const declined = log.filter((m) => m.status === 'declined').length;
  const declineCounts = log
    .filter((m) => m.status === 'declined')
    .reduce((acc, m) => {
      acc[m.declineReason] = (acc[m.declineReason] || 0) + 1;
      return acc;
    }, {});

  return (
    <div className="min-h-screen p-4" style={{ ...fontStack, backgroundColor: '#0a0b0f', color: '#fafaf9' }}>
      <div className="max-w-2xl mx-auto pt-8">
        <div className="text-center mb-8">
          <div style={{ ...displayFont, color: '#fbbf24' }} className="text-4xl font-bold">SHIFT COMPLETE</div>
          <div style={{ ...monoFont, color: '#e7e5e4' }} className="text-[10px] tracking-[0.3em] mt-2 font-bold">
            {shift.start}–{shift.end} MDT · KGJT
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <Stat label="DISPATCHED" val={log.length} color="stone" mono={monoFont} display={displayFont} />
          <Stat label="COMPLETED" val={completed} color="emerald" mono={monoFont} display={displayFont} />
          <Stat label="DECLINED" val={declined} color="red" mono={monoFont} display={displayFont} />
        </div>

        {Object.keys(declineCounts).length > 0 && (
          <div className="border-2 border-stone-600 p-4 mb-6" style={{ backgroundColor: '#16181f' }}>
            <div style={{ ...monoFont, color: '#fbbf24' }} className="text-[10px] tracking-[0.3em] mb-3 font-bold">DECLINE REASONS</div>
            {Object.entries(declineCounts).map(([reason, count]) => (
              <div key={reason} className="flex justify-between text-xs py-1 font-bold" style={monoFont}>
                <span style={{ color: '#fafaf9' }}>{reason}</span>
                <span style={{ color: '#fbbf24' }}>×{count}</span>
              </div>
            ))}
          </div>
        )}

        {log.length > 0 && (
          <div className="border-2 border-stone-600 mb-6" style={{ backgroundColor: '#0f1115' }}>
            <div className="px-4 py-2 border-b-2 border-stone-600" style={{ ...monoFont, backgroundColor: '#16181f' }}>
              <span style={{ color: '#fbbf24' }} className="text-[10px] tracking-[0.3em] font-bold">FULL LOG</span>
            </div>
            <div>
              {log.map((m, i) => (
                <div key={m.id} className="px-4 py-2 text-xs flex gap-3 border-b border-stone-800 font-bold"
                  style={{ ...monoFont, backgroundColor: i % 2 === 0 ? '#16181f' : '#1c1917' }}>
                  <span style={{ color: '#e7e5e4' }} className="w-14">{m.id}</span>
                  <span style={{ color: '#fafaf9' }} className="w-14">{m.pickup.icao}</span>
                  <span style={{ color: '#fbbf24' }} className="w-12">{m.pickup.dist}NM</span>
                  <span className="tracking-widest text-[10px]"
                    style={{ color: m.status === 'completed' ? '#34d399' : '#f87171' }}>
                    {m.status === 'completed' ? '✓ DONE' : '✗ DECL'}
                  </span>
                  {m.declineReason && <span style={{ color: '#d6d3d1' }} className="text-[10px] truncate">{m.declineReason}</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        <button onClick={newShift}
          className="w-full border-2 py-4 font-bold"
          style={{ ...displayFont, borderColor: '#fbbf24', backgroundColor: '#fbbf24', color: '#000' }}>
          <RotateCcw className="w-5 h-5 inline mr-3" />
          <span className="text-xl tracking-[0.2em]">NEW SHIFT</span>
        </button>
      </div>
    </div>
  );
}

function Stat({ label, val, color, mono, display }) {
  const colors = {
    emerald: { text: '#34d399', border: '#10b981', bg: '#0d1f17' },
    red: { text: '#f87171', border: '#ef4444', bg: '#1f0f0f' },
    stone: { text: '#fafaf9', border: '#78716c', bg: '#1c1917' },
  };
  const c = colors[color];
  return (
    <div className="border-2 p-4 text-center" style={{ borderColor: c.border, backgroundColor: c.bg }}>
      <div style={{ ...display, color: c.text }} className="text-4xl font-bold">{val}</div>
      <div style={{ ...mono, color: '#e7e5e4' }} className="text-[9px] tracking-[0.25em] mt-1 font-bold">{label}</div>
    </div>
  );
}

function Modal({ children }) {
  return (
    <div
      className="fixed inset-0 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      style={{ backgroundColor: 'rgba(0,0,0,0.92)' }}
    >
      {children}
    </div>
  );
}

function BaseMetarBanner({ metar, onRefresh, mono }) {
  if (metar.source === 'idle') return null;
  return (
    <div className="border-2 p-3 flex items-start gap-3"
      style={{
        borderColor: metar.source === 'live' ? '#10b981' : metar.source === 'nearest' ? '#f59e0b' : '#57534e',
        backgroundColor: '#0f1115',
      }}>
      <Cloud className="w-4 h-4 mt-0.5 shrink-0"
        style={{ color: metar.source === 'live' ? '#34d399' : metar.source === 'nearest' ? '#fbbf24' : '#a8a29e' }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span style={{ ...mono, color: '#fbbf24' }} className="text-[10px] tracking-[0.25em] font-bold">
            BASE WX · KGJT
          </span>
          {metar.source === 'live' && (
            <span style={{ ...mono, color: '#34d399' }} className="text-[9px] tracking-widest font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              LIVE
            </span>
          )}
          {metar.source === 'loading' && (
            <span style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-widest font-bold">
              FETCHING…
            </span>
          )}
        </div>
        {metar.source === 'loading' ? (
          <div style={{ ...mono, color: '#a8a29e' }} className="text-xs italic mt-0.5">
            Querying aviationweather.gov…
          </div>
        ) : (
          <div style={{ ...mono, color: '#67e8f9' }} className="text-xs break-all font-bold mt-0.5">
            {metar.raw}
          </div>
        )}
      </div>
      <button onClick={onRefresh}
        disabled={metar.source === 'loading'}
        className="text-stone-400 hover:text-cyan-300 disabled:opacity-30 shrink-0"
        title="Refresh">
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function FRATModal({ fratData, setFratData, onApply, onClose, mono, display }) {
  const { total, breakdown } = calcFRAT(fratData);
  const status = fratStatus(total);

  const setField = (id, val) => setFratData((d) => ({ ...d, [id]: val }));

  const reset = () => setFratData({});

  return (
    <Modal>
      <div className="border-2 max-w-lg w-full max-h-[90vh] flex flex-col"
        style={{ borderColor: '#22d3ee', backgroundColor: '#0a0b0f' }}>
        {/* Header */}
        <div className="px-4 py-3 border-b-2 flex items-center justify-between shrink-0"
          style={{ borderColor: '#22d3ee', backgroundColor: '#0c1b22' }}>
          <div>
            <div style={{ ...display, color: '#67e8f9' }} className="text-xl font-bold leading-none">
              FLIGHT RISK ASSESSMENT
            </div>
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-[0.3em] mt-1 font-bold">
              HAA · FAA AC 135-14B FRAMEWORK
            </div>
          </div>
          <button onClick={reset}
            style={{ ...mono, color: '#a8a29e' }}
            className="text-[10px] tracking-widest font-bold hover:opacity-70">
            RESET
          </button>
        </div>

        {/* Body — scrollable */}
        <div className="overflow-y-auto flex-1 p-4 space-y-4">
          <div className="border-l-2 px-3 py-2"
            style={{ borderColor: '#22d3ee', backgroundColor: '#0c1b22' }}>
            <div style={{ ...mono, color: '#67e8f9' }} className="text-[9px] tracking-widest font-bold mb-1">
              ABOUT THIS TOOL
            </div>
            <div style={{ ...mono, color: '#d6d3d1' }} className="text-[10px] leading-relaxed">
              Risk factors and category structure are based on FAA Advisory Circular 135-14B (Helicopter
              Air Ambulance Operations), Appendix A "Sample Risk Analysis Tools," and 14 CFR §135.617.
              This is the same framework Med-Trans / Global Medical Response and other Part 135 HAA
              operators use to develop their proprietary FRATs. Their internal tools are not published
              publicly, so weighting here is illustrative — calibrate to your program's own minima.
            </div>
          </div>

          {Object.entries(FRAT_FIELDS).map(([sectionKey, section]) => (
            <div key={sectionKey} className="border-2 border-stone-600"
              style={{ backgroundColor: '#1c1917' }}>
              <div className="px-3 py-2 border-b-2 border-stone-600 flex items-center justify-between"
                style={{ backgroundColor: '#16181f' }}>
                <span style={{ ...mono, color: '#fbbf24' }} className="text-[10px] tracking-[0.25em] font-bold">
                  {section.title.toUpperCase()}
                </span>
                <span style={{ ...mono, color: '#fafaf9' }} className="text-sm font-bold">
                  {breakdown[sectionKey]}
                </span>
              </div>
              <div className="divide-y" style={{ borderColor: '#44403c' }}>
                {section.items.map((item) => (
                  <FRATRow key={item.id} item={item}
                    value={fratData[item.id]}
                    onChange={(v) => setField(item.id, v)}
                    mono={mono} />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer — score + actions */}
        <div className="border-t-2 shrink-0" style={{ borderColor: status.color, backgroundColor: status.bg }}>
          <div className="px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <div style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-[0.3em] font-bold">
                TOTAL SCORE
              </div>
              <div className="flex items-baseline gap-3">
                <span style={{ ...display, color: status.text }} className="text-4xl font-bold leading-none">
                  {total}
                </span>
                <span style={{ ...mono, color: status.text }} className="text-base tracking-widest font-bold">
                  {status.label}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={onClose}
                className="border-2 px-3 py-2 font-bold"
                style={{ ...mono, borderColor: '#57534e', backgroundColor: '#1c1917', color: '#e7e5e4' }}>
                <span className="text-[10px] tracking-widest">CANCEL</span>
              </button>
              <button onClick={() => onApply(total)}
                className="border-2 px-3 py-2 font-bold"
                style={{ ...mono, borderColor: status.color, backgroundColor: status.color, color: '#000' }}>
                <span className="text-[10px] tracking-widest">APPLY · {total}</span>
              </button>
            </div>
          </div>
          <div className="px-4 pb-3" style={{ ...mono, color: status.text }}>
            <div className="text-[10px] tracking-wider mb-1">{status.advice}</div>
            <div className="text-[9px] tracking-widest font-bold opacity-80">
              ≤15 GO (PIC) · 16–30 CAUTION (OCC SUP) · &gt;30 NO-GO (DIRECTOR)
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function FRATRow({ item, value, onChange, mono }) {
  // Compute current points for this row
  let pts = 0;
  if (item.type === 'toggle') {
    if (value === true && item.whenYes != null) pts = item.whenYes;
    if (value === false && item.whenNo != null) pts = item.whenNo;
    if (value === undefined && item.whenNo != null) pts = item.whenNo;
  } else if (item.type === 'tier') {
    const num = typeof value === 'number' ? value : item.default;
    for (const [threshold, points] of item.tiers) {
      if (num < threshold) { pts = points; break; }
    }
  } else if (item.type === 'cycle') {
    const idx = typeof value === 'number' ? value : (item.default ?? 0);
    pts = item.options[idx]?.[1] ?? 0;
  }

  const ptsColor = pts >= 5 ? '#f87171' : pts >= 3 ? '#fbbf24' : pts > 0 ? '#fcd34d' : pts < 0 ? '#34d399' : '#a8a29e';

  return (
    <div className="px-3 py-2.5 flex items-center gap-2 border-t" style={{ borderColor: '#44403c' }}>
      <div className="flex-1 min-w-0">
        <div style={{ color: '#fafaf9' }} className="text-xs leading-snug font-bold">
          {item.label}
        </div>
      </div>
      <div className="shrink-0 flex items-center gap-2">
        {item.type === 'toggle' && (
          <FRATToggle value={value === true} onChange={(v) => onChange(v)} />
        )}
        {item.type === 'tier' && (
          <input
            type="number"
            value={typeof value === 'number' ? value : item.default}
            onChange={(e) => onChange(parseInt(e.target.value) || 0)}
            className="border-2 px-2 py-1 w-16 text-sm font-bold outline-none focus:border-amber-400 text-right"
            style={{ ...mono, backgroundColor: '#000', borderColor: '#57534e', color: '#fafaf9' }}
          />
        )}
        {item.type === 'cycle' && (
          <button
            onClick={() => {
              const idx = typeof value === 'number' ? value : (item.default ?? 0);
              const next = (idx + 1) % item.options.length;
              onChange(next);
            }}
            className="border-2 px-2 py-1 text-[10px] font-bold tracking-widest min-w-[80px]"
            style={{ ...mono, backgroundColor: '#0c1b22', borderColor: '#22d3ee', color: '#67e8f9' }}
          >
            {item.options[typeof value === 'number' ? value : (item.default ?? 0)][0].toUpperCase()}
          </button>
        )}
        <span style={{ ...mono, color: ptsColor }} className="w-7 text-right text-sm font-bold">
          {pts > 0 ? `+${pts}` : pts}
        </span>
      </div>
    </div>
  );
}

function FRATToggle({ value, onChange }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="relative w-12 h-6 transition-all"
      style={{
        backgroundColor: value ? '#10b981' : '#44403c',
        borderRadius: '999px',
      }}
    >
      <span
        className="absolute top-0.5 w-5 h-5 transition-all"
        style={{
          left: value ? 'calc(100% - 22px)' : '2px',
          backgroundColor: '#fafaf9',
          borderRadius: '999px',
          boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
        }}
      />
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// FLIGHT HISTORY MODAL — all-time archive of completed/declined missions
// ─────────────────────────────────────────────────────────────────────────────
function HistoryModal({ history, onClose, onView, onDelete, onClearAll, mono, display }) {
  const [filter, setFilter] = useState('all'); // all | completed | declined
  const [search, setSearch] = useState('');

  const filtered = history.filter((m) => {
    if (filter === 'completed' && m.status !== 'completed') return false;
    if (filter === 'declined' && m.status !== 'declined') return false;
    if (search) {
      const q = search.toLowerCase();
      const hay = [m.id, m.pickup?.icao, m.pickup?.name, m.pickup?.city, m.declineReason, m.shiftLabel]
        .filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Aggregate stats from filtered set
  const stats = {
    total: filtered.length,
    completed: filtered.filter((m) => m.status === 'completed').length,
    declined: filtered.filter((m) => m.status === 'declined').length,
    nmTotal: filtered
      .filter((m) => m.status === 'completed')
      .reduce((sum, m) => sum + (m.pickup?.dist || 0) * 2, 0),
  };

  // Group by shiftLabel for display
  const grouped = filtered.reduce((acc, m) => {
    const key = m.shiftLabel || 'Unarchived';
    if (!acc[key]) acc[key] = [];
    acc[key].push(m);
    return acc;
  }, {});
  const groupKeys = Object.keys(grouped);

  return (
    <Modal>
      <div className="border-2 max-w-2xl w-full max-h-[92vh] flex flex-col"
        style={{ borderColor: '#22d3ee', backgroundColor: '#0a0b0f' }}>
        {/* Header */}
        <div className="px-4 py-3 border-b-2 flex items-center justify-between shrink-0"
          style={{ borderColor: '#22d3ee', backgroundColor: '#0c1b22' }}>
          <div>
            <div style={{ ...display, color: '#67e8f9' }} className="text-xl font-bold leading-none">
              FLIGHT HISTORY
            </div>
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-[0.3em] mt-1 font-bold">
              ALL-TIME ARCHIVE · {history.length} TOTAL RECORDS
            </div>
          </div>
          <button onClick={onClose}
            className="border-2 px-3 py-1.5 font-bold"
            style={{ ...mono, borderColor: '#57534e', backgroundColor: '#1c1917', color: '#e7e5e4' }}>
            <span className="text-[10px] tracking-widest">CLOSE</span>
          </button>
        </div>

        {/* Stats strip */}
        <div className="px-4 py-2 border-b-2 grid grid-cols-4 gap-2 shrink-0"
          style={{ borderColor: '#1f2937', backgroundColor: '#0f1115' }}>
          <HistoryStat label="SHOWN" value={stats.total} color="#fafaf9" mono={mono} display={display} />
          <HistoryStat label="✓ DONE" value={stats.completed} color="#34d399" mono={mono} display={display} />
          <HistoryStat label="✗ DECL" value={stats.declined} color="#f87171" mono={mono} display={display} />
          <HistoryStat label="NM FLOWN" value={stats.nmTotal.toLocaleString()} color="#fbbf24" mono={mono} display={display} />
        </div>

        {/* Filters */}
        <div className="px-4 py-2 border-b-2 flex items-center gap-2 flex-wrap shrink-0"
          style={{ borderColor: '#1f2937', backgroundColor: '#0f1115' }}>
          <input
            type="text"
            placeholder="Search ICAO, city, reason…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-[140px] border-2 px-2 py-1.5 text-xs outline-none focus:border-cyan-400"
            style={{ ...mono, backgroundColor: '#000', borderColor: '#57534e', color: '#fafaf9' }}
          />
          <div className="flex gap-1">
            {['all', 'completed', 'declined'].map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className="border-2 px-2 py-1 font-bold"
                style={{ ...mono,
                  borderColor: filter === f ? '#22d3ee' : '#57534e',
                  backgroundColor: filter === f ? '#22d3ee' : '#1c1917',
                  color: filter === f ? '#000' : '#a8a29e',
                }}>
                <span className="text-[9px] tracking-widest">{f.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1">
          {history.length === 0 ? (
            <div className="p-8 text-center">
              <FileText className="w-8 h-8 mx-auto mb-2" style={{ color: '#44403c' }} />
              <div style={{ ...mono, color: '#a8a29e' }} className="text-xs font-bold">
                NO HISTORICAL RECORDS YET
              </div>
              <div style={{ ...mono, color: '#78716c' }} className="text-[10px] mt-1">
                Completed shifts will be archived here.
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center">
              <div style={{ ...mono, color: '#a8a29e' }} className="text-xs font-bold">
                NO RECORDS MATCH FILTERS
              </div>
            </div>
          ) : (
            groupKeys.map((shiftLabel) => (
              <div key={shiftLabel}>
                <div className="px-4 py-1.5 sticky top-0 border-b border-stone-800 flex items-center gap-2"
                  style={{ backgroundColor: '#0f1115' }}>
                  <Clock className="w-3 h-3" style={{ color: '#fbbf24' }} />
                  <span style={{ ...mono, color: '#fbbf24' }} className="text-[10px] tracking-widest font-bold">
                    {shiftLabel}
                  </span>
                  <span style={{ ...mono, color: '#78716c' }} className="text-[9px] tracking-widest font-bold ml-auto">
                    {grouped[shiftLabel].length} REC
                  </span>
                </div>
                {grouped[shiftLabel].map((m, i) => (
                  <div key={m.id} className="flex items-stretch border-b border-stone-800"
                    style={{ backgroundColor: i % 2 === 0 ? '#16181f' : '#1c1917' }}>
                    <button onClick={() => onView && onView(m)}
                      className="flex-1 px-4 py-2 flex items-center gap-3 text-xs text-left hover:opacity-90 active:opacity-70 min-w-0">
                      <span style={{ ...mono, color: '#e7e5e4' }} className="w-16 font-bold shrink-0">{m.id}</span>
                      <span style={{ ...mono, color: '#fafaf9' }} className="w-14 font-bold shrink-0">{m.pickup?.icao}</span>
                      <span style={{ ...mono, color: '#fbbf24' }} className="w-14 font-bold shrink-0 text-right">{m.pickup?.dist} NM</span>
                      {m.status === 'completed' ? (
                        <span style={{ ...mono, color: '#34d399' }} className="tracking-widest text-[10px] font-bold shrink-0">✓ DONE</span>
                      ) : (
                        <>
                          <span style={{ ...mono, color: '#f87171' }} className="tracking-widest text-[10px] font-bold shrink-0">✗ DECL</span>
                          <span style={{ color: '#d6d3d1' }} className="truncate text-[10px]">— {m.declineReason}</span>
                        </>
                      )}
                    </button>
                    {onDelete && (
                      <button onClick={() => onDelete(m)}
                        className="px-3 border-l border-stone-800 hover:bg-red-900/30 active:bg-red-900/50 transition-colors"
                        style={{ color: '#f87171' }}
                        title="Remove from history">
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {history.length > 0 && (
          <div className="px-4 py-2 border-t-2 flex items-center justify-between shrink-0"
            style={{ borderColor: '#1f2937', backgroundColor: '#0f1115' }}>
            <div style={{ ...mono, color: '#78716c' }} className="text-[9px] tracking-widest font-bold">
              ARCHIVE CAPPED AT {500} RECORDS
            </div>
            <button onClick={onClearAll}
              className="border-2 px-3 py-1 font-bold"
              style={{ ...mono, borderColor: '#7f1d1d', backgroundColor: '#1f0f0f', color: '#fca5a5' }}>
              <span className="text-[9px] tracking-widest">CLEAR ALL</span>
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function HistoryStat({ label, value, color, mono, display }) {
  return (
    <div className="border-l-2 pl-2" style={{ borderColor: color }}>
      <div style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-widest font-bold">{label}</div>
      <div style={{ ...display, color }} className="text-lg font-bold leading-none mt-0.5">{value}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MISSION DETAIL MODAL — full flight record per HEMS documentation standard
// ─────────────────────────────────────────────────────────────────────────────
function MissionDetailModal({ mission, onClose, mono, display }) {
  const m = mission;
  const isCompleted = m.status === 'completed';
  const accent = isCompleted ? '#10b981' : '#ef4444';
  const accentText = isCompleted ? '#6ee7b7' : '#fca5a5';
  const accentBg = isCompleted ? '#0d1f17' : '#1f0f0f';

  // Compute block times from timeline
  const timeline = (m.timeline || []).map((leg) => ({
    ...leg,
    time: leg.time instanceof Date ? leg.time : new Date(leg.time),
  }));

  const fmtT = (d) => {
    if (!d || isNaN(d.getTime())) return '——';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const fraStatus = m.fra != null
    ? (m.fra > 30 ? 'NO-GO' : m.fra > 15 ? 'CAUTION' : 'GO')
    : '——';

  return (
    <Modal>
      <div className="border-2 max-w-lg w-full max-h-[92vh] flex flex-col"
        style={{ borderColor: accent, backgroundColor: '#0a0b0f' }}>
        {/* Header */}
        <div className="px-4 py-3 border-b-2 flex items-center justify-between shrink-0"
          style={{ borderColor: accent, backgroundColor: accentBg }}>
          <div className="min-w-0">
            <div style={{ ...display, color: accentText }} className="text-xl font-bold leading-none">
              FLIGHT RECORD
            </div>
            <div style={{ ...mono, color: '#a8a29e' }} className="text-[9px] tracking-[0.3em] mt-1 font-bold truncate">
              {m.id} · {isCompleted ? 'COMPLETED' : 'DECLINED'}
              {m.shiftLabel && ` · ${m.shiftLabel}`}
            </div>
          </div>
          <button onClick={onClose}
            className="border-2 px-3 py-1.5 font-bold shrink-0"
            style={{ ...mono, borderColor: '#57534e', backgroundColor: '#1c1917', color: '#e7e5e4' }}>
            <span className="text-[10px] tracking-widest">CLOSE</span>
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 p-4 space-y-3">
          {/* Status banner */}
          <div className="border-2 px-3 py-2"
            style={{ borderColor: accent, backgroundColor: accentBg }}>
            <div style={{ ...mono, color: accentText }} className="text-xs font-bold tracking-widest">
              {isCompleted ? '✓ MISSION COMPLETED' : '✗ MISSION DECLINED'}
            </div>
            {m.declineReason && (
              <div style={{ ...mono, color: '#fafaf9' }} className="text-xs font-bold mt-1">
                Reason: {m.declineReason}
              </div>
            )}
          </div>

          {/* Route */}
          <DetailSection title="ROUTING" mono={mono}>
            <DetailRow label="Pickup" value={`${m.pickup?.icao} · ${m.pickup?.name}`} mono={mono} />
            <DetailRow label="City" value={m.pickup?.city} mono={mono} />
            <DetailRow label="Distance" value={`${m.pickup?.dist} NM`} mono={mono} />
            <DetailRow label="Runway" value={`${m.pickup?.rwy?.toLocaleString()} ft`} mono={mono} />
            {m.isOriginTransfer && m.transferTo && (
              <DetailRow label="Transfer to" value={`${m.transferTo.icao} (${m.transferTo.region})`} mono={mono} accent="#c4b5fd" />
            )}
            {m.transferDest && !m.isOriginTransfer && (
              <DetailRow label="Diverted to" value={`${m.transferDest.icao} (${m.transferDest.region})`} mono={mono} accent="#c4b5fd" />
            )}
          </DetailSection>

          {/* Patient */}
          {m.patient && (
            <DetailSection title="PATIENT" mono={mono}>
              <DetailRow label="Acuity" value={m.patient.tier?.toUpperCase()} mono={mono}
                accent={m.patient.tier === 'critical' ? '#fca5a5' : m.patient.tier === 'urgent' ? '#fcd34d' : '#6ee7b7'} />
              <DetailRow label="Condition" value={m.patient.condition} mono={mono} />
              <DetailRow label="Weight" value={`${m.patient.weightLb} lb / ${Math.round(m.patient.weightLb / 2.205)} kg`} mono={mono} />
            </DetailSection>
          )}

          {/* Risk Assessment */}
          <DetailSection title="RISK ASSESSMENT" mono={mono}>
            <DetailRow label="FRA Score" value={m.fra != null ? String(m.fra) : '——'} mono={mono} />
            <DetailRow label="Disposition" value={fraStatus} mono={mono}
              accent={m.fra > 30 ? '#fca5a5' : m.fra > 15 ? '#fcd34d' : '#6ee7b7'} />
          </DetailSection>

          {/* Crew */}
          {m.crew && (
            <DetailSection title="CREW CONCURRENCE" mono={mono}>
              {Object.entries(m.crew).map(([role, val]) => (
                <DetailRow key={role} label={role} value={val}
                  accent={val === 'YES' ? '#6ee7b7' : val === 'NO' ? '#fca5a5' : '#a8a29e'}
                  mono={mono} />
              ))}
            </DetailSection>
          )}

          {/* Block times / Timeline */}
          {timeline.length > 0 && (
            <DetailSection title="BLOCK TIMES" mono={mono}>
              <div className="border-2 p-2" style={{ borderColor: '#44403c', backgroundColor: '#0f1115' }}>
                <div className="grid gap-1 text-[10px]" style={{ ...mono, color: '#e7e5e4' }}>
                  <div className="grid grid-cols-[80px_60px_50px_50px_60px] gap-2 pb-1 border-b font-bold"
                    style={{ borderColor: '#44403c', color: '#fbbf24' }}>
                    <span>LEG</span>
                    <span>OUT</span>
                    <span className="text-right">SOULS</span>
                    <span className="text-right">FUEL</span>
                    <span className="text-right">ETE</span>
                  </div>
                  {timeline.map((leg, i) => (
                    <div key={i} className="grid grid-cols-[80px_60px_50px_50px_60px] gap-2">
                      <span className="font-bold" style={{ color: '#fafaf9' }}>{leg.leg?.toUpperCase()}</span>
                      <span>{fmtT(leg.time)}</span>
                      <span className="text-right">{leg.souls}</span>
                      <span className="text-right">{leg.fuel}g</span>
                      <span className="text-right">{leg.ete}m</span>
                    </div>
                  ))}
                </div>
              </div>
            </DetailSection>
          )}

          {/* Fuel */}
          {(m.fuelAtDispatch != null || timeline.length > 0) && (
            <DetailSection title="FUEL" mono={mono}>
              {m.fuelAtDispatch != null && (
                <DetailRow label="At dispatch" value={`${m.fuelAtDispatch} gal`} mono={mono} />
              )}
              {timeline.length > 0 && (
                <DetailRow label="Final landing (proj)"
                  value={`${timeline[timeline.length - 1]?.projLanding?.toFixed(1)} gal`}
                  mono={mono} />
              )}
            </DetailSection>
          )}

          {/* Weather */}
          {m.metar && (
            <DetailSection title="WEATHER ON FILE" mono={mono}>
              <div className="border-l-2 pl-2 py-0.5" style={{ borderColor: '#67e8f9' }}>
                <div style={{ ...mono, color: '#67e8f9' }} className="text-[10px] break-all font-bold">
                  {m.metar}
                </div>
                {m.metarSource && (
                  <div style={{ ...mono, color: '#78716c' }} className="text-[9px] mt-0.5 tracking-widest font-bold">
                    SOURCE: {m.metarSource.toUpperCase()}
                    {m.metarStation && m.metarStation !== m.pickup?.icao && ` · ${m.metarStation}`}
                  </div>
                )}
              </div>
            </DetailSection>
          )}

          {m.archivedAt && (
            <div style={{ ...mono, color: '#78716c' }} className="text-[9px] tracking-widest font-bold pt-2">
              ARCHIVED {new Date(m.archivedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

function DetailSection({ title, children, mono }) {
  return (
    <div>
      <div style={{ ...mono, color: '#fbbf24' }} className="text-[10px] tracking-[0.25em] font-bold mb-1">
        {title}
      </div>
      <div className="border-2 divide-y" style={{ borderColor: '#44403c', backgroundColor: '#1c1917' }}>
        {children}
      </div>
    </div>
  );
}

function DetailRow({ label, value, accent, mono }) {
  return (
    <div className="px-3 py-1.5 flex items-center gap-3" style={{ borderColor: '#44403c' }}>
      <span style={{ ...mono, color: '#a8a29e' }} className="text-[10px] tracking-wider font-bold w-32 shrink-0">
        {label}
      </span>
      <span style={{ ...mono, color: accent || '#fafaf9' }} className="text-xs font-bold flex-1 text-right break-all">
        {value || '——'}
      </span>
    </div>
  );
}
