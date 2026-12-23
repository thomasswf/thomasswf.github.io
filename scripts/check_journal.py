"""Validate the public album before deploying. Python 3, standard library only."""
from collections import Counter
from pathlib import Path
import json

root=Path(__file__).resolve().parents[1]
base=root/'assets/travel/osaka-kyoto'
journal=json.loads((base/'journal.json').read_text())
data=json.loads((base/'photos.json').read_text())
stops={s['id']:d['date'] for d in journal['days'] for s in d['stops']}
assert len(stops)==sum(len(d['stops']) for d in journal['days'])
assert len(data['photos'])==data['count']==230
assert len(set(p['thumb'] for p in data['photos']))==230
assert not (base/'local.json').exists()
for day in journal['days']:
    for s in day['stops']:
        assert len(s['title'])==len(s['body'])==3
        assert all(s['title']) and all(s['body'])
for p in data['photos']:
    assert p['date']==stops[p['stop_id']]
    assert p['width']>0 and p['height']>0
    assert set(p)<={'stop_id','file','date','thumb','width','height','medium','full','hero','lead','course','alt'}
    if 'course' in p:
        assert p['course'] in journal['courses'] and p['stop_id'].endswith('21-3')
    for size in ['thumb','medium','hero','full']:
        if size in p:
            path=base/p[size]
            assert path.resolve().is_relative_to(base) and path.read_bytes()[8:12]==b'WEBP',path
counts=Counter(p['stop_id'][13:] for p in data['photos'])
assert counts['19-2']==6
assert [counts['20-'+str(n)] for n in [2,3,4,5,7]]==[2,1,2,4,2]
assert counts['21-10']==3 and counts['22-10']==1
assert {p['course'] for p in data['photos'] if 'course' in p}==set(journal['courses'])
assert (root/'museum/raku.html').exists()
print(f"{len(stops)} stops, {len(counts)} with photographs, {data['count']} distinct images")
