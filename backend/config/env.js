const dotenv = require('dotenv');

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173'];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const maxFileSizeMb = Number(process.env.MAX_FILE_SIZE_MB || 10);

const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendOrigins: parseOrigins(process.env.FRONTEND_URL),
  supabaseUrl: process.env.SUPABASE_URL || '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'ciphercloud-encrypted-files',
  encryptionMasterKey: process.env.ENCRYPTION_MASTER_KEY || '',
  maxFileSizeMb: Number.isFinite(maxFileSizeMb) && maxFileSizeMb > 0 ? maxFileSizeMb : 10,
  maxFileSizeBytes: (Number.isFinite(maxFileSizeMb) && maxFileSizeMb > 0 ? maxFileSizeMb : 10) * 1024 * 1024,
  demoOwnerScope: process.env.DEMO_OWNER_SCOPE || 'single-user-demo',
};

module.exports = env;
