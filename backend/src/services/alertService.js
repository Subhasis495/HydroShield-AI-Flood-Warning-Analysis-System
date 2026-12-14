const axios = require('axios');
const { User, Location, Prediction, RiverObservation } = require('../models');
const { getDummyRiverStage } = require('../utils/stationDummyData');
const {
  RESEND_API_KEY,
  ALERT_FROM_EMAIL,
  ALERT_RECIPIENT_EMAIL,
  HIGH_RISK_THRESHOLD,
  ALERT_COOLDOWN_HOURS
} = require('../config/env');

// In-memory cooldown tracker: { [location_id]: timestamp_last_sent_ms }
const alertCooldowns = new Map();

/**
 * Evaluates whether an emergency flood alert should be dispatched and sends it via Resend.
 * 
 * @param {Object} prediction - Prediction record { location_id, flood_probability, risk_level, horizon_hours, rainfall_summary, river_summary, model_version }
 * @param {Object} location - Location record { name, state, district, river_name }
 * @returns {Promise<Object>} Dispatch result
 */
const evaluateAndDispatchAlert = async (prediction, location, options = {}) => {
  const { bypassCooldown = false } = options;
  const prob = prediction.flood_probability;
  const isHighRisk = prob >= HIGH_RISK_THRESHOLD || prediction.risk_level === 'CRITICAL' || prediction.risk_level === 'HIGH';

  if (!isHighRisk) {
    return {
      dispatched: false,
      reason: `Flood probability (${prob}) is below alert threshold (${HIGH_RISK_THRESHOLD}).`
    };
  }

  if (!RESEND_API_KEY) {
    console.log(`[alertService] Alert condition met for ${location?.name || prediction.location_id} (P=${prob}), but RESEND_API_KEY is not configured.`);
    return {
      dispatched: false,
      reason: 'RESEND_API_KEY is not configured. Alert suppressed.'
    };
  }

  // Collect all verified registered users subscribed to email alerts
  const recipientSet = new Set();
  try {
    const subscribedUsers = await User.find({
      isEmailVerified: true,
      'notificationPreferences.emailAlerts': { $ne: false }
    }).select('email');

    for (const u of subscribedUsers) {
      if (u.email) recipientSet.add(u.email.trim().toLowerCase());
    }
  } catch (dbErr) {
    console.warn(`[alertService] Could not query registered users: ${dbErr.message}`);
  }

  if (ALERT_RECIPIENT_EMAIL) {
    recipientSet.add(ALERT_RECIPIENT_EMAIL.trim().toLowerCase());
  }

  const recipients = Array.from(recipientSet);
  if (recipients.length === 0) {
    console.log(`[alertService] Alert condition met, but no registered user emails or ALERT_RECIPIENT_EMAIL configured.`);
    return {
      dispatched: false,
      reason: 'No registered user emails or ALERT_RECIPIENT_EMAIL configured.'
    };
  }

  // Check cooldown to avoid inbox flooding
  const now = Date.now();
  const cooldownMs = ALERT_COOLDOWN_HOURS * 60 * 60 * 1000;
  const lastAlertTime = alertCooldowns.get(prediction.location_id) || 0;

  if (!bypassCooldown && now - lastAlertTime < cooldownMs) {
    const remainingMins = Math.ceil((cooldownMs - (now - lastAlertTime)) / (60 * 1000));
    console.log(`[alertService] Cooldown active for ${prediction.location_id}. Next alert allowed in ${remainingMins} mins.`);
    return {
      dispatched: false,
      reason: `Alert cooldown active. ${remainingMins} minutes remaining.`
    };
  }

  const locationTitle = `${location?.name || prediction.location_id}, ${location?.district || ''} (${location?.state || ''})`;
  const riverTitle = location?.river_name ? `River: ${location.river_name}` : '';
  const currentWater = prediction.river_summary?.current_level != null ? `${prediction.river_summary.current_level} m` : 'N/A';
  const dangerLevel = prediction.river_summary?.danger_level != null ? `${prediction.river_summary.danger_level} m` : 'N/A';
  const rainfall24h = prediction.rainfall_summary?.accum_24h != null ? `${prediction.rainfall_summary.accum_24h} mm` : 'N/A';

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; color: #f8fafc; border-radius: 8px; overflow: hidden; border: 1px solid #dc2626;">
      <div style="background: #991b1b; padding: 20px; text-align: center;">
        <h1 style="margin: 0; color: #ffffff; font-size: 24px; letter-spacing: 1px;">⚠️ EMERGENCY FLOOD WARNING</h1>
        <p style="margin: 5px 0 0; color: #fecaca; font-size: 14px;">HydroShield AI Automated Hydrological Early Warning System</p>
      </div>
      <div style="padding: 24px;">
        <div style="background: #1e293b; border-left: 4px solid #ef4444; padding: 14px; margin-bottom: 20px; border-radius: 4px;">
          <h2 style="margin: 0 0 6px; color: #f87171; font-size: 18px;">Risk Level: ${prediction.risk_level} (${(prob * 100).toFixed(1)}% Probability)</h2>
          <p style="margin: 0; font-size: 14px; color: #cbd5e1;">Target Horizon: <strong>Within Next ${prediction.horizon_hours || 6} Hours</strong></p>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; border-bottom: 1px solid #334155;">Location:</td>
            <td style="padding: 8px 0; color: #f8fafc; font-weight: bold; border-bottom: 1px solid #334155;">${locationTitle}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; border-bottom: 1px solid #334155;">Hydrological Basin:</td>
            <td style="padding: 8px 0; color: #f8fafc; border-bottom: 1px solid #334155;">${riverTitle || 'Monitored Catchment'}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; border-bottom: 1px solid #334155;">Current Water Stage:</td>
            <td style="padding: 8px 0; color: #f8fafc; border-bottom: 1px solid #334155;">${currentWater} (Danger: ${dangerLevel})</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; border-bottom: 1px solid #334155;">Accumulated Rainfall (24h):</td>
            <td style="padding: 8px 0; color: #f8fafc; border-bottom: 1px solid #334155;">${rainfall24h}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8; border-bottom: 1px solid #334155;">Inference Model:</td>
            <td style="padding: 8px 0; color: #38bdf8; font-family: monospace; border-bottom: 1px solid #334155;">${prediction.model_version}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #94a3b8;">Issued At (UTC):</td>
            <td style="padding: 8px 0; color: #f8fafc;">${new Date().toISOString()}</td>
          </tr>
        </table>

        <div style="background: #1e293b; padding: 12px; border-radius: 6px; font-size: 12px; color: #94a3b8; text-align: center;">
          This is an automated advisory generated by HydroShield AI based on near-real-time hydrological observations. Immediate verification with local disaster management authorities is advised.
        </div>
      </div>
    </div>
  `;

  try {
    const res = await axios.post('https://api.resend.com/emails', {
      from: ALERT_FROM_EMAIL,
      to: recipients,
      subject: `🚨 [HydroShield ALERT] ${prediction.risk_level} Flood Risk Detected - ${location?.name || prediction.location_id}`,
      html: htmlContent
    }, {
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });

    alertCooldowns.set(prediction.location_id, now);
    console.log(`[alertService] Successfully dispatched emergency alert email via Resend to ${recipients.join(', ')} (ID: ${res.data?.id})`);

    return {
      dispatched: true,
      emailId: res.data?.id,
      recipients,
      risk_level: prediction.risk_level,
      flood_probability: prob
    };
  } catch (err) {
    const errDetail = err.response?.data?.message || err.message;
    console.error(`[alertService] Failed to send email via Resend: ${errDetail}`);
    return {
      dispatched: false,
      error: errDetail
    };
  }
};

/**
 * Returns active in-app flood advisory banners for an authenticated user,
 * respecting their `notificationPreferences.inAppAlerts` setting.
 *
 * @param {Object} user - Authenticated User document
 * @returns {Promise<{ enabled: boolean, alerts: Array }>}
 */
const getInAppAlertsForUser = async (user) => {
  const enabled = user?.notificationPreferences?.inAppAlerts !== false;
  if (!enabled) {
    return { enabled: false, alerts: [] };
  }

  const locations = await Location.find({ active: true });
  const preferredLoc = (user?.preferredLocation || '').trim().toLowerCase();

  const evaluations = await Promise.all(
    locations.map(async (loc) => {
      const [pred, river] = await Promise.all([
        Prediction.findOne({ location_id: loc.location_id }).sort({ prediction_time: -1 }),
        RiverObservation.findOne({ location_id: loc.location_id }).sort({ timestamp: -1 })
      ]);

      const dummy = getDummyRiverStage(loc.location_id);
      const waterLevel = river?.water_level != null ? river.water_level : dummy.water_level;
      const warningLevel = river?.warning_level ?? dummy.warning_level;
      const dangerLevel = river?.danger_level ?? dummy.danger_level;

      let prob = pred ? pred.flood_probability : 0.05;
      let risk = pred ? pred.risk_level : 'LOW';

      if (waterLevel >= dangerLevel && risk !== 'CRITICAL') {
        risk = 'CRITICAL';
        prob = Math.max(prob, 0.91);
      } else if (waterLevel >= warningLevel && (risk === 'LOW' || risk === 'MODERATE')) {
        risk = 'HIGH';
        prob = Math.max(prob, 0.68);
      }

      const isAlert = risk === 'CRITICAL' || risk === 'HIGH' || prob >= HIGH_RISK_THRESHOLD;
      if (!isAlert) return null;

      const isPreferred =
        Boolean(preferredLoc) &&
        (loc.location_id.toLowerCase() === preferredLoc || loc.name.toLowerCase() === preferredLoc);

      return {
        id: `${loc.location_id}:${risk}`,
        location_id: loc.location_id,
        name: loc.name,
        state: loc.state,
        district: loc.district,
        river_name: loc.river_name,
        risk_level: risk,
        flood_probability: prob,
        horizon_hours: pred?.horizon_hours || 6,
        water_level: waterLevel,
        warning_level: warningLevel,
        danger_level: dangerLevel,
        is_preferred_location: isPreferred,
        timestamp: pred?.prediction_time || loc.updated_at || new Date()
      };
    })
  );

  const alerts = evaluations
    .filter(Boolean)
    .sort((a, b) => {
      if (a.is_preferred_location !== b.is_preferred_location) {
        return a.is_preferred_location ? -1 : 1;
      }
      if (a.risk_level !== b.risk_level) {
        return a.risk_level === 'CRITICAL' ? -1 : 1;
      }
      return b.flood_probability - a.flood_probability;
    });

  return { enabled: true, alerts };
};

module.exports = { evaluateAndDispatchAlert, getInAppAlertsForUser };

