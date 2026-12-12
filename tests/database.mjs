// Run with node tests/database.mjs after installing @electric-sql/pglite.
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {PGlite}=createRequire(import.meta.url)('@electric-sql/pglite');
const db=new PGlite();
await db.exec(`create role anon; create role authenticated; create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
grant usage on schema auth to authenticated;
grant usage on schema public to authenticated,anon;`);
await db.exec(readFileSync(new URL('../supabase/migrations/202612120001_community.sql',import.meta.url),'utf8'));
const ids=[1,2,3].map(n=>'00000000-0000-4000-8000-00000000000'+n);
for(const [i,id] of ids.entries())await db.query('insert into auth.users values ($1,$2)',[id,i===2?null:new Date()]);
await db.query('insert into bs_private.admins values ($1)',[ids[0]]);
async function login(i){await db.exec('reset role'); await db.query("select set_config('test.uid',$1,false)",[ids[i]]);await db.exec('set role authenticated');}
async function save(name,visible=false){await db.query("select public.bs_save_profile($1,'Member','Bio','Art','cat','dusk',array['Gaming','Robotics'],'Gaming',$2,true)",[name,visible]);}
await login(2); await assert.rejects(save('pending'));
await login(0);await save('moderator',true);
await login(1);await save('tester');
assert.equal((await db.query('select count(*) n from public.bs_members')).rows[0].n,2);
await assert.rejects(db.exec("update public.bs_members set username='fake'"));
await assert.rejects(db.exec("insert into public.bs_posts(kind,title,body) values('announcement','Title','Text')"));
await db.exec("insert into public.bs_posts(kind,body) values('chat','hello')");
await assert.rejects(db.exec("insert into public.bs_posts(kind,body) values('chat','too soon')"));
await db.exec("reset role; update bs_private.cooldowns set touched=now()-interval '1 hour'; set role authenticated");
await db.exec("insert into public.bs_posts(kind,title,body) values('project','Robot','Looking for a designer')");
await db.exec("insert into public.bs_reports(post_id,reason) select id,'Please review' from public.bs_posts where kind='chat'");
assert.equal((await db.query('select * from public.bs_reports')).rows.length,0);
assert.equal((await db.query('update public.bs_members set suspended=true returning id')).rows.length,0);
await login(0);
assert.equal((await db.query('select * from public.bs_reports')).rows.length,1);
await db.exec("update public.bs_reports set resolved=true;update public.bs_posts set removed=true where kind='chat'");
await login(1);assert.equal((await db.query('select * from public.bs_posts')).rows.length,1);
await login(0);await db.query('update public.bs_members set suspended=true where id=$1',[ids[1]]);
await login(1);await assert.rejects(save('tester'));assert.equal((await db.query('select * from public.bs_posts')).rows.length,0);
await login(2);assert.equal((await db.query('select * from public.bs_members')).rows.length,0);
await db.exec('reset role; set role anon');await assert.rejects(db.query('select * from public.bs_posts'));
await db.close();console.log('Database permission, persistence, privacy, moderation and cooldown checks passed.');
