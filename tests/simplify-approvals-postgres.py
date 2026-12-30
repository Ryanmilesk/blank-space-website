"""Actual committed SQL, isolated local DB; synthetic decisions only."""
from pathlib import Path
base = Path('tests/quick-approvals-postgres.py').read_text()
exec(base[:base.index(' assert sql(')] + '\nfinally:pass\n')
def detail(key, n=9): return ok(qa('review', n=n, key=key))
def decide(view, choice='approve', n=9): return qa('decide', n=n, key=view['item']['key'], fingerprint=view['fingerprint'], decision=choice)
def entry(kind): return next(x for x in queue()['items'] if x['type'] == kind)
def event(pid, kind, suffix, member=None, task=None):
    sql(f"insert into {s}.proposal_alerts(recipient,project,kind,event_key,member,task) values('{ident(9)}','{pid}','{kind}','{suffix}'," + (f"'{member}'" if member else 'null') + ',' + (f"'{task}'" if task else 'null') + ')')
def project_row(number,phase,lead=4,recruitment='Open'):
    pid=ident(number);sql(f"insert into {s}.projects(id,lead,name,summary,department,phase,recruitment) values('{pid}','{ident(lead)}','Fixture {number}','Exact fixture summary','Code','{phase}','{recruitment}')");return pid
try:
    source=Path('supabase/migrations/20261230151436_simplify_project_talia_approvals.sql').read_text()
    for filename in ['20261229210000_chat_talia_mentions.sql','20261230071500_chat_talia_cleanup.sql']:
        sql(rewrite(Path('supabase/migrations/'+filename).read_text()).replace('public.bs_chat_talia_gate',s+'.chat_gate').replace('public.bs_chat_talia',s+'.chat_api'))
    sql(rewrite(source).replace('public.bs_quick_approvals',s+'.quick'))
    for role in ['anon','service_role']:
        deny(sql(f"set role {role};select {s}.quick('review','{{}}')",True))
    deny(sql(f"set role authenticated;select {s}.quick_approval_detail('{{}}')",True))
    for n in [1,2,3,4,8,10]:deny(qa(n=n));deny(qa('review',n=n,key='a'*32))
    p=project_row(101,'Review');event(p,'proposal','proposal');view=detail(entry('Project proposal')['key']);assert view['scope']['summary']=='Exact fixture summary' and 'lead' not in view['scope']
    deny(qa('decide',key=view['item']['key'],decision='approve',fingerprint='0'*32));assert sql(f"select phase from {s}.projects where id='{p}'")[1]=='Review'
    sql(f"update {s}.projects set summary='Changed exact summary' where id='{p}'");deny(decide(view));view=detail(view['item']['key'])
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: results=list(pool.map(lambda _:decide(view),range(3)))
    assert sum(x[0] for x in results)==1,results;assert sql(f"select phase from {s}.projects where id='{p}'")[1]=='Team formation';deny(decide(view));deny(qa('review',key=view['item']['key']))
    p=project_row(102,'Review');event(p,'proposal','decline');ok(decide(detail(entry('Project proposal')['key']),'decline'));assert sql(f"select phase from {s}.projects where id='{p}'")[1]=='Declined'
    for num,choice,expected in [(103,'approve','Published'),(104,'decline','Testing')]:
        p=project_row(num,'Launch review');event(p,'launch','launch'+str(num));ok(decide(detail(entry('Project launch')['key']),choice));assert sql(f"select phase from {s}.projects where id='{p}'")[1]==expected;assert sql(f"select published_at is null from {s}.projects where id='{p}'")[1]=='t'
    p=project_row(105,'Planning',9,'Apply');sql(f"insert into {s}.team(project,member,status) values('{p}','{ident(9)}','Joined'),('{p}','{ident(4)}','Applied')");event(p,'application','app',ident(4));v=detail(entry('Team application')['key']);ok(decide(v));assert sql(f"select status from {s}.team where project='{p}' and member='{ident(4)}'")[1]=='Joined'
    sql(f"update {s}.team set status='Applied' where project='{p}' and member='{ident(4)}'");event(p,'application','app2',ident(4));v=detail(entry('Team application')['key']);sql(f"update {s}.team set status='Removed' where project='{p}' and member='{ident(9)}'");deny(decide(v));sql(f"update {s}.team set status='Joined' where project='{p}' and member='{ident(9)}'");ok(decide(detail(v['item']['key']),'decline'));assert sql(f"select status from {s}.team where project='{p}' and member='{ident(4)}'")[1]=='Removed'
    for num,choice in [(106,'approve'),(107,'decline')]:
        p=project_row(num,'Planning',4,'Invitation only');sql(f"insert into {s}.team(project,member,status) values('{p}','{ident(9)}','Invited')");event(p,'invite','invite'+str(num),ident(9));ok(decide(detail(entry('Team invitation')['key']),choice));assert sql(f"select count(*) from {s}.team where project='{p}' and member='{ident(9)}' and status='Joined'")[1]==('1' if choice=='approve' else '0')
    p=project_row(108,'Planning',9);sql(f"insert into {s}.team(project,member,status) values('{p}','{ident(9)}','Joined'),('{p}','{ident(4)}','Joined')")
    for num,choice in [(201,'approve'),(202,'decline')]:
        tid=ident(num);sql(f"insert into {s}.work(id,project,author,kind,title,body,assigned,state,completed) values('{tid}','{p}','{ident(4)}','Task','Exact task','Authorized fixture task body','{ident(4)}','Done',now())");event(p,'task_review','task'+str(num),task=tid);v=detail(entry('Task verification')['key']);assert v['subject']['body']=='Authorized fixture task body';ok(decide(v,choice));assert sql(f"select state from {s}.work where id='{tid}'")[1]==('Done' if choice=='approve' else 'In progress');assert sql(f"select assigned from {s}.work where id='{tid}'")[1]==ident(4)
    p=project_row(109,'Review');event(p,'proposal','revoked');v=detail(entry('Project proposal')['key']);sql(f"update {s}.members set verified=false where id='{ident(9)}'");deny(decide(v));sql(f"update {s}.members set verified=true where id='{ident(9)}'")
    deny(qa('decide',key=v['item']['key'],fingerprint=v['fingerprint'],decision='approve',project=other));assert sql(f"select phase from {s}.projects where id='{p}'")[1]=='Review'
    assert sql(f"select count(*) from {s}.stormbound_access where active")[1]=='0';assert sql(f"select count(*) from {s}.project_code_versions")[1]=='0'
    print('Exact approval SQL passed: real existing phase/application/invitation/task operations, approve/decline, material staleness, concurrent duplicate once, no auto-publication, unauthorized/revoked denial, no client scope override, no write-grant activation or code changes. Local synthetic fixture only.')
finally:
    sql(f'drop schema if exists {s} cascade');connection=original_connection;sql('drop database quick_approval_fixture')
