"""Drives the app page in headless Firefox over Marionette. Usage: python3 test/run.py patterns|flows|looks|lock [shots_dir] (parts are independent and can run at once)"""
import socket, json, subprocess, tempfile, time, base64, sys, os, pathlib
root = pathlib.Path(__file__).resolve().parent.parent; shots = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else tempfile.mkdtemp()); shots.mkdir(exist_ok=True, parents=True)
part = sys.argv[1]; port = 2829 + ['patterns', 'flows', 'looks', 'lock'].index(part); W = int(os.environ.get('W', 390)); dark = int('DARK' in os.environ)
prof = tempfile.mkdtemp(); open(prof + '/user.js', 'w').write(f'user_pref("marionette.port",{port});user_pref("ui.systemUsesDarkTheme",0);user_pref("layout.css.prefers-color-scheme.content-override",{1-dark});user_pref("media.autoplay.default",0);')
page = root / 'app/assets/index.html'
if part == 'lock': # a copy of the page with a stand-in for the Android side that records what it is told
    import shutil; shutil.copytree(root / 'app/assets', prof + '/a'); page = pathlib.Path(prof + '/a/index.html')
    h = page.read_text(); page.write_text(h.replace('<script src="data.js">', '<script>window.bg=[];window.Native={insets:()=>"24,16",background:(o,t)=>bg.push([o,t]),keepOn(o){window.kept=o},vibrate(){},speak(){},hush(){},reminders(){},askNotify(){window.asked=1},version:()=>"3.0",checkUpdate(a){(window.chk=window.chk||[]).push(a)},installUpdate(){window.inst=1}}</script><script src="data.js">'))
fx = subprocess.Popen(['firefox', '--headless', '--marionette', '--no-remote', '--profile', prof, '--width', '700', '--height', '1000'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for _ in range(80):
    try: s = socket.create_connection(('127.0.0.1', port)); break
    except OSError: time.sleep(.5)
def recv():
    n = b''
    while (c := s.recv(1)) != b':': n += c
    b = b''
    while len(b) < int(n): b += s.recv(int(n) - len(b))
    return json.loads(b)
recv(); mid = 0
def cmd(name, **p):
    global mid; mid += 1; m = json.dumps([0, mid, name, p]).encode(); s.sendall(str(len(m)).encode() + b':' + m); r = recv()
    if r[2]: raise Exception(r[2].get('message'))
    return r[3]
def js(c): return cmd('WebDriver:ExecuteScript', script='return window.eval(arguments[0])', args=[c], sandbox=None)['value']
def shot(n): open(shots / (n + '.png'), 'wb').write(base64.b64decode(cmd('WebDriver:TakeScreenshot', full=True)['value']))
bad = 0
def ok(n, c, x=''):
    global bad; bad += not c; print('PASS' if c else 'FAIL', n, x)
try:
    cmd('WebDriver:NewSession'); cmd('WebDriver:SetWindowRect', width=700, height=1000)
    open(prof + '/f.html', 'w').write(f'<body style=margin:0><iframe style="border:0;width:{W}px;height:844px" src="{page.as_uri()}"></iframe>'); cmd('WebDriver:Navigate', url='file://' + prof + '/f.html')
    def enter(): cmd('WebDriver:SwitchToFrame', id=0)
    enter()
    js("window.errs=[];addEventListener('error',e=>errs.push(e.message));click=(a,i)=>{const b=[...document.querySelectorAll('[data-a=\"'+a+'\"]')].find(b=>i===undefined||b.dataset.id===String(i));if(!b)throw Error('no button '+a+' '+i);b.click()};1")
    print('viewport', js('innerWidth+"x"+innerHeight'))
    if part == 'patterns':
        # Every pattern runs start to finish on a simulated clock
        r = js("""JSON.stringify(PATTERNS.map(p=>{D.mins={};D.cue='off';D.haptic=false;D.sesSound=false;start(p);clearInterval(S.iv);let n=0,kinds=[],mx=0,last=null,opens=0;const s=S;
          while(S&&n++<200000){if(S.cur!==last){last=S.cur;kinds.push(last.k+':'+n1(last.s))}if(S.cur.open&&S.st>5){opens++;endOpen()}advance(.05);if(S)mx=Math.max(mx,S.lvl)}return{id:p.id,done:!S,el:s.el,want:(p.min||0)*60,mx,opens,cyc:p.steps?p.steps.reduce((a,x)=>a+x[1],0):0,ramp:!!p.ramp,first:kinds.slice(0,6).join(' '),tail:kinds.slice(-4).join(' ')}}))""")
        for p in json.loads(r):
            good = p['done'] and .99 < p['mx'] <= 1.001 and (p['opens'] == 3 if not p['want'] else p['want'] - .1 <= p['el'] <= p['want'] + max(p['cyc'], 14) + .1)
            ok('pattern ' + p['id'], good, f"{p['el']:.1f}s | {p['first']} ... {p['tail']}")
    if part == 'flows':
        # Real-time session through the interface, sound and all
        js("go('home');click('open','box');click('start');1"); shot('ready'); time.sleep(6.2); a = js("$('lab').textContent+' '+S.cur.k+' '+n1(S.lvl)"); shot('session'); time.sleep(3); b = js('S.cur.k')
        ok('live box session moves in then hold', 'in' in a and b == 'hold', a + ' -> ' + b); ok('sound playing', js('Snd.playing'))
        js("click('pause');window.e0=S.el;1"); time.sleep(1); ok('pause freezes the clock', js('S.el===e0')); js("click('pause');1"); time.sleep(.5); ok('resume continues', js('S.el>e0&&S.el<e0+1.5'))
        js("click('dark');1"); shot('dark'); js("advance(25);click('end');1"); ok('ended session is logged', js('D.log.length') == 1, js('D.log[0].n+" "+D.log[0].s+"s"')); ok('sound stops after', not js('Snd.playing'))
        # Safety note gate
        js("go('pattern','power');click('start');1"); ok('fast breathing blocked until note accepted', js('!S')); js("$('okbox').checked=true;click('start');1"); ok('starts once accepted', js('!!S'))
        js("while(!S.cur.open)advance(.1);S.st=0;1"); time.sleep(2.2); shot('openhold'); js("$('mid').click();1"); ok('tap ends open hold and saves it', js('D.holds.length===1&&S.cur.k==="in"'), str(js('D.holds[0]?.s'))); js("click('end');1")
        # Builder, with hostile text
        js("""go('home');click('new');1"""); js("""const i=$('bname');i.value='<img src=x onerror=errs.push(1)>';i.dispatchEvent(new Event('input',{bubbles:true}));const n=document.querySelector('[data-b="0,1"]');n.value='5.5';n.dispatchEvent(new Event('input',{bubbles:true}));click('badd');1"""); shot('build'); js("click('bsave');1")
        ok('custom pattern saved', js('D.custom[0].steps.length===4&&D.custom[0].steps[0][1]===5.5')); ok('names are text, not markup', js("!document.querySelector('main img')"))
        js("click('edit');click('bkill');1"); ok('delete pattern', js('D.custom.length') == 0); js("click('undo');1"); ok('undo brings it back', js('D.custom.length') == 1); js("click('fav',D.custom[0].id);1"); ok('favourite', js('D.fav.length') == 1)
        # Hold timer
        js("go('hold');click('sw');1"); time.sleep(1.5); js("click('sw');1"); ok('hold timer', js("D.holds.at(-1).k==='pause'&&D.holds.at(-1).s>1.3&&D.holds.at(-1).s<2"))
        # Backup
        js("window.bk=JSON.stringify({app:'mybreath',v:1,data:D});window.canon=v=>Array.isArray(v)?v.map(canon):v&&typeof v==='object'?Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,canon(v[k])]):v??null;window.state=()=>JSON.stringify(canon(clone([D.log,D.holds,D.custom,D.fav,D.mix,D.mins,D.bi,D.cue])));window.o=state();D=clone(FRESH);restore(bk);1"); print(js("$('toast').textContent")); ok('backup round-trips', js('state()===o&&D.log.length===2&&D.holds.length===2')); js("restore('{\"x\":1}');1"); ok('bad backup refused, data kept', js('state()===o'))
        cmd('WebDriver:SwitchToFrame', id=None); cmd('WebDriver:Refresh'); enter(); ok('data survives reload', js('D.log.length===2&&D.custom.length===1')); js("window.errs=[];click=(a,i)=>[...document.querySelectorAll('[data-a=\"'+a+'\"]')].find(b=>i===undefined||b.dataset.id===String(i)).click();1")
    if part == 'looks':
        js("localStorage.clear();D=clone(FRESH);go('home');document.getElementById('toast').className='';1")
        shot('home'); w = {}
        for v in ['home', 'hold', 'sounds', 'learn', 'prog', 'settings']: js(f"go('{v}');1"); w[v] = js('document.documentElement.scrollWidth-innerWidth')
        for p in json.loads(js('JSON.stringify(PATTERNS.map(p=>p.id))')): js(f"go('pattern','{p}');1"); w[p] = js('document.documentElement.scrollWidth-innerWidth')
        ok('no sideways overflow', all(x <= 0 for x in w.values()), str({k: x for k, x in w.items() if x > 0}))
        # Sample history for the pictures, and streak maths
        js("D=clone(FRESH);[0,1,2,3,5,6,8,9,10,12].forEach((n,i)=>D.log.unshift({t:+ago(n),id:'box',n:PATTERNS[i].name,s:200+i*70}));[14,16,15,19,22,21,26].forEach((s,i)=>D.holds.push({t:+ago(12-i*2),s,k:'pause'}));D.fav=['478','coherent'];go('prog');1"); ok('streak counts consecutive days', js("document.querySelector('.nums b').textContent") == '4'); shot('progress')
        js("go('hold');1"); shot('hold'); js("go('sounds');1"); shot('sounds'); js("go('pattern','478');1"); shot('pattern'); js("go('lesson',4);1"); shot('lesson'); js("go('learn');1"); shot('learn'); js("go('settings');1"); shot('settings')
        js("go('home');window.scrollTo(0,420);1"); shot('list')
        js("SOUNDS.forEach(([k])=>D.mix[k]=.3);D.bi.beat=6;Snd.play(D.mix,D.bi);['in','out','hold','done'].forEach(k=>{Snd.cue(k,'swell',.5,4);Snd.cue(k,'chime',.5,4)});Snd.stop();1"); time.sleep(3)
    if part == 'lock':
        ok('checks for updates on opening', js('JSON.stringify(chk)') == '[false]'); js("updateReady('3.7');1"); shot('update'); js("click('upinst');1"); ok('update offered and installable from home', js('inst===1'))
        js("go('settings');1"); shot('settings'); js("const u=document.querySelector('[data-set=upd]');u.click();autoCheck();1"); ok('automatic checks can be turned off', js('!D.upd&&chk.length===1')); js("upd='';go('settings');click('upchk');1"); ok('manual check still works', js('chk.at(-1)===true'))
        last = lambda: js('JSON.stringify(bg.at(-1))')
        js("go('sounds');click('play');1"); ok('playing sounds starts background mode', last() == '[true,"Sounds"]'); ok('screen may turn off for sounds', not js('window.kept'))
        js('interrupt(true);1'); ok('call silences sound', not js('Snd.playing')); ok('background mode survives a call', last() == '[true,"Sounds"]'); js('interrupt(false);1'); ok('sound returns after call', js('Snd.playing'))
        js('stopAll();1'); ok('notification Stop ends it', last() == '[false,"Sounds"]' and not js('Snd.playing'))
        js("D.off=.02;click('play');1"); time.sleep(1.8); ok('sleep timer stops sound', not js('Snd.playing') and 'false' in last())
        js("D.off=0;go('pattern','box');click('start');1"); ok('session runs in background mode', last() == '[true,"Box breathing"]')
        js("click('pause');1"); ok('paused session lets phone sleep', 'false' in last()); js("click('pause');interrupt(true);1"); ok('call pauses session', js('S.paused')); js('interrupt(false);1'); ok('session resumes after call', js('!S.paused'))
        js("click('end');1"); time.sleep(5.3); ok('background mode ends after session', 'false' in last())
        js("D.ok.power=1;go('pattern','power');click('mins',10);click('opt','n:20');click('opt','hold:60');1"); shot('ice'); js("window.scrollTo(0,520);1"); shot('ice2')
        js("click('start');clearInterval(S.iv);let n=0;while(S&&n++<99999)advance(.05);1"); ok('10 hands-free Ice Breathing rounds', js("!S&&D.holds.length===10&&D.holds.every(h=>h.s===60)"), js("D.log.at(-1).n+' '+mmss(D.log.at(-1).s)"))
        js("window.s1=JSON.stringify([D.opt,D.off]);restore(JSON.stringify({app:'mybreath',v:1,data:D}));1"); ok('timer choices are in backups', js('JSON.stringify([D.opt,D.off])===s1'))
    ok('no script errors', js('errs.length') == 0, str(js('errs.join("; ")')))
    print('failures:', bad)
finally: fx.terminate()
