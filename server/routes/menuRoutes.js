const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const MenuItem = require('../models/MenuItem');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/security');
const { emitStockUpdate } = require('../services/socketGateway');

const router = express.Router();
router.param('id', validateObjectIdParam);

function pickMenuFields(body) {
  const fields = {};
  if (typeof body.name === 'string') fields.name = body.name.trim();
  if (typeof body.category === 'string') fields.category = body.category.trim();
  if (typeof body.base_price === 'number' && body.base_price >= 0) fields.base_price = body.base_price;
  if (Array.isArray(body.variants)) {
    fields.variants = body.variants
      .filter((v) => v && typeof v.label === 'string' && typeof v.price === 'number' && v.price >= 0)
      .map((v) => ({ label: v.label.trim(), price: v.price }));
  }
  if (typeof body.is_veg === 'boolean') fields.is_veg = body.is_veg;
  if (typeof body.is_available === 'boolean') fields.is_available = body.is_available;
  if (typeof body.image_url === 'string') {
    const trimmed = body.image_url.trim();
    if (!trimmed || /^(https?:\/\/|\/(?!\/))/i.test(trimmed)) {
      fields.image_url = trimmed;
    }
  }
  if (typeof body.description === 'string') fields.description = body.description.trim();
  return fields;
}

// GET /api/menu
router.get('/', async (req, res) => {
  try {
    const { category, veg, search } = req.query;
    const filter = {};
    if (typeof category === 'string' && category !== 'All') filter.category = category;
    if (veg === 'true') filter.is_veg = true;
    if (veg === 'false') filter.is_veg = false;
    if (typeof search === 'string' && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.name = { $regex: escaped, $options: 'i' };
    }

    const items = await MenuItem.find(filter).sort({ category: 1, name: 1 }).lean();
    return res.json({ items });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/menu/upload-image (Admin)
router.post('/upload-image', authenticate, authorize('Admin'), async (req, res) => {
  try {
    const { dataUrl } = req.body;
    if (typeof dataUrl !== 'string') {
      return res.status(400).json({ message: 'Image dataUrl is required' });
    }
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      return res.status(400).json({ message: 'Only PNG, JPEG, or WebP images are allowed' });
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
      return res.status(400).json({ message: 'Image must be under 2MB' });
    }

    // Verify file magic bytes match claimed image type
    const isPng =
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47;
    const isJpeg =
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
    const isWebp =
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP';
    if ((ext === 'png' && !isPng) || (ext === 'jpg' && !isJpeg) || (ext === 'webp' && !isWebp)) {
      return res.status(400).json({ message: 'Uploaded file contents do not match declared image format' });
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const cloudKey = process.env.CLOUDINARY_API_KEY;
    const cloudSecret = process.env.CLOUDINARY_API_SECRET;
    if (cloudName && cloudKey && cloudSecret) {
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = 'smartqr-menu';
      const sigBase = `folder=${folder}&timestamp=${timestamp}${cloudSecret}`;
      const signature = crypto.createHash('sha1').update(sigBase).digest('hex');

      const form = new URLSearchParams();
      form.set('file', dataUrl);
      form.set('api_key', cloudKey);
      form.set('timestamp', String(timestamp));
      form.set('folder', folder);
      form.set('signature', signature);

      const uploadResp = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
        }
      );
      const uploadData = await uploadResp.json();
      if (!uploadResp.ok || !uploadData.secure_url) {
        return res.status(502).json({
          message: uploadData?.error?.message || 'Cloud image upload failed',
        });
      }
      return res.status(201).json({ image_url: uploadData.secure_url });
    }

    const uploadsDir = path.join(__dirname, '..', 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });
    const filename = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(uploadsDir, filename), buffer);

    return res.status(201).json({ image_url: `/uploads/${filename}` });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/menu (Admin)
router.post('/', authenticate, authorize('Admin'), async (req, res) => {
  try {
    const item = await MenuItem.create(pickMenuFields(req.body));
    emitStockUpdate(item);
    return res.status(201).json({ item });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

// PUT /api/menu/:id (Admin)
router.put('/:id', authenticate, authorize('Admin'), async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndUpdate(req.params.id, pickMenuFields(req.body), {
      new: true,
      runValidators: true,
    });
    if (!item) return res.status(404).json({ message: 'Menu item not found' });
    emitStockUpdate(item);
    return res.json({ item });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

// DELETE /api/menu/:id (Admin)
router.delete('/:id', authenticate, authorize('Admin'), async (req, res) => {
  try {
    const item = await MenuItem.findByIdAndDelete(req.params.id);
    if (!item) return res.status(404).json({ message: 'Menu item not found' });
    return res.json({ ok: true, id: req.params.id });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PATCH /api/menu/:id/stock (Kitchen | Admin)
router.patch('/:id/stock', authenticate, authorize('Kitchen', 'Admin'), async (req, res) => {
  try {
    const existing = await MenuItem.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Menu item not found' });

    const nextAvailable =
      typeof req.body.is_available === 'boolean'
        ? req.body.is_available
        : !existing.is_available;

    existing.is_available = nextAvailable;
    await existing.save();

    emitStockUpdate(existing);
    return res.json({ item: existing });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
