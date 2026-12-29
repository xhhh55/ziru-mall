import json,sys,io
import os
sys.argv=['x','1','1','1','t']
exec(io.open('prod.py').read().split("if __name__=='__main__'")[0])
d=json.load(io.open(os.environ.get('ZR_WORK','./')+'ar/dims.json'))
w={k:pick(k,g) for k,(n,g) in IM.items()};y={}
for k,(x,h,z) in d.items():
    v=YAW.get(k,16 if x>1.5*h else -20)
    if v:y[k]=v
json.dump(dict(wall=dict(sorted(w.items())),yaw=y,night={k:1 for k in LAMP if k in w}),io.open('/home/user/ziru/src/data/walls.json','w'),indent=0)
