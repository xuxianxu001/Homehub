/* ============================================================
   家庭中枢 · Cloudflare Pages Functions 接口
   放法：站点目录里建  functions/api/[[path]].js，把本文件内容贴进去
   需要在 Pages 项目设置里绑定 KV，变量名写 HOMEHUB
   ============================================================ */
const MAX = 900;

function cut(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(-MAX);
}

function ok(data) {
  return new Response(JSON.stringify({ ok: true, data: data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json;charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

function fail(status, msg) {
  return new Response(JSON.stringify({ ok: false, error: msg }), {
    status: status,
    headers: { 'Content-Type': 'application/json;charset=utf-8' }
  });
}

function norm(o) {
  if (!o || typeof o !== 'object') return null;
  const fam = String(o._fam || '').replace(/\s+/g, '').slice(0, 40);
  if (!fam) return null;
  return {
    _fam: fam,
    _at: Date.now(),
    _by: String(o._by || '').slice(0, 40),
    posts: cut(o.posts), chats: cut(o.chats), files: cut(o.files),
    tasks: cut(o.tasks), events: cut(o.events), log: cut(o.log),
    members: cut(o.members),
    points: (o.points && typeof o.points === 'object') ? o.points : {},
    meta: (o.meta && typeof o.meta === 'object') ? o.meta : {}
  };
}

/* GET /api?fam=xxx  —— 读云端数据 */
async function onGet(request, env) {
  const fam = String(new URL(request.url).searchParams.get('fam') || '').replace(/\s+/g, '').slice(0, 40);
  if (!fam) return fail(400, '缺 fam');
  if (!env.HOMEHUB) return fail(500, 'KV 未绑定（变量名需为 HOMEHUB）');
  const v = await env.HOMEHUB.get('homehub:' + fam, { type: 'json' });
  return ok(v);   // 没写过返回 null，前端按“云端暂无数据”处理
}

/* PUT /api  —— 写云端数据（整份覆盖，前端负责合并后再传） */
async function onPut(request, env) {
  if (!env.HOMEHUB) return fail(500, 'KV 未绑定（变量名需为 HOMEHUB）');
  let body;
  try { body = await request.json(); } catch (e) { return fail(400, '请求不是合法 JSON'); }
  const data = norm(body);
  if (!data) return fail(400, '数据缺少 _fam');
  await env.HOMEHUB.put('homehub:' + data._fam, JSON.stringify(data));
  return ok({ saved: true, at: data._at });
}

export async function onRequest({ request, env }) {
  try {
    if (request.method === 'GET') return await onGet(request, env);
    if (request.method === 'PUT') return await onPut(request, env);
    if (request.method === 'OPTIONS') return ok({ pong: true });
    return fail(405, '只支持 GET / PUT');
  } catch (e) {
    return fail(500, String(e && e.message || e));
  }
                        }
