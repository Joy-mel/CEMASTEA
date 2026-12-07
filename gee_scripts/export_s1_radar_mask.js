// ============================================================================
// CEMASTEA: Sentinel-1 SAR Deforestation Mask (RADD Replacement for Mau Forest)
// Synced with export_composites.js (Jan-Mar 2023 vs Jan-Mar 2026, EPSG:32736)
// ============================================================================

var roi = ee.Geometry.Rectangle([35.40, -0.75, 36.05, -0.25]); // Mau Forest Complex
var site_name     = 'kenya_mau';
var target_crs    = 'EPSG:32736'; // UTM 36S
var EXPORT_FOLDER = 'deforestation_cnn_data';

var before_start = '2023-01-01';
var before_end   = '2023-04-01';
var after_start  = '2026-01-01';
var after_end    = '2026-04-01';

// Tunable radar thresholds
var DVH_THRESH = -1.5; // dB drop in cross-pol VH (canopy volume loss)
var DVV_THRESH = -1.0; // dB drop in co-pol VV
var SPECKLE_M  = 20;   // 20m focal median spatial filter
var MIN_CANOPY = 30;   // >=30% Hansen year-2000 tree cover
var MIN_PIXELS = 5;    // >=5 connected 10m pixels (~0.05 ha)

// 1. LOAD SENTINEL-1 GRD (IW MODE, DUAL-POL VV + VH, 10m)
var s1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(roi)
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VH'))
  .select(['VV', 'VH']);

// Differencing per orbit pass prevents terrain viewing-angle artifacts on Mau Escarpment
function getPassDelta(passName) {
  var passCol   = s1.filter(ee.Filter.eq('orbitProperties_pass', passName));
  var beforeCol = passCol.filterDate(before_start, before_end);
  var afterCol  = passCol.filterDate(after_start, after_end);

  print(passName + ' scenes (before / after):', beforeCol.size(), afterCol.size());

  var hasBoth   = beforeCol.size().gt(0).and(afterCol.size().gt(0));
  var beforeImg = beforeCol.median().focal_median(SPECKLE_M, 'circle', 'meters');
  var afterImg  = afterCol.median().focal_median(SPECKLE_M, 'circle', 'meters');
  var delta     = afterImg.subtract(beforeImg).rename(['dVV', 'dVH']).toFloat();

  var empty = ee.Image.constant([0, 0]).rename(['dVV', 'dVH']).toFloat().updateMask(ee.Image(0));
  return ee.Image(ee.Algorithms.If(hasBoth, delta, empty));
}

var deltaDB = ee.ImageCollection([
  getPassDelta('DESCENDING'),
  getPassDelta('ASCENDING')
]).mean().clip(roi);

// 2. HANSEN GFC v1.13 BASELINE FOREST MASK (EXCLUDING PRE-2023 LOSS)
var hansen        = ee.Image('UMD/hansen/global_forest_change_2025_v1_13');
var lossYear       = hansen.select('lossyear').unmask(0);
var priorLoss      = lossYear.gt(0).and(lossYear.lt(23)); // Loss before 2023
var forestBaseline = hansen.select('treecover2000').gte(MIN_CANOPY).and(priorLoss.not());
var hansenRefLoss  = lossYear.eq(23).or(lossYear.eq(24)).or(lossYear.eq(25)).and(forestBaseline);

// 3. THRESHOLD + MINIMUM MAPPING UNIT FILTER
var rawLoss = deltaDB.select('dVH').lt(DVH_THRESH)
  .and(deltaDB.select('dVV').lt(DVV_THRESH))
  .and(forestBaseline);

var s1RadarMask = rawLoss.selfMask()
  .connectedPixelCount(100, true)
  .gte(MIN_PIXELS)
  .unmask(0)
  .clip(roi)
  .toFloat()
  .rename('s1_radar_loss');

// 4. VISUAL SANITY CHECK
Map.centerObject(roi, 11);
Map.addLayer(forestBaseline.selfMask().clip(roi), {palette: ['1b5e20']}, 'Forest Baseline (>=30%)', false);
Map.addLayer(deltaDB.select('dVH'), {min: -4, max: 2, palette: ['red', 'white', 'blue']}, 'S1 dVH (dB)', false);
Map.addLayer(hansenRefLoss.selfMask().clip(roi), {palette: ['yellow']}, 'Hansen Loss 2023-2025 (Ref)', true);
Map.addLayer(s1RadarMask.selfMask(), {palette: ['ff00ff']}, 'S1 Radar Loss Mask', true);

// 5. EXPORT TO GOOGLE DRIVE
Export.image.toDrive({
  image: s1RadarMask,
  description: site_name + '_label_s1_radar',
  folder: EXPORT_FOLDER,
  region: roi,
  scale: 10,
  crs: target_crs,
  maxPixels: 1e10
});
