// Vercel serverless function: fetches your guild from the unofficial API
// and hands clean JSON to the website. Settings come from environment variables.

const BASE = process.env.FF_API_BASE || 'https://free-ff-api-src-5plp.onrender.com';
const GUILD_ID = process.env.GUILD_ID || '3100680169';
const REGION = process.env.GUILD_REGION || 'BD';

export default async function handler(req, res) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const url = `${BASE}/api/v1/guildInfo?region=${encodeURIComponent(REGION)}&guildID=${encodeURIComponent(GUILD_ID)}`;
    const upstream = await fetch(url, { signal: controller.signal });
    if (!upstream.ok) throw new Error(`Upstream API returned ${upstream.status}`);

    const d = await upstream.json();
    if (d.error) throw new Error(d.message || d.error);

    let viceCaptains = [];
    try { viceCaptains = JSON.parse(d.viceCaptains || '[]'); } catch (_) {}

    // Cache 5 min at Vercel's edge, serve stale for up to 1 hour while refreshing.
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=3600');
    res.status(200).json({
      id: d.clanId,
      name: d.clanName,
      level: d.clanLevel,
      members: d.memberNum,
      capacity: d.capacity,
      region: d.region,
      slogan: d.slogan || '',
      captainId: d.captainId,
      viceCaptainCount: viceCaptains.length,
      createdAt: d.createAt ? Number(d.createAt) : null,
      certified: !!d.isCertification,
      // The guild API doesn't return glory. Use it if it ever does,
      // otherwise use the values you set in Vercel (GUILD_GLORY, GUILD_GLORY_WEEKLY).
      glory: Number(d.glory ?? d.clanGlory ?? process.env.GUILD_GLORY) || null,
      gloryWeekly: Number(d.weeklyGlory ?? process.env.GUILD_GLORY_WEEKLY) || null,
      fetchedAt: Date.now(),
    });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: err.name === 'AbortError' ? 'Guild server took too long to respond' : err.message });
  } finally {
    clearTimeout(timer);
  }
}
