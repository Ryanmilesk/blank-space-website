"""Independent stdlib reference checks; no user code or network is executed."""
import ast, io, json, pathlib, re, subprocess, sys, tempfile
html=pathlib.Path('python-practice.html').read_text()
def data(id):return json.loads(re.search(r'<script id="'+id+r'" type="application/json">(.*?)</script>',html,re.S)[1])
exercises=data('lab-data');by={e['id']:e for e in exercises};starter=data('starter-data')
assert len(exercises)==len(by)==12
for e in exercises:
 assert len(e['hints'])==2 and all(e[k] for k in ['title','topic','question','code','answer','explanation'])
 if e['options']:assert e['answer'] in dict(e['options']) and len(dict(e['options']))==len(e['options'])
def option(id,text):return next(key for key,value in by[id]['options'] if value==text)
def add_fee(total):return total+2
def no_return(n):n*2
assert by['returns']['answer']==str(add_fee(8))
assert by['missing-return']['answer']==option('missing-return',str(no_return(3)))
assert by['conditions']['answer']==option('conditions','ready' if 3>=3 else 'waiting')
total=0
for n in range(1,4):total+=n
assert by['loops']['answer']==option('loops',str(total))
prices=[4,7];prices.append(3)
assert by['lists']['answer']==option('lists',str(prices[-1]))
basket={'tea':2}
assert by['dicts']['answer']==option('dicts',str(basket.get('milk',0)+basket['tea']))
items=['pen','book'];assert list(range(len(items)))==[0,1]
assert by['debug-loop']['answer']==option('debug-loop','for i in range(len(items)):')
for key,text in by['paths']['options']:
 parts=[n.value for n in sorted((n for n in ast.walk(ast.parse(text)) if isinstance(n,ast.Constant) and isinstance(n.value,str)),key=lambda n:(n.lineno,n.col_offset))]
 valid=pathlib.PurePosixPath(*parts).parts==('practice','notes.txt')
 assert (key==by['paths']['answer'])==valid
for key,text in by['files']['options']:
 tree=ast.parse(text)
 reads=[n for n in ast.walk(tree) if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=='open' and len(n.args)>1 and isinstance(n.args[1],ast.Constant) and n.args[1].value=='r' and any(k.arg=='encoding' and k.value.value=='utf-8' for k in n.keywords)]
 assert (key==by['files']['answer'])==bool(reads)
with io.TextIOWrapper(io.BytesIO('café'.encode()),encoding='utf-8') as f:assert f.read()=='café'
assert f.closed
node=ast.parse(by['json']['code']);literal=next(n for n in ast.walk(node) if isinstance(n,ast.Call) and isinstance(n.func,ast.Attribute) and n.func.attr=='loads').args[0].value
payload=json.loads(literal)
assert by['json']['answer']==option('json',str(len(payload['items']))) and payload['next'] is None
status=429;payload={'error':'rate limited'}
assert status!=200 and not isinstance(payload.get('items'),list)
assert by['api-status']['answer']==next(k for k,t in by['api-status']['options'] if 'Retry-After' in t and 'bounded' in t)
cents=max(0,sum([125,250,125])-50)
assert by['receipt']['answer']==f'{cents//100}.{cents%100:02d}'
# The downloaded assertions must fail with the stub AND an incorrect implementation,
# then pass with this independent reference. Only our own fixed fixture code is run.
marker='    # YOUR CODE HERE\n    raise NotImplementedError("Try the receipt challenge first.")'
assert marker in starter
reference='''    if type(discount_cents) is not int or discount_cents < 0:
        raise ValueError("invalid discount")
    if any(type(x) is not int or x < 0 for x in prices_cents):
        raise ValueError("invalid price")
    return max(0, sum(prices_cents) - discount_cents)'''
with tempfile.TemporaryDirectory(dir='/workspace') as folder:
 p=pathlib.Path(folder)/'fixture.py'
 for implementation,expected in [(marker,False),('    return 0',False),(reference,True)]:
  p.write_text(starter.replace(marker,implementation))
  r=subprocess.run([sys.executable,'-I',str(p)],capture_output=True,text=True,timeout=5)
  assert (r.returncode==0)==expected,r.stderr
scripts=re.findall(r'<script(?:\s[^>]*)?>(.*?)</script>',html,re.S)
assert not re.search(r'\b(?:eval|fetch|Function)\s*\(|XMLHttpRequest|sendBeacon|serviceWorker|WebSocket',scripts[-1])
assert not re.search(r'<(?:script|link|img)[^>]+(?:src|href)=',html)
assert html.count('localStorage.setItem(')==1 and 'JSON.stringify([...completed])' in html
print('12 independent Python reference answers passed; UTF-8/path/JSON reasoning checked; downloaded starter assertions reject stub/bad code and pass reference. No user code/network/files accessed.')
