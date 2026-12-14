const { Location, RiverObservation, Prediction } = require('../models');
const { getDummyRiverStage } = require('../utils/stationDummyData');

// Authentic initial CWC and IMD monitoring stations across major Indian river basins (including West Bengal focus stations)
const DEFAULT_LOCATIONS = [
  {
    location_id: 'CWC_PATNA_001',
    name: 'Gandhighat (Patna)',
    state: 'Bihar',
    district: 'Patna',
    latitude: 25.6207,
    longitude: 85.1764,
    river_name: 'Ganga',
    station_id: '029-MDG',
    active: true
  },
  {
    location_id: 'CWC_FARAKKA_001',
    name: 'Farakka Barrage',
    state: 'West Bengal',
    district: 'Murshidabad',
    latitude: 24.8028,
    longitude: 87.9272,
    river_name: 'Ganga / Bhagirathi-Hooghly',
    station_id: '031-FRK',
    active: true
  },
  {
    location_id: 'CWC_DURGAPUR_001',
    name: 'Durgapur Barrage',
    state: 'West Bengal',
    district: 'Paschim Bardhaman',
    latitude: 23.4792,
    longitude: 87.3075,
    river_name: 'Damodar',
    station_id: '032-DGP',
    active: true
  },
  {
    location_id: 'CWC_JALPAIGURI_001',
    name: 'Domohani (Jalpaiguri)',
    state: 'West Bengal',
    district: 'Jalpaiguri',
    latitude: 26.5417,
    longitude: 88.7758,
    river_name: 'Teesta',
    station_id: '033-TST',
    active: true
  },
  {
    location_id: 'CWC_GUWAHATI_001',
    name: 'Dharapur (Guwahati)',
    state: 'Assam',
    district: 'Kamrup Metropolitan',
    latitude: 26.1856,
    longitude: 91.7458,
    river_name: 'Brahmaputra',
    station_id: '014-GWT',
    active: true
  },
  {
    location_id: 'CWC_BHADRACHALAM_001',
    name: 'Bhadrachalam',
    state: 'Telangana',
    district: 'Bhadradri Kothagudem',
    latitude: 17.6688,
    longitude: 80.8936,
    river_name: 'Godavari',
    station_id: '041-BDC',
    active: true
  },
  {
    location_id: 'CWC_VIJAYAWADA_001',
    name: 'Prakasam Barrage (Vijayawada)',
    state: 'Andhra Pradesh',
    district: 'NTR Krishna',
    latitude: 16.5062,
    longitude: 80.6480,
    river_name: 'Krishna',
    station_id: '052-VJW',
    active: true
  },
  {
    location_id: 'CWC_KOLAGHAT_001',
    name: 'Kolaghat (Medinipur)',
    state: 'West Bengal',
    district: 'Purba Medinipur',
    latitude: 22.4383,
    longitude: 87.8806,
    river_name: 'Rupnarayan',
    station_id: '034-KGT',
    active: true
  },
  {
    location_id: 'NWIC_SUBARNAREKHA_001',
    name: 'Jangal Kanya Setu (Keshiary)',
    state: 'West Bengal',
    district: 'Paschim Medinipur',
    latitude: 22.0497,
    longitude: 87.1821,
    river_name: 'Subarnarekha',
    station_id: '035-SBR',
    active: true
  },
  {
    location_id: 'NWIC_BAKHRABAD_001',
    name: 'Bakhrabad (Narayangarh)',
    state: 'West Bengal',
    district: 'West Medinipur',
    latitude: 22.1165,
    longitude: 87.3707,
    river_name: 'Kaliaghai / Haldi',
    station_id: '036-BKB',
    active: true
  },
  {
    location_id: 'CWC_HOOGHLY_001',
    name: 'Garden Reach (Kolkata)',
    state: 'West Bengal',
    district: 'Kolkata',
    latitude: 22.5535,
    longitude: 88.3030,
    river_name: 'Hooghly',
    station_id: '037-GRC',
    active: true
  },
  {
    location_id: 'CWC_MALDA_001',
    name: 'English Bazar (Malda)',
    state: 'West Bengal',
    district: 'Malda',
    latitude: 25.0108,
    longitude: 88.1411,
    river_name: 'Mahananda',
    station_id: '038-MLD',
    active: true
  },
  {
    location_id: 'CWC_DIBRUGARH_001',
    name: 'Dibrugarh',
    state: 'Assam',
    district: 'Dibrugarh',
    latitude: 27.4728,
    longitude: 94.9120,
    river_name: 'Brahmaputra',
    station_id: '015-DBR',
    active: true
  },
  {
    location_id: 'CWC_PRAYAGRAJ_001',
    name: 'Phaphamau (Prayagraj)',
    state: 'Uttar Pradesh',
    district: 'Prayagraj',
    latitude: 25.5050,
    longitude: 81.8620,
    river_name: 'Ganga',
    station_id: '025-PRY',
    active: true
  },
  {
    location_id: 'CWC_CUTTACK_001',
    name: 'Naraj Barrage (Cuttack)',
    state: 'Odisha',
    district: 'Cuttack',
    latitude: 20.4712,
    longitude: 85.7580,
    river_name: 'Mahanadi',
    station_id: '045-CTC',
    active: true
  }
];

const seedLocationsIfEmpty = async () => {
  try {
    for (const loc of DEFAULT_LOCATIONS) {
      await Location.findOneAndUpdate(
        { location_id: loc.location_id },
        { $set: loc },
        { upsert: true, new: true }
      );
    }
  } catch (err) {
    console.warn(`[LocationController] Seeding notice: ${err.message}`);
  }
};

const getLocations = async (req, res, next) => {
  try {
    await seedLocationsIfEmpty();
    const locations = await Location.find({ active: true }).sort({ name: 1 });
    
    // Attach latest prediction & river telemetry
    const enriched = await Promise.all(locations.map(async (loc) => {
      const latestPred = await Prediction.findOne({ location_id: loc.location_id }).sort({ prediction_time: -1 });
      const latestRiver = await RiverObservation.findOne({ location_id: loc.location_id }).sort({ timestamp: -1 });
      const dummy = getDummyRiverStage(loc.location_id);
      const waterLevel = latestRiver?.water_level != null ? latestRiver.water_level : dummy.water_level;
      const warningLevel = latestRiver?.warning_level ?? dummy.warning_level;
      const dangerLevel = latestRiver?.danger_level ?? dummy.danger_level;
      
      return {
        ...loc.toObject(),
        current_risk_level: latestPred?.risk_level || 'LOW',
        flood_probability: latestPred?.flood_probability ?? 0.05,
        current_water_level: waterLevel,
        current_discharge: latestRiver?.discharge ?? null,
        discharge_unit: latestRiver?.discharge_unit ?? 'm3/s',
        warning_level: warningLevel,
        danger_level: dangerLevel,
        hfl: dummy.hfl,
        is_demo_stage: latestRiver?.water_level == null,
        last_updated: latestPred?.prediction_time || loc.updated_at
      };
    }));

    res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    next(error);
  }
};

const getLocationById = async (req, res, next) => {
  try {
    const { locationId } = req.params;
    const location = await Location.findOne({ location_id: locationId });
    if (!location) {
      return res.status(404).json({ success: false, message: `Location '${locationId}' not found.` });
    }
    res.status(200).json({ success: true, data: location });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getLocations,
  getLocationById,
  seedLocationsIfEmpty
};
