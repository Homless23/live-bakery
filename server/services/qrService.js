const QRCode = require('qrcode');

// build QR png with the table url and active session token
async function generateQR(tableNumber, tableId, sessionToken) {
  const rawClientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
  const clientUrl = rawClientUrl.replace(/\/+$/, '');
  const targetUrl = `${clientUrl}/table/${tableId}?token=${sessionToken}&t=${tableNumber}`;
  return QRCode.toDataURL(targetUrl, {
    width: 320,
    margin: 2,
    color: {
      dark: '#1B365D',
      light: '#FFFFFF',
    },
  });
}

module.exports = { generateQR };
