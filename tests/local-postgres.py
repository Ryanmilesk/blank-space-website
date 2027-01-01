"""Start/status/stop ONLY the existing isolated /workspace PostgreSQL fixture cluster.
No external URLs, credentials, production database or historical migrations.
"""
import os,shutil,subprocess,sys
from pathlib import Path
root=Path('/workspace/talia-review');data=root/'pgdata';socket=root/'pgsocket'
if os.geteuid()==0:raise SystemExit('Run as an ordinary development user, not root.')
candidates=[os.environ.get('BS_FIXTURE_PG_BIN',''),'/workspace/talia-test-tools/node_modules/@embedded-postgres/linux-x64/native/bin']
if shutil.which('pg_config'):candidates.append(subprocess.check_output(['pg_config','--bindir'],text=True).strip())
folder=next((Path(p) for p in candidates if p and all((Path(p)/n).is_file() for n in ['pg_ctl','initdb'])),None)
if not folder:raise SystemExit('Local PostgreSQL tools missing. Set BS_FIXTURE_PG_BIN to an installed PostgreSQL bin directory containing pg_ctl and initdb; libpq.so.5 is also required for SQL fixtures. No network database fallback is allowed.')
action=sys.argv[1] if len(sys.argv)>1 else 'status'
if action not in ['start','status','stop']:raise SystemExit('Usage: python3 tests/local-postgres.py [start|status|stop]')
root.mkdir(exist_ok=True);socket.mkdir(exist_ok=True)
if not (data/'PG_VERSION').exists():
 if action!='start':raise SystemExit('No local fixture cluster. Use start to initialize an empty fixture cluster.')
 if data.exists() and any(data.iterdir()):raise SystemExit('Refusing to replace a nonempty, unrecognized directory.')
 subprocess.run([str(folder/'initdb'),'-D',str(data),'-U','talia_fixture','--encoding=UTF8','--locale=C','--auth-local=trust'],check=True,stdout=subprocess.DEVNULL)
status=subprocess.run([str(folder/'pg_ctl'),'-D',str(data),'status'],capture_output=True,text=True)
if action=='stop':
 if status.returncode==0:subprocess.run([str(folder/'pg_ctl'),'-D',str(data),'stop','-m','fast'],check=True)
 else:print('Local fixture cluster is already stopped.')
 raise SystemExit(0)
if action=='status':print('Local fixture cluster '+('running.' if status.returncode==0 else 'stopped.'));raise SystemExit(status.returncode)
if status.returncode!=0:subprocess.run([str(folder/'pg_ctl'),'-D',str(data),'-l',str(root/'postgres.log'),'-o',f'-k {socket} -p 55432 -h ""','start'],check=True)
# Fixed Unix socket and fixture superuser only. Never consume DATABASE_URL / PGHOST.
exec(Path('tests/ask-talia-postgres.py').read_text().split("s='ask_talia_fixture_20261228'")[0])
assert sql('select current_user')[1]=='talia_fixture'
sql("do $$begin if not exists(select from pg_roles where rolname='anon') then create role anon;end if;if not exists(select from pg_roles where rolname='authenticated') then create role authenticated;end if;if not exists(select from pg_roles where rolname='service_role') then create role service_role;end if;end$$;")
print('Fixture server ready: Unix socket only, talia_fixture, /workspace/talia-review/pgsocket:55432. Run SQL fixture files sequentially; never against a live URL.')
