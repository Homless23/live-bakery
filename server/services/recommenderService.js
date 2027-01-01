const mongoose = require('mongoose');
const Order = require('../models/Order');

// find top k available items most often ordered together with what's in the cart
async function getCoOccurringItems(cartIds, k = 3) {
  if (!Array.isArray(cartIds) || cartIds.length === 0) {
    return [];
  }

  const objectIds = cartIds
    .slice(0, 50)
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  if (objectIds.length === 0) {
    return [];
  }

  const totalMatchingOrders = await Order.countDocuments({
    status: { $in: ['Paid', 'Served'] },
    'items.item_id': { $in: objectIds },
  });

  if (totalMatchingOrders === 0) {
    return [];
  }

  const results = await Order.aggregate([
    {
      $match: {
        status: { $in: ['Paid', 'Served'] },
        'items.item_id': { $in: objectIds },
      },
    },
    { $unwind: '$items' },
    {
      $match: {
        'items.item_id': { $nin: objectIds },
      },
    },
    {
      $group: {
        _id: '$items.item_id',
        coOccurrenceCount: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'menuitems',
        localField: '_id',
        foreignField: '_id',
        as: 'menuItem',
      },
    },
    { $unwind: '$menuItem' },
    {
      $match: {
        'menuItem.is_available': true,
      },
    },
    {
      $addFields: {
        confidence: {
          $round: [{ $divide: ['$coOccurrenceCount', totalMatchingOrders] }, 2],
        },
      },
    },
    { $sort: { coOccurrenceCount: -1, 'menuItem.name': 1 } },
    { $limit: Math.min(20, Math.max(1, parseInt(k, 10) || 3)) },
    {
      $project: {
        _id: '$menuItem._id',
        name: '$menuItem.name',
        category: '$menuItem.category',
        base_price: '$menuItem.base_price',
        variants: '$menuItem.variants',
        is_veg: '$menuItem.is_veg',
        is_available: '$menuItem.is_available',
        image_url: '$menuItem.image_url',
        coOccurrenceCount: 1,
        confidence: 1,
      },
    },
  ]);

  return results;
}

module.exports = { getCoOccurringItems };
