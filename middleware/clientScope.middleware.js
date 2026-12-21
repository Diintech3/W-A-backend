const mongoose = require('mongoose');
const User = require('../models/User');

const clientScope = async (req, res, next) => {
  req.targetUserId = req.user ? req.user._id : null;

  try {
    if (
      req.user &&
      (req.user.role === 'admin' || req.user.role === 'superadmin') &&
      req.headers['x-client-id']
    ) {
      const clientId = String(req.headers['x-client-id']).trim();
      if (!mongoose.Types.ObjectId.isValid(clientId)) {
        return res.status(400).json({ success: false, message: 'Invalid x-client-id header' });
      }

      if (req.user.role === 'admin') {
        const client = await User.findOne({ _id: clientId, parentAdmin: req.user._id }).select('_id');
        if (!client) {
          return res.status(403).json({
            success: false,
            message: 'Access denied: Client does not belong to your agency',
          });
        }
      }

      req.targetUserId = clientId;
    }

    next();
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message || 'Client scope check failed' });
  }
};

module.exports = clientScope;
