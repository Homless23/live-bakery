const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  actor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actor_email: { type: String, required: true },
  actor_role: { type: String, required: true },
  action: { type: String, required: true },
  target: { type: String, default: '' },
  details: { type: String, default: '' },
  created_at: { type: Date, default: Date.now },
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
