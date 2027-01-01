require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('./config/db');
const User = require('./models/User');

async function main() {
  const [, , email, newPassword] = process.argv;

  if (!email || !newPassword) {
    console.error('Usage: node resetAdmin.js <admin-email> <new-password>');
    process.exit(1);
  }
  if (newPassword.length < 6) {
    console.error('Error: Password must be at least 6 characters.');
    process.exit(1);
  }

  await connectDB();
  try {
    const user = await User.findOne({ email: email.toLowerCase().trim(), role: 'Admin' });
    if (!user) {
      console.error(`No Admin account found for ${email}`);
      process.exitCode = 1;
      return;
    }

    user.password_hash = await bcrypt.hash(newPassword, 10);
    user.active = true;
    await user.save();
    console.log(`Admin password reset successfully for ${user.email}`);
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('Reset failed:', err.message);
  process.exit(1);
});
