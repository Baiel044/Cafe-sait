// PM2 менен иштетүү (Docker'сиз VPS): pm2 start ecosystem.config.cjs && pm2 save
// Эскертүү: Socket.IO бир процессте иштейт (cluster режими үчүн redis-adapter керек).
module.exports = {
  apps: [
    {
      name: 'cafe-api',
      script: 'src/index.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      env: { NODE_ENV: 'production' },
      max_memory_restart: '400M',
      time: true,
    },
  ],
};
