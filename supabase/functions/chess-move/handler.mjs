import { validateChessMove } from './rules.mjs';

export function createChessHandler(Chess, env, fetchRequest = fetch) {
  return async request => {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env('GAME_ALLOWED_ORIGINS') || '').split(',').map(origin => origin.trim());
    const headers = new Headers({'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'});
    const reply = (status, body) => new Response(JSON.stringify(body), {status,headers});
    if (!origin || !allowed.includes(origin)) return reply(403,{error:'Chess is unavailable for this origin.'});
    headers.set('Access-Control-Allow-Origin',origin);
    headers.set('Access-Control-Allow-Methods','POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers','authorization, apikey, content-type, x-client-info');
    if (request.method === 'OPTIONS') return new Response(null,{status:204,headers});
    if (request.method !== 'POST') return reply(405,{error:'Method unavailable.'});
    const authorization = request.headers.get('Authorization') || '';
    if (!/^Bearer [A-Za-z0-9._~-]+$/.test(authorization)) return reply(401,{error:'Sign in first.'});
    const url = env('SUPABASE_URL');
    const anon = env('SUPABASE_ANON_KEY');
    const service = env('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !service) return reply(503,{error:'Online chess is unavailable.'});
    try {
      const body = await request.text();
      if (body.length > 256) return reply(400,{error:'Invalid move.'});
      const {code,move,ply} = JSON.parse(body);
      if (typeof code !== 'string' || !/^[a-f0-9]{12}$/.test(code) || typeof move !== 'string' ||
          !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move) || !Number.isInteger(ply) || ply < 0 || ply >= 2048)
        return reply(400,{error:'Invalid move.'});

      const userHeaders = {authorization,apikey:anon,'Content-Type':'application/json'};
      const stateResponse = await fetchRequest(url+'/rest/v1/rpc/bs_game_room',{
        method:'POST',headers:userHeaders,body:JSON.stringify({action:'chess_check',p:{code}}),signal:AbortSignal.timeout(5000),
      });
      if (!stateResponse.ok) return reply(403,{error:'Room unavailable.'});
      const state = await stateResponse.json();
      if (state.mode !== 'chess' || !state.ready || state.result !== null || state.turn !== state.player ||
          state.moves.length !== ply) return reply(409,{error:'The board changed. Wait for it to refresh.'});
      const validated = validateChessMove(Chess,state.moves,state.player,move);
      if (!validated) return reply(400,{error:'That chess move is illegal.'});

      const account = await fetchRequest(url+'/auth/v1/user',{headers:userHeaders,signal:AbortSignal.timeout(5000)});
      if (!account.ok) return reply(401,{error:'Sign in first.'});
      const {id} = await account.json();
      const persisted = await fetchRequest(url+'/rest/v1/rpc/bs_commit_chess',{
        method:'POST',
        headers:{authorization:'Bearer '+service,apikey:service,'Content-Type':'application/json'},
        body:JSON.stringify({p_code:code,p_member:id,p_ply:ply,p_move:validated.move,p_result:validated.result}),
        signal:AbortSignal.timeout(5000),
      });
      if (!persisted.ok) return reply(409,{error:'The board changed. Wait for it to refresh.'});
      return reply(200,{ok:true});
    } catch {
      return reply(503,{error:'Chess could not save this move. The board will refresh.'});
    }
  };
}
