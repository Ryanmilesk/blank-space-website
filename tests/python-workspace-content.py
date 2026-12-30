"""Trusted synthetic templates only; never accepts or executes member code."""
from pathlib import Path
import ast
import base64
import hashlib
import json
import re
import subprocess
import sys

page = Path('python-workspace.html')
source = page.read_text()
script = re.search(r'<script>\n(.*?)</script>', source, re.S).group(1)
style = re.search(r'<style>\n(.*?)</style>', source, re.S).group(1)
digest = lambda value: base64.b64encode(hashlib.sha256(('\n' + value).encode()).digest()).decode()
frame_hash = base64.b64encode(hashlib.sha256(Path('python-runtime/frame.js').read_bytes()).digest()).decode()
csp = "default-src 'none'; script-src 'self' 'sha256-" + digest(script) + "' 'sha256-" + frame_hash + "' 'wasm-unsafe-eval'; style-src 'sha256-" + digest(style) + "'; connect-src 'self'; worker-src blob:; frame-src about:; object-src 'none'; base-uri 'none'; form-action 'none'"
if '--write-csp' in sys.argv:
    source = re.sub(r'(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)', lambda m: m[1] + csp + m[2], source)
    page.write_text(source)
assert 'content="' + csp + '"' in source, 'Inline content changed: regenerate CSP hashes'
for forbidden in [r'<script[^>]+src=', r'\beval\s*\(', r'\bnew\s+(Worker|Function|WebSocket|XMLHttpRequest)\b', r'\bfetch\s*\(', r'\b(localStorage|sessionStorage|indexedDB)\b', r'document\.cookie', r'innerHTML\s*=']:
    assert not re.search(forbidden, source), forbidden
assert source.count(' disabled aria-describedby="runner-state runtime-info"') == 3
assert 'Open Python Workspace' in Path('learning.js').read_text()
assert "'Open Python Workspace','python-workspace.html?v=run1'" in Path('learning.js').read_text()
assert 'href="python-workspace.html?v=run1"' in Path('python-practice.html').read_text()
for route in ['python-practice.html', 'dashboard.html#learning']:
    assert 'href="https://ryanmilesk.github.io/blank-space-website/' + route + '"' in source, 'Downloaded HTML needs absolute online learning links'
assert 'python-workspace' not in Path('sw.js').read_text(), 'No service-worker code caching'
# Parse only the committed, fixed task definitions in a Node VM, not learner text.
task_source = script.split('const $=')[0]
tasks = json.loads(subprocess.check_output(['node', '-e', 'const vm=require("vm");let s="";process.stdin.on("data",d=>s+=d);process.stdin.on("end",()=>console.log(JSON.stringify(vm.runInNewContext(s+";tasks",{}))));'], input=task_source.encode()))
def receipt_total(prices, discount=0):
    if any(type(n) is not int or n < 0 for n in [*prices, discount]):
        raise ValueError('invalid amount')
    return max(0, sum(prices) - discount)
solutions = {
    'greeting': lambda name: 'Hello, ' + name + '!',
    'loop': lambda numbers: sum(n for n in numbers if n % 2 == 0),
    'debug': lambda items: len(items),
    'receipt': receipt_total,
}
names = {'greeting': 'greet', 'loop': 'sum_even', 'debug': 'count_items', 'receipt': 'receipt_total'}
for task in tasks:
    if task['id'] == 'blank':
        continue
    tree = ast.parse(task['tests'])
    assert not any(isinstance(n, (ast.Import, ast.ImportFrom)) for n in ast.walk(tree))
    # Only our committed assertion template and synthetic reference functions run here.
    exec(compile(tree, '<trusted-template>', 'exec'), {names[task['id']]: solutions[task['id']]})
    try:
        exec(compile(tree, '<trusted-mutation-fixture>', 'exec'), {names[task['id']]: lambda *args: None})
    except AssertionError:
        pass
    else:
        raise AssertionError('Template failed to reject broken fixture: ' + task['id'])
assert len(source.encode()) < 30000
print('Workspace content passed: pinned inline CSP, no main-page execution/storage bridge, 4 independent reference/mutation assertion fixtures, existing links and unchanged cache policy. No learner code executed.')
