export const STUDY_SITES = {
  kenya_mau: {
    id: 'kenya_mau',
    label: 'Eastern Mau — Pilot Zone',
    name: 'Mau Forest Complex',
    status: 'Active Pilot',
    crs: 'EPSG:32736',
    bbox: [35.40, -0.75, 36.05, -0.25], // [minLng, minLat, maxLng, maxLat] from configs/sites.yaml
    center: [-0.4875, 35.9145],
    zoom: 14,
    monitoredKm2: 25,
    description:
      'Active 10 m Sentinel-2 + Sentinel-1 SAR pilot sector protecting the Njoro & Mara headwaters.',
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
    monitoredKm2: 0,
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
    monitoredKm2: 0,
    description:
      'Critical Nairobi & Tana watershed range scheduled for Phase 2 multi-sensor monitoring.',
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
