export default async function handler(req, res) {
  const base = process.env.RAILWAY_API_URL;
  const token = process.env.FACTORYIQ_TOKEN;
  if (!base || !token) return res.status(503).json({error:'Service not configured'});
  const path = Array.isArray(req.query.path) ? req.query.path.join('/') : req.query.path;
  if (!path || !/^(workspace|health|projects|production|quality|inventory|service|documents)(\/\d+)?$/.test(path)) return res.status(404).json({error:'Not found'});
  if (!['GET','POST','PUT'].includes(req.method)) return res.status(405).end();
  const supplied = req.headers.authorization;
  if (supplied !== `Bearer ${token}`) return res.status(401).json({error:'Access token required'});
  try {
    const response = await fetch(`${base}/api/${path}`, {method:req.method, headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}, ...(['POST','PUT'].includes(req.method)?{body:JSON.stringify(req.body)}:{})});
    res.setHeader('Cache-Control','no-store');
    return res.status(response.status).send(await response.text());
  } catch { return res.status(502).json({error:'Backend unavailable'}); }
}
