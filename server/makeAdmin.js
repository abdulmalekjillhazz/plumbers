import dotenv from 'dotenv';
import connectDB from './config/db.js';
import User from './models/User.js';

dotenv.config();

const emailArg = process.argv[2];
if (!emailArg) {
  console.error('Usage: node makeAdmin.js <user-email>');
  process.exit(1);
}

const run = async () => {
  await connectDB();
  const email = emailArg.trim().toLowerCase();
  const user = await User.findOneAndUpdate(
    { email },
    { $set: { role: 'superadmin', lockUntil: null, failedLoginAttempts: 0 } },
    { new: true }
  );

  if (!user) {
    console.error(`No user found with email: ${email}`);
    process.exit(1);
  }

  console.log(`Promoted ${user.email} (${user.name}) to superadmin.`);
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
