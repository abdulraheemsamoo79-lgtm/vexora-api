// VEXORA API - Pinterest search
// GET /api/pinterest-search?q=<term>
// Returns: { status, result: ["<image url>", ...] } (up to 10)
// Backend: Pinterest's own BaseSearchResource endpoint, called from
// Vercel — bot-server (Railway) IPs get 403 from Pinterest directly,
// which is why the bots must go through this API instead.

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj, null, 2));
}

module.exports = async (req, res) => {
  try {
    const { searchParams } = new URL(req.url, 'http://localhost');
    const q = (searchParams.get('q') || '').trim();
    if (!q) {
      return sendJson(res, 200, { status: false, message: 'Missing ?q=' });
    }

    const data = encodeURIComponent(JSON.stringify({
      options: { filters: '', page_size: 10, query: q, scope: 'pins' },
      context: {}
    }));
    const url = 'https://www.pinterest.com/resource/BaseSearchResource/get/'
      + '?source_url=' + encodeURIComponent('/search/pins/?q=' + encodeURIComponent(q))
      + '&data=' + data;

    const r = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
        'Accept': 'application/json, text/javascript, */*, q=0.01',
        'Accept-Language': 'en-US,en;q=0.9',
        'Referer': 'https://www.pinterest.com/search/pins/?q=' + encodeURIComponent(q),
        'X-Requested-With': 'XMLHttpRequest',
        'X-Pinterest-AppState': 'active',
        'X-Pinterest-Source-Url': '/search/pins/?q=' + encodeURIComponent(q)
      },
      signal: AbortSignal.timeout(25000)
    });

    if (!r.ok) {
      return sendJson(res, 200, { status: false, message: 'Pinterest answered HTTP ' + r.status });
    }

    const j = await r.json().catch(() => null);
    const results = (j && j.resource_response && j.resource_response.data && j.resource_response.data.results) || [];
    const images = results
      .map(x => x && x.images && ((x.images.orig && x.images.orig.url) || (x.images['736x'] && x.images['736x'].url)))
      .filter(Boolean);

    if (!images.length) {
      return sendJson(res, 200, { status: false, message: 'No images found' });
    }
    return sendJson(res, 200, { status: true, result: images });
  } catch (e) {
    return sendJson(res, 200, { status: false, message: String((e && e.message) || e) });
  }
};
