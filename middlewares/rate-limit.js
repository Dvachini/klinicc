const buckets = new Map();
export const rateLimit = ({ limit = 10, windowMs = 60_000 } = {}) => (req, res, next) => {
  const key = `${req.ip}:${req.path}`; const now = Date.now(); const hits = (buckets.get(key) || []).filter((time) => time > now - windowMs);
  if (hits.length >= limit) return res.status(429).json({ msg: 'Terlalu banyak percubaan. Cuba lagi kemudian.' });
  hits.push(now); buckets.set(key, hits); return next();
};
