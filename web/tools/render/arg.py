# GLB للأندرويد: بلا إضافات (صور jpg/png وأرقام float) وبالمقاس الحقيقي
import json,struct,io,sys,os,numpy as np
from PIL import Image
B=os.environ.get('ZR_WORK','./')+'ar/';SRC='/home/user/souq-hosh/img/m/';CM=json.load(open('/home/user/ziru/src/data/catalog.json'))['cm'];DIM=json.load(open(B+'dims.json'));PX=512
CT={5120:('i1',127),5121:('u1',255),5122:('<i2',32767),5123:('<u2',65535),5125:('<u4',1),5126:('<f4',1)};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def conv(k):
    b=open(SRC+k+'.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bn=b[20+n+8:];out=bytearray();bv=[]
    def add(d,t=None):
        while len(out)%4:out.append(0)
        v=dict(buffer=0,byteOffset=len(out),byteLength=len(d));t and v.update(target=t);out.extend(d);bv.append(v);return len(bv)-1
    def read(a):
        v=j['bufferViews'][a['bufferView']];ty,mx=CT[a['componentType']];nc=NC[a['type']];sz=np.dtype(ty).itemsize*nc;st=v.get('byteStride') or sz;o=v.get('byteOffset',0)+a.get('byteOffset',0);raw=np.frombuffer(bn,np.uint8,st*(a['count']-1)+sz,o);ix=(np.arange(a['count'])[:,None]*st+np.arange(sz)).ravel();x=raw[ix].tobytes();return np.frombuffer(x,ty).reshape(a['count'],nc),mx
    att=set();idx=set()
    for m in j['meshes']:
        for p in m['primitives']:
            for q,i in p['attributes'].items():att.add((i,q))
            if 'indices' in p:idx.add(p['indices'])
    A=[dict(a) for a in j['accessors']]
    for i,q in att:
        a=j['accessors'][i];x,mx=read(a)
        if a['componentType']!=5126:x=np.maximum(x.astype('<f4')/mx,-1) if a.get('normalized') else x.astype('<f4')
        if q=='NORMAL':x=x[:,:3];x=x/np.maximum(np.linalg.norm(x,axis=1,keepdims=True),1e-6)
        c=dict(componentType=5126,count=len(x),type=a['type'] if q!='NORMAL' else 'VEC3',bufferView=add(x.astype('<f4').tobytes(),34962))
        if q=='POSITION':c['min']=[float(v) for v in x.min(0)];c['max']=[float(v) for v in x.max(0)]
        A[i]=c
    for i in idx:
        x,_=read(j['accessors'][i]);t='<u2' if x.max()<65535 else '<u4';A[i]=dict(componentType=5123 if t=='<u2' else 5125,count=len(x),type='SCALAR',bufferView=add(x.astype(t).tobytes(),34963))
    use=sorted({i for i,_ in att}|idx);R={o:n for n,o in enumerate(use)};A=[A[i] for i in use]
    for m in j['meshes']:
        for p in m['primitives']:
            p['attributes']={q:R[i] for q,i in p['attributes'].items()};p.pop('targets',None)
            if 'indices' in p:p['indices']=R[p['indices']]
    ims=[];alphatex=set()
    for m in j.get('materials',[]):
        if m.get('alphaMode','OPAQUE')!='OPAQUE' and 'baseColorTexture' in m.get('pbrMetallicRoughness',{}):alphatex.add(m['pbrMetallicRoughness']['baseColorTexture']['index'])
        if m.pop('extensions',{}).get('KHR_materials_transmission'):m['alphaMode']='BLEND';f=m.setdefault('pbrMetallicRoughness',{}).setdefault('baseColorFactor',[1,1,1,1]);f[3]=.35
    T=[]
    for t in j.get('textures',[]):
        s=t.get('extensions',{}).get('EXT_texture_webp',{}).get('source',t.get('source'));q=dict(source=s);'sampler' in t and q.update(sampler=t['sampler']);T.append(q)
    ai={T[t]['source'] for t in alphatex}
    for i,im in enumerate(j.get('images',[])):
        v=j['bufferViews'][im['bufferView']];p=Image.open(io.BytesIO(bn[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]));a='A' in p.getbands() and i in ai and p.getchannel('A').getextrema()[0]<250;p=p.convert('RGBA' if a else 'RGB');r=PX/max(p.size)
        if r<1:p=p.resize((max(1,round(p.size[0]*r)),max(1,round(p.size[1]*r))),Image.LANCZOS)
        f=io.BytesIO();p.save(f,'PNG' if a else 'JPEG',**({} if a else dict(quality=78)));ims.append(dict(mimeType='image/png' if a else 'image/jpeg',bufferView=add(f.getvalue())))
    cm=CM.get(k,'');h=float(''.join(c for c in cm if c.isdigit()) or 0)/100;s=1 if cm.endswith('s') or not h or k in('cctv','slamp','candle') else h/DIM[k][1]
    N=j['nodes'];sc=j['scenes'][j.get('scene',0)];N.append(dict(name=k,scale=[s]*3,children=list(sc['nodes'])))
    ex=[e for e in j.get('extensionsUsed',[]) if e not in('EXT_texture_webp','KHR_mesh_quantization','KHR_materials_transmission')]
    J=dict(asset=dict(version='2.0',generator='ziru'),scene=0,scenes=[dict(nodes=[len(N)-1])],nodes=N,meshes=j['meshes'],accessors=A,bufferViews=bv)
    for q,v in(('materials',j.get('materials')),('textures',T),('images',ims),('samplers',j.get('samplers'))):
        if v:J[q]=v
    while len(out)%4:out.append(0)
    J['buffers']=[dict(byteLength=len(out))];js=json.dumps(J,separators=(',',':')).encode();js+=b' '*(-len(js)%4);os.makedirs(B+'glb',exist_ok=True)
    open(B+f'glb/{k}.glb','wb').write(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(out))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(out),b'BIN\0')+bytes(out));return ex,len(out)//1024,round(s,3)
if __name__=='__main__':
    K=sys.argv[1:] or sorted(DIM);tot=0
    for k in K:
        e,n,s=conv(k);tot+=n
        if e or n>1500:print(k,e,n,'KB',s)
    print('TOTAL',tot//1024,'MB',len(K))
