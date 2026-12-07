import { createHash } from 'node:crypto';
import { esc, ymdJa } from './util.mjs';

export const isSocialFile = (file) => /^(?:x|fb)_.*\.json$/.test(file);
const clean = (value) => typeof value === 'string' ? value.trim() : '';
const normalized = (value) => clean(value).normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const games = new Map(Object.entries({ POCKET: 'pocket-other', '3C': '3cushion', SNOOKER: 'snooker', HEYBALL: 'heyball', NEWS: 'other' }));
const blogs = new Map(Object.entries({ RESULT: 'results', LIVE: 'live', GEAR: 'news', HOUSE: 'house-tournament', OFFICIAL: 'news' }));

function day(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const d = new Date(value);
  return Number.isFinite(d.getTime()) && d.toISOString().startsWith(value) ? value : '';
}

function postUrl(raw, network) {
  let u;
  try { u = new URL(raw); } catch { return ''; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return '';
  if (network === 'X') {
    if (!/^(www\.)?(x|twitter)\.com$/.test(u.hostname)) return '';
    const match = /^\/(?:[\w]+|i\/web)\/status\/(\d+)\/?$/.exec(u.pathname);
    return match ? 'https://x.com/i/web/status/' + match[1] : '';
  }
  if (!/^(www\.|m\.|web\.)?facebook\.com$/.test(u.hostname)) return '';
  u.hostname = 'www.facebook.com';
  u.hash = '';
  const query = new URLSearchParams();
  if (/^\/(?:permalink|story|photo)\.php$/.test(u.pathname)) {
    const post = u.searchParams.get('story_fbid') || u.searchParams.get('fbid');
    if (!post || !/^[\w-]+$/.test(post)) return '';
    if (u.searchParams.has('id')) query.set('id', u.searchParams.get('id'));
    query.set(u.searchParams.has('story_fbid') ? 'story_fbid' : 'fbid', post);
  } else if (!/^\/(?:[\w.-]+\/(?:posts|videos|photos)\/|(?:reel|share\/p)\/)[\w./-]+\/?$/.test(u.pathname)) return '';
  u.search = query.toString();
  u.pathname = u.pathname.replace(/\/$/, '');
  return u.href;
}

function fileTime(file) {
  const match = /_(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z\.json$/.exec(file);
  if (!match) return '';
  const [, y, m, d, h, min, s] = match;
  const stamp = y + '-' + m + '-' + d + 'T' + h + ':' + min + ':' + s + 'Z';
  return day(stamp.slice(0, 10)) && Number.isFinite(Date.parse(stamp)) ? stamp : '';
}

// Keep the original inbox as the source of truth. A rebuild reuses the same handles.
export function socialRecords(files, existingTours) {
  const tours = [], articles = [], seen = new Set();
  const tourKey = (category, date, title, place) => JSON.stringify([category, date, normalized(title), normalized(place)]);
  const listed = new Set(existingTours.map(t => tourKey(t.category, String(t.starts_at).slice(0, 10), t.title, t.prefecture)));
  for (const { file, records } of files) {
    const network = file.startsWith('fb_') ? 'Facebook' : 'X';
    const publishedAt = fileTime(file);
    if (!publishedAt || !Array.isArray(records)) continue;
    for (const r of records) {
      if (r?.source_sns !== network || !blogs.has(r.event_type) || !games.has(r.category)) continue;
      const title = clean(r.title), summary = clean(r.summary), url = postUrl(r.source_url, network);
      if (!title || !url || /[<>]/.test(title)) continue;
      const date = day(clean(r.date)), place = clean(r.prefecture), org = clean(r.organization_or_venue);
      const key = JSON.stringify([url, r.event_type, normalized(title), date]);
      if (seen.has(key)) continue;
      seen.add(key);
      const handle = 'sns-' + createHash('sha256').update(key).digest('hex').slice(0, 20);
      const context = [org, place].filter(Boolean).join('・');
      if (date && ['OFFICIAL', 'HOUSE'].includes(r.event_type)) {
        const category = r.event_type === 'HOUSE' ? 'house' : 'official';
        const identity = tourKey(category, date, title, place);
        if (listed.has(identity)) continue;
        listed.add(identity);
        tours.push({ handle, title, category, starts_at: date, date_label: ymdJa(date), games: [games.get(r.category)],
          prefecture: place, notes: [context, summary].filter(Boolean).join('\n'), source_name: network, source_url: url });
      } else {
        const body = [date && ymdJa(date), context, summary].filter(Boolean).map(v => '<p>' + esc(v) + '</p>').join('')
          + '<p><a href="' + esc(url) + '">' + network + 'の元投稿を見る</a></p>';
        articles.push({ handle, title, body, summary, blog: blogs.get(r.event_type), isPublished: true, publishedAt, updatedAt: publishedAt });
      }
    }
  }
  return { tours, articles };
}
