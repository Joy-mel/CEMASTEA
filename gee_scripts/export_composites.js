// =========================================================================
// 1. SELECT STUDY AREA (Run once for Mau, then once for Rondônia Benchmark)
// =========================================================================
var roi = ee.Geometry.Rectangle([35.40, -0.75, 36.05, -0.25]); // Mau Forest Complex
var site_name = 'kenya_mau';
var target_crs = 'EPSG:32736'; // UTM 36S
var before_start = '2023-01-01'; var before_end = '2023-04-01';
var after_start  = '2026-01-01'; var after_end  = '2026-04-01';

// --- Uncomment below for Rondônia Benchmark (Brazil) ---
// var roi = ee.Geometry.Rectangle([-63.50, -10.50, -62.50, -9.50]);
// var site_name = 'benchmark_rondonia';
// var target_crs = 'EPSG:32720'; // UTM 20S
// var before_start = '2023-06-01'; var before_end = '2023-09-01';
// var after_start  = '2025-06-01'; var after_end  = '2025-09-01';

Map.centerObject(roi, 10);
Map.addLayer(roi, {color: 'red'}, 'Study Area');

// =========================================================================
// 2. SENTINEL-2 BI-TEMPORAL MEDIAN COMPOSITES (Cloud Score+ >= 0.60)
// =========================================================================
var bands = ['B2', 'B3', 'B4', 'B8', 'B11', 'B12'];

function getS2Composite(startDate, endDate) {
  var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
    .filterBounds(roi).filterDate(startDate, endDate);
  var cs = ee.ImageCollection('GOOGLE/CLOUD_SCORE_PLUS/V1/S2_HARMONIZED')
    .filterBounds(roi).filterDate(startDate, endDate);
  return s2.linkCollection(cs, ['cs_cdf'])
    .map(function(img) { return img.updateMask(img.select('cs_cdf').gte(0.60)); })
    .select(bands).median().clip(roi);
}

var s2_before = getS2Composite(before_start, before_end);
var s2_after  = getS2Composite(after_start, after_end);

// =========================================================================
// 3. HANSEN GFC v1.13 LABELS (2023, 2024 & 2025 Loss)
// =========================================================================
var gfc = ee.Image('UMD/hansen/global_forest_change_2025_v1_13').clip(roi);
var forest_mask = gfc.select('treecover2000').gte(30);
var ly = gfc.select('lossyear');
var hansen_loss = ly.eq(23).or(ly.eq(24)).or(ly.eq(25));
var hansen_label = ee.Image(0)
  .where(forest_mask.and(hansen_loss), 1)
  .rename('hansen_label');

// =========================================================================
// 4. GFW ALERTS (RADD Radar + GFW Integrated Alerts at 10m)
// =========================================================================
var radd = ee.ImageCollection('projects/radar-wur/raddalert/v1')
  .filterBounds(roi).filterMetadata('layer', 'equals', 'alert').mosaic().clip(roi);
var radd_label = radd.select('Date').gte(23001).and(radd.select('Date').lte(25365))
  .unmask(0).rename('radd_label');

var gfw_int = ee.Image('projects/forma-250/assets/gfw_integrated_alerts/default_latest').clip(roi);

// =========================================================================
// 5. EXPORT ALIGNED 10M STACKS TO GOOGLE DRIVE
// =========================================================================
function exportLayer(image, description, scale) {
  Export.image.toDrive({
    image: image.toFloat(),
    description: site_name + '_' + description,
    folder: 'deforestation_cnn_data',
    region: roi,
    scale: scale,
    crs: target_crs,
    maxPixels: 1e10
  });
}

exportLayer(s2_before,    'S2_before',      10);
exportLayer(s2_after,     'S2_after',       10);
exportLayer(hansen_label, 'label_hansen',   10);
exportLayer(radd_label,   'label_radd',     10);
exportLayer(gfw_int,      'gfw_integrated', 10);
