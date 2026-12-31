"""Drives the real app in a browser with invented songs. python3 tests/app_test.py [chromium|webkit]"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8899; URL = f'http://localhost:{PORT}/'
LINE = 'La [Bm7]la la lala[Eb7M(9)]la la [Ab7M(#11)]la [Ab7(#11)]'
SONGS = [dict(id=f't{i}', title=f'Test Song {i:02}', artist='Nobody', key='G', capo=i % 3, length=150, text='\n\n'.join(['[Intro]\nG  D  Em', '[Verse 1]\n' + '\n'.join([LINE] * 8) + '\n\n' + '\n'.join(['[Bb7M]la[Eb7M(9)]la la'] * 8), '[Chorus]\nC      G/B     Am7\nla la  la la   la\n\nE|--0--2--3--|\nB|--1--3--0--|\nG|--0--2--0--|']), updated=1) for i in range(12)]
FAULTS = """()=>{const bad=[],E=document.getElementById('song').getBoundingClientRect().right,p=document.getElementById('pg');document.querySelectorAll('#song .ln').forEach(d=>{const c=[...d.querySelectorAll('.c')].map(x=>[x,x.getBoundingClientRect()]);c.forEach(([x,r],i)=>{if(r.right>E+1)bad.push('past the edge: '+x.textContent);const o=c[i+1];if(o&&Math.abs(o[1].top-r.top)<4&&o[1].left<r.right+2)bad.push('chords touch: '+x.textContent)})});if(p.scrollWidth>p.clientWidth+1)bad.push('scrolls sideways');return bad}"""
fails = []
def check(name, ok, info=''):
    print(('ok    ' if ok else 'FAIL  ') + name, info if not ok else ''); fails.append(name) if not ok else None
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT, '--bind', '127.0.0.1'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
try:
    with sync_playwright() as p:
        b = getattr(p, sys.argv[1] if len(sys.argv) > 1 else 'chromium').launch(); block = json.dumps({'app': 'songbook', 'songs': SONGS})
        for w, h in ((834, 1194), (1194, 834), (390, 844)):
            c = b.new_context(viewport={'width': w, 'height': h}); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
            g.clock.install(); g.goto(URL); g.wait_for_selector('html[data-ready]')
            def paste(t): g.evaluate("t=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:()=>Promise.resolve(t)}})}", t); g.click('#add'); g.click('#sheet >> text=Paste a song'); g.clock.run_for(500)
            paste(block); g.wait_for_selector('#rows li'); check(f'{w}: paste adds every song', g.locator('#rows li').count() == 12)
            paste(block[:900]); check(f'{w}: a cut-off block adds nothing', 'missing' in g.inner_text('#toast') and g.locator('#rows li').count() == 12)
            g.locator('.row1').first.click(); g.clock.run_for(300); check(f'{w}: chords sit clear of each other', g.evaluate(FAULTS) == [], g.evaluate(FAULTS)[:3])
            top = lambda: g.evaluate("document.getElementById('pg').scrollTop")
            g.click('#play'); g.clock.run_for(6000); check(f'{w}: the page waits during the intro', top() == 0 and 'Intro' in g.inner_text('#tm'), g.inner_text('#tm'))
            g.clock.run_for(150000); check(f'{w}: it finishes with the song', g.inner_text('#play') == 'Again')
            g.locator('#song button.c').last.scroll_into_view_if_needed(); g.locator('#song button.c').last.click(); check(f'{w}: tapping a chord shows its shape', g.locator('#pop svg').count() == 1)
            g.click('#bV'); g.click('[aria-label="Transpose the chords up"]'); g.click('[aria-label="Line spacing up"]'); g.click('#sheet .top button'); g.clock.run_for(600); check(f'{w}: still clear after transposing', g.evaluate(FAULTS) == [])
            g.click('#bV'); was = g.inner_text('#song button.c >> nth=0'); g.click('[aria-label="Capo up"]'); check(f'{w}: the capo says how it sounds and leaves the chords alone', 'capo on fret 1' in g.inner_text('#sheet') and g.inner_text('#song button.c >> nth=0') == was); g.click('#sheet .top button'); g.clock.run_for(600)
            g.reload(); g.wait_for_selector('html[data-ready]'); check(f'{w}: the capo stays with the song', g.text_content('#bC') == 'Capo 1')
            g.click('#back'); check(f'{w}: no errors', errs == [], errs[:2]); c.close()
        c = b.new_context(viewport={'width': 834, 'height': 1194}, accept_downloads=True); g = c.new_page(); g.goto(URL); g.wait_for_selector('html[data-ready]')
        g.set_input_files('#file', {'name': 'songs.json', 'mimeType': 'application/json', 'buffer': block.encode()}); g.wait_for_selector('#rows li'); g.click('#more')
        with g.expect_download() as d: g.click('text=Back up all songs')
        saved = json.load(open(d.value.path())); check('backup holds every song, text unchanged', {s['id']: s['text'] for s in saved['songs']} == {s['id']: s['text'] for s in SONGS})
        g.wait_for_timeout(1500); g.goto(URL); g.wait_for_selector('#rows li'); srv.terminate(); srv.wait(); g.goto(URL); g.wait_for_selector('#rows li', timeout=8000); check('works with no internet', g.locator('#rows li').count() == 12); b.close()
finally:
    if srv.poll() is None: srv.terminate()
print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED'); sys.exit(bool(fails))
