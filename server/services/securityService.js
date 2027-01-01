const crypto = require('crypto');
const Table = require('../models/Table');
const Settings = require('../models/Settings');

const EARTH_RADIUS_M = 6371000;

let geofenceEnabled = process.env.GEOFENCE_ENABLED === 'true';

async function loadGeofenceFromDB() {
  try {
    const settings = await Settings.findOne({ key: 'default' }).select('geofence_enabled').lean();
    if (settings && typeof settings.geofence_enabled === 'boolean') {
      geofenceEnabled = settings.geofence_enabled;
    }
  } catch {
    // Keep env default if DB is unavailable
  }
  return geofenceEnabled;
}

function isGeofenceEnabled() {
  return geofenceEnabled;
}

function setGeofenceEnabled(enabled) {
  geofenceEnabled = Boolean(enabled);
  Settings.findOneAndUpdate(
    { key: 'default' },
    { $set: { geofence_enabled: geofenceEnabled } },
    { upsert: true }
  ).catch(() => {});
  return geofenceEnabled;
}

function getRestaurantCoords() {
  return {
    lat: parseFloat(process.env.RESTAURANT_LAT || '27.7172'),
    lon: parseFloat(process.env.RESTAURANT_LON || '85.3240'),
    maxRadius: parseFloat(process.env.GEOFENCE_MAX_RADIUS || '50'),
  };
}

function generateSessionToken() {
  return crypto.randomBytes(16).toString('hex');
}

// check if the scanned token still matches the table's current session_token
async function validateSession(tableId, sessionToken) {
  if (!tableId || !sessionToken) return false;
  try {
    const table = await Table.findById(tableId).select('session_token').lean();
    if (!table) return false;
    return table.session_token === sessionToken;
  } catch {
    return false;
  }
}

// distance in meters between two GPS coordinates (Haversine formula)
function haversineDist(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_M * c;
}

// check if user is actually inside the restaurant radius
function checkRadius(lat, lon, maxRadius = 50) {
  if (typeof lat !== 'number' || typeof lon !== 'number' || Number.isNaN(lat) || Number.isNaN(lon)) {
    return false;
  }
  const { lat: restLat, lon: restLon } = getRestaurantCoords();
  const dist = haversineDist(lat, lon, restLat, restLon);
  return dist <= maxRadius;
}

module.exports = {
  validateSession,
  haversineDist,
  checkRadius,
  generateSessionToken,
  isGeofenceEnabled,
  setGeofenceEnabled,
  loadGeofenceFromDB,
  getRestaurantCoords,
};
