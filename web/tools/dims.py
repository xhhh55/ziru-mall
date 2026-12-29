"""أبعاد كل قطعة من مجسمها نفسه: العرض والعمق والارتفاع بالسنتيمتر -> src/data/dims.json"""
import json, struct, sys, os, glob
import numpy as np
SRC = sys.argv[1] if len(sys.argv) > 1 else '../souq-tashteeb/img/m'
cat = json.load(open('src/data/catalog.json')); cm = cat['cm']; out = {}
def mat(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    m = np.eye(4); t = n.get('translation', [0, 0, 0]); q = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    x, y, z, w = q
    r = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    m[:3, :3] = r * np.array(s); m[:3, 3] = t; return m
for f in sorted(glob.glob(SRC + '/*.glb')):
    k = os.path.basename(f)[:-4]; b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n])
    lo = np.full(3, 1e9); hi = -lo
    def walk(i, m):
        global lo, hi
        nd = g['nodes'][i]; m = m @ mat(nd)
        if 'mesh' in nd:
            for p in g['meshes'][nd['mesh']]['primitives']:
                a = g['accessors'][p['attributes']['POSITION']]; q = 1.0
                if a.get('normalized'): q = {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a['componentType']]
                A, B = np.array(a['min'], float) / q, np.array(a['max'], float) / q
                for c in range(8):
                    v = (m @ np.append([(A, B)[c >> j & 1][j] for j in range(3)], 1))[:3]; lo = np.minimum(lo, v); hi = np.maximum(hi, v)
        for c in nd.get('children', []): walk(c, m)
    for r in g['scenes'][g.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    d = hi - lo; t = cm.get(k)
    h = float(''.join(c for c in t if c.isdigit() or c == '.')) if t and not t.endswith('s') else None
    if not h: h = d[1] * 100
    s = h / d[1]; w, de = d[0] * s, d[2] * s
    out[k] = [round(w), round(de), round(h)]
json.dump(out, open('src/data/dims.json', 'w'), separators=(',', ':'))
print(len(out)); print({k: out[k] for k in list(out)[::6]})
