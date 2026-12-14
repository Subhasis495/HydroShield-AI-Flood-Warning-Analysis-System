/**
 * Dedicated Demo / Dummy Water Stage Data per Monitoring Station.
 * Used ONLY when upstream CWC / NWIC river stage (`water_level`) is unavailable.
 * Clearly flagged with `is_demo_stage: true` so it is never mistaken for live CWC sensor data.
 */

const STATION_DUMMY_STAGE = {
  CWC_PATNA_001: {
    water_level: 47.85,
    warning_level: 48.60,
    danger_level: 49.60,
    hfl: '50.52 m (Aug 2016)'
  },
  CWC_FARAKKA_001: {
    water_level: 22.85,
    warning_level: 22.25,
    danger_level: 24.50,
    hfl: '25.14 m (Sep 1998)'
  },
  CWC_DURGAPUR_001: {
    water_level: 62.40,
    warning_level: 64.00,
    danger_level: 65.20,
    hfl: '66.10 m (Sep 2000)'
  },
  CWC_JALPAIGURI_001: {
    water_level: 85.98,
    warning_level: 85.65,
    danger_level: 85.95,
    hfl: '86.62 m (Oct 2023)'
  },
  CWC_GUWAHATI_001: {
    water_level: 48.95,
    warning_level: 48.68,
    danger_level: 49.68,
    hfl: '51.46 m (Jul 2004)'
  },
  CWC_BHADRACHALAM_001: {
    water_level: 13.10,
    warning_level: 13.72,
    danger_level: 16.15,
    hfl: '21.70 m (Aug 1986)'
  },
  CWC_VIJAYAWADA_001: {
    water_level: 15.80,
    warning_level: 17.00,
    danger_level: 18.30,
    hfl: '20.40 m (Oct 2009)'
  },
  CWC_KOLAGHAT_001: {
    water_level: 5.45,
    warning_level: 5.80,
    danger_level: 6.40,
    hfl: '7.12 m (Sep 2021)'
  },
  NWIC_SUBARNAREKHA_001: {
    water_level: 12.47,
    warning_level: 14.20,
    danger_level: 15.50,
    hfl: '16.85 m (Aug 2022)'
  },
  NWIC_BAKHRABAD_001: {
    water_level: 7.90,
    warning_level: 8.50,
    danger_level: 9.40,
    hfl: '10.30 m (Sep 2021)'
  },
  CWC_HOOGHLY_001: {
    water_level: 5.15,
    warning_level: 5.60,
    danger_level: 6.20,
    hfl: '6.90 m (May 2020)'
  },
  CWC_MALDA_001: {
    water_level: 20.60,
    warning_level: 20.00,
    danger_level: 21.00,
    hfl: '22.35 m (Aug 2017)'
  },
  CWC_DIBRUGARH_001: {
    water_level: 105.10,
    warning_level: 104.80,
    danger_level: 105.70,
    hfl: '106.48 m (Sep 1998)'
  },
  CWC_PRAYAGRAJ_001: {
    water_level: 82.15,
    warning_level: 83.73,
    danger_level: 84.73,
    hfl: '88.03 m (Sep 1978)'
  },
  CWC_CUTTACK_001: {
    water_level: 25.30,
    warning_level: 26.41,
    danger_level: 27.41,
    hfl: '29.20 m (Aug 2011)'
  }
};

const getDummyRiverStage = (locationId) => {
  const entry = STATION_DUMMY_STAGE[locationId];
  if (entry) {
    return { ...entry, is_demo_stage: true };
  }
  return {
    water_level: 46.50,
    warning_level: 48.00,
    danger_level: 49.00,
    hfl: '50.10 m (Historical)',
    is_demo_stage: true
  };
};

module.exports = { STATION_DUMMY_STAGE, getDummyRiverStage };
