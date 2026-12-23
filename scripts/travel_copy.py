"""Build an isolated travel album. Never writes to the checked-out site."""
import argparse
import json
import os
import shutil
from collections import defaultdict
from pathlib import Path
from PIL import Image, ImageOps

SITE = Path(__file__).resolve().parent.parent
ASSETS = Path('assets/travel/osaka-kyoto')
PAGE = Path('travel/2026-12-osaka-kyoto.html')


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1)+'\n',encoding='utf-8')


def expenses(ledger, tag, dates):
    seen = set()
    totals = defaultdict(int)
    for row in read(ledger)['transactions']:
        if (row.get('trip') != tag or row['date'] not in dates or
                row.get('type') != 'expense' or row.get('status') != 'confirmed'):
            continue
        if row['id'] in seen:
            continue
        seen.add(row['id'])
        if row['currency'] != 'JPY' or int(row['amount']) != row['amount']:
            raise ValueError('Expected whole JPY amounts')
        totals[row['date']] += row['amount']
    if not seen:
        raise ValueError('No matching expenses. Check the trip tag and ledger.')
    return dict(totals)


def coordinates(gps):
    def dec(key):
        d,m,s=map(float,gps[key])
        return (d+m/60+s/3600)*(-1 if gps[key-1] in ('S','W') else 1)
    if all(k in gps for k in [1,2,3,4]):
        return [dec(2),dec(4)]


def variants(src, p, out, private):
    with Image.open(src) as raw:
        if private:
            exif=raw.getexif()
            date=exif.get_ifd(34665).get(36867) or exif.get(306)
            gps=coordinates(exif.get_ifd(34853))
            if date:
                p['taken']=str(date)
            if gps:
                p['gps']=gps
        image=ImageOps.exif_transpose(raw).convert('RGB')
        image.info.clear()
    if 'width' in p and abs(image.width/image.height - p['width']/p['height']) > .03:
        raise ValueError('Aspect mismatch for '+src.name)
    name=Path(p['thumb']).name
    for key,size in [('thumb',480),('medium',1200),('hero',1920),('full',2560)]:
        if key=='hero' and not p.get('lead') and name!='20261220_102022.webp':
            continue
        if key!='thumb' and max(image.size)<=480:
            continue
        version=image.copy()
        version.thumbnail((size,size),Image.Resampling.LANCZOS)
        path=Path(key)/name
        (out/path).parent.mkdir(exist_ok=True)
        version.save(out/path,format='WEBP',quality=88,method=5)
        p[key]=path.as_posix()
        if key=='thumb':
            p['width'],p['height']=version.size


def build(a):
    out=a.out.resolve()
    if out.is_relative_to(SITE) or any((d/'.git').exists() for d in [out,*out.parents]):
        raise ValueError('Choose a new folder outside Git checkouts')
    if not a.private and (a.pem or a.trip or a.companion or a.extra):
        raise ValueError('Personal inputs require --private')
    if a.pem and not a.trip:
        raise ValueError('Specify --trip with the exact PEM trip label')
    if not a.private and not a.originals:
        raise ValueError('Provide approved originals or choose --private')
    os.umask(0o077)
    out.mkdir(parents=True,exist_ok=False)
    dest=out/ASSETS
    shutil.copytree(SITE/ASSETS,dest)
    data=read(dest/'photos.json')
    days=read(dest/'journal.json')['days']
    allowed={s['id']:d['date'] for d in days for s in d['stops']}
    changed=0
    if a.originals:
        # Never discover or add other files to the public allowlist.
        for p in data['photos']:
            src=a.originals/Path(p['file']).name
            if src.is_file() and not src.is_symlink():
                variants(src,p,dest,a.private)
                changed+=1
        if not changed:
            raise ValueError('No matching original filenames')
    if a.extra:
        for i,(filename,stop) in enumerate(read(a.extra).items()):
            if stop not in allowed:
                raise ValueError('Unknown stop ID')
            p=dict(file=f'local-{i}',thumb=f'thumb/local-{i}.webp',stop_id=stop,date=allowed[stop])
            variants(a.extra.parent/filename,p,dest,True)
            data['photos'].append(p)
    data['count']=len(data['photos'])
    save(dest/'photos.json',data)
    if a.private:
        for path in [PAGE,Path('travel/journal.js'),Path('travel/journal.css'),Path('styles.css')]:
            (out/path).parent.mkdir(exist_ok=True)
            shutil.copyfile(SITE/path,out/path)
        daily=expenses(a.pem,a.trip,{d['date'] for d in days}) if a.pem else {}
        save(dest/'local.json',dict(daily=daily,companions=a.companion))
        # Private mode is offline. No remote libraries, tiles, links or analytics.
        html=(out/PAGE).read_text().replace('<head>',"""<head>
<meta name="robots" content="noindex,nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'">""")
        (out/PAGE).write_text(html.replace('src="routes.js?v=2"','src="local.js"'))
        (out/'travel/local.js').write_text(LOCAL)
        (out/'travel/journal.css').open('a').write('\nheader nav,.links,.back,footer a:first-child,.overview,.mapnote,.map{display:none!important}.brand{pointer-events:none}\n')
    print(f'{changed} matching originals. Output in {out}')


LOCAL = """
window.routeMap = () => () => {};
document.addEventListener('journal-ready', async () => {
  const data = await loadData('local');
  const money = n => '¥' + n.toLocaleString('ja-JP');
  const total = Object.values(data.daily).reduce((a,b)=>a+b,0);
  const parts = [tr('私人相簿|非公開アルバム|Private album'), ...data.companions];
  if (Object.keys(data.daily).length) parts.push('PEM '+money(total));
  $('#stats').prepend(el('p','',parts.join(' · ')));
  for (const [date,n] of Object.entries(data.daily)){
    $('#day-'+date+' .day-count').append(' · PEM '+money(n));
  }
  all('.links,.back,header nav,footer a:first-child,.overview').forEach(n=>n.remove());
  $('.brand').removeAttribute('href');
  const extra = el('small');
  $('#caption').after(extra);
  const updateDetails = () => {
    const p=album[index];
    extra.textContent=[p.taken,p.gps?.map(n=>n.toFixed(5)).join(', ')].filter(Boolean).join(' · ');
  };
  new MutationObserver(updateDetails).observe($('#caption'),{childList:true});
  navigate();
});
"""

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--originals',type=Path)
    parser.add_argument('--private',action='store_true')
    parser.add_argument('--extra',type=Path,help='Local JSON mapping relative photo paths to stop IDs')
    parser.add_argument('--companion',action='append',default=[])
    parser.add_argument('--pem',type=Path,help='Monthly JSON ledger')
    parser.add_argument('--trip',help='Exact trip label')
    build(parser.parse_args())
