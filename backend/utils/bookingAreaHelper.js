const mongoose = require("mongoose");
const Bike = require("../models/Bike");
const Cluster = require("../models/Cluster");

function normalizeAreaId(areaRef) {
  if (!areaRef) return null;
  if (typeof areaRef === "object" && areaRef._id) return areaRef._id;
  return areaRef;
}

/**
 * Builds a MongoDB area filter condition for Booking queries.
 * Uses booking.area_id snapshot first, falling back to bike_id/cluster_id
 * only for legacy documents where booking.area_id is null.
 */
async function buildBookingAreaCondition(scope) {
  if (!Array.isArray(scope) || scope.length === 0) return null;

  const normalizedScope = [];
  for (const id of scope) {
    normalizedScope.push(id);
    if (typeof id === "string" && mongoose.Types.ObjectId.isValid(id)) {
      normalizedScope.push(new mongoose.Types.ObjectId(id));
    }
  }

  const [areaBikes, areaClusters] = await Promise.all([
    Bike.find({ area_id: { $in: normalizedScope } }).select("_id").lean(),
    Cluster.find({ area_id: { $in: normalizedScope } }).select("_id").lean(),
  ]);

  const areaBikeIds = areaBikes.map((b) => b._id);
  const areaClusterIds = areaClusters.map((c) => c._id);

  return {
    $or: [
      { area_id: { $in: normalizedScope } },
      {
        area_id: null,
        $or: [
          { bike_id: { $in: areaBikeIds } },
          { cluster_id: { $in: areaClusterIds } },
        ],
      },
    ],
  };
}

/**
 * Resolves the effective Area ID for a booking (preferring booking.area_id snapshot).
 */
async function resolveBookingAreaId(booking) {
  if (!booking) return null;
  const snapshotId = normalizeAreaId(booking.area_id);
  if (snapshotId) return snapshotId;

  if (booking.bike_id) {
    if (typeof booking.bike_id === "object" && booking.bike_id.area_id) {
      return normalizeAreaId(booking.bike_id.area_id);
    }
    const bike = await Bike.findById(booking.bike_id).select("area_id").lean();
    if (bike?.area_id) return bike.area_id;
  }

  if (booking.cluster_id) {
    if (typeof booking.cluster_id === "object" && booking.cluster_id.area_id) {
      return normalizeAreaId(booking.cluster_id.area_id);
    }
    const cluster = await Cluster.findById(booking.cluster_id).select("area_id").lean();
    if (cluster?.area_id) return cluster.area_id;
  }

  return null;
}

module.exports = {
  normalizeAreaId,
  buildBookingAreaCondition,
  resolveBookingAreaId,
};
