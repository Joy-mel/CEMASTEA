export const STUDY_SITES = {
  kenya_mau: {
    id: 'kenya_mau',
    label: 'Mau Forest Complex',
    name: 'Mau Forest Complex',
    status: 'Active Pilot',
    crs: 'EPSG:32736',
    bbox: [35.40, -0.75, 36.05, -0.25],
    center: [-0.4875, 35.9145],
    zoom: 13,
    description:
      'Active 10 m Sentinel-2 + Sentinel-1 SAR + Hugging Face U-Net monitoring protecting Mau headwaters.',
  },
  kenya_mt_kenya: {
    id: 'kenya_mt_kenya',
    label: 'Mount Kenya Forest (Phase 2)',
    name: 'Mount Kenya Forest',
    status: 'Phase 2 Expansion',
    crs: 'EPSG:32737',
    bbox: [37.05, -0.45, 37.60, 0.15],
    center: [-0.15, 37.325],
    zoom: 11,
    description:
      'Montane bamboo and closed-canopy water tower queued for Phase 2 U-Net domain adaptation.',
  },
  kenya_aberdare: {
    id: 'kenya_aberdare',
    label: 'Aberdare Range (Phase 2)',
    name: 'Aberdare Range',
    status: 'Phase 2 Expansion',
    crs: 'EPSG:32737',
    bbox: [36.55, -0.80, 36.90, -0.15],
    center: [-0.475, 36.725],
    zoom: 11,
    description:
      'Critical Nairobi & Tana watershed range scheduled for Phase 2 multi-sensor monitoring.',
  },
};

export const MONITORING_SCOPES = {
  pilot: {
    id: 'pilot',
    label: 'Sector Patrol (25 km²)',
    shortLabel: '25 km² Sector',
    area_km2: 25,
    bbox: [35.885, -0.515, 35.945, -0.455], // [minLng, minLat, maxLng, maxLat]
    center: [-0.485, 35.915],
    zoom: 13,
  },
  block: {
    id: 'block',
    label: 'Eastern Mau Block (250 km²)',
    shortLabel: '250 km² Block',
    area_km2: 250,
    bbox: [35.80, -0.60, 36.02, -0.38],
    center: [-0.49, 35.91],
    zoom: 11,
  },
  complex: {
    id: 'complex',
    label: 'Full Mau Complex (4,011 km²)',
    shortLabel: '4,011 km² Complex',
    area_km2: 4011,
    bbox: [35.40, -0.75, 36.05, -0.25],
    center: [-0.50, 35.725],
    zoom: 10,
  },
};

export const STATUS_META = {
  unverified: {
    label: 'Pending Review',
    shortLabel: 'Unverified',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  confirmed_clearing: {
    label: 'Human Verified',
    shortLabel: 'Confirmed Clearing',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  natural_fire: {
    label: 'Natural / Fire',
    shortLabel: 'Natural / Fire',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  false_alarm: {
    label: 'False Alarm',
    shortLabel: 'False Alarm',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
  },
};
