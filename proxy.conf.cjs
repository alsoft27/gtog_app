module.exports = {
  '/api/**': {
    target: process.env.GTOG_API_TARGET ?? 'http://localhost:8080',
  },
};
