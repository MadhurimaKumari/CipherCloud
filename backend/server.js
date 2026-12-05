const app = require('./app');
const env = require('./config/env');
const logger = require('./utils/logger');

app.listen(env.port, () => {
  logger.info('CipherCloud backend server started', {
    port: env.port,
    nodeEnv: env.nodeEnv,
    allowedOrigins: env.frontendOrigins,
    storageBucket: env.supabaseStorageBucket,
  });
});
