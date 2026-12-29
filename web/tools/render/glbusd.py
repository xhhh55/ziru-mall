# GLB الحقيقي المقاس -> USDZ للآيفون: مش مباشر بفهرس واحد، أصغر وأوضح لـ Quick Look
import os,sys;B=os.environ.get('ZR_WORK','./')+'ar/';sys.path.insert(0,B+'usdlib')
from pxr import Usd,UsdGeom,UsdShade,UsdUtils,Sdf,Gf,Vt,UsdValidation
import json,struct,os,shutil,zipfile,numpy as np
REG=UsdValidation.ValidationRegistry();CM=json.load(open('/home/user/ziru/src/data/catalog.json'))['cm'];TY=Sdf.ValueTypeNames
CT={5123:'<u2',5125:'<u4',5126:'<f4'};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def conv(k):
    b=open(B+f'glb/{k}.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bn=b[28+n:];W=B+'tmp2/'+k+'/';shutil.rmtree(W,ignore_errors=True);os.makedirs(W+'t')
    def rd(i):a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];c=NC[a['type']];return np.frombuffer(bn,CT[a['componentType']],a['count']*c,v['byteOffset']).reshape(-1,c)
    tex=[]
    for i,im in enumerate(j.get('images',[])):
        v=j['bufferViews'][im['bufferView']];f=f"t/{i}."+('png' if im['mimeType'].endswith('png') else 'jpg');open(W+f,'wb').write(bn[v['byteOffset']:v['byteOffset']+v['byteLength']]);tex.append(f)
    st=Usd.Stage.CreateNew(W+'m.usdc');UsdGeom.SetStageUpAxis(st,'Y');UsdGeom.SetStageMetersPerUnit(st,1);R=UsdGeom.Xform.Define(st,'/Root');st.SetDefaultPrim(R.GetPrim());Usd.ModelAPI(R.GetPrim()).SetKind('component')
    M=[]
    for i,m in enumerate(j.get('materials',[]) or [{}]):
        p=f'/Root/Materials/M{i}';mt=UsdShade.Material.Define(st,p);s=UsdShade.Shader.Define(st,p+'/S');s.CreateIdAttr('UsdPreviewSurface');mt.CreateSurfaceOutput().ConnectToSource(s.ConnectableAPI(),'surface');q=m.get('pbrMetallicRoughness',{});f=q.get('baseColorFactor',[1,1,1,1]);rdr=UsdShade.Shader.Define(st,p+'/uv');rdr.CreateIdAttr('UsdPrimvarReader_float2');rdr.CreateInput('varname',TY.String).Set('st');uv=rdr.CreateOutput('result',TY.Float2)
        def T(name,t,cs,scale=None,bias=None):
            h=UsdShade.Shader.Define(st,p+'/'+name);h.CreateIdAttr('UsdUVTexture');sm=j['samplers'][j['textures'][t['index']]['sampler']] if 'sampler' in j['textures'][t['index']] else {};h.CreateInput('file',TY.Asset).Set('./'+tex[j['textures'][t['index']]['source']]);h.CreateInput('st',TY.Float2).ConnectToSource(uv);h.CreateInput('sourceColorSpace',TY.Token).Set(cs)
            for a,g in(('wrapS','wrapS'),('wrapT','wrapT')):h.CreateInput(a,TY.Token).Set({33071:'clamp',33648:'mirror'}.get(sm.get(g),'repeat'))
            if scale:h.CreateInput('scale',TY.Float4).Set(Gf.Vec4f(*scale))
            if bias:h.CreateInput('bias',TY.Float4).Set(Gf.Vec4f(*bias))
            h.CreateInput('fallback',TY.Float4).Set(Gf.Vec4f(.5,.5,.5,1));return h
        I=lambda n,t:s.CreateInput(n,t);bt=q.get('baseColorTexture');am=m.get('alphaMode','OPAQUE')
        if bt:
            h=T('base',bt,'sRGB',f);I('diffuseColor',TY.Color3f).ConnectToSource(h.CreateOutput('rgb',TY.Float3))
            if am!='OPAQUE' and tex[j['textures'][bt['index']]['source']].endswith('png'):I('opacity',TY.Float).ConnectToSource(h.CreateOutput('a',TY.Float));I('opacityThreshold',TY.Float).Set(m.get('alphaCutoff',.5) if am=='MASK' else 0.)
            elif am=='BLEND':I('opacity',TY.Float).Set(f[3])
        else:
            I('diffuseColor',TY.Color3f).Set(Gf.Vec3f(*f[:3]))
            if am=='BLEND':I('opacity',TY.Float).Set(f[3])
        rt=q.get('metallicRoughnessTexture');mf,rf=q.get('metallicFactor',1),q.get('roughnessFactor',1)
        if rt:
            h=T('orm',rt,'raw',[1,rf,mf,1]);I('roughness',TY.Float).ConnectToSource(h.CreateOutput('g',TY.Float));I('metallic',TY.Float).ConnectToSource(h.CreateOutput('b',TY.Float))
        else:I('roughness',TY.Float).Set(rf);I('metallic',TY.Float).Set(mf)
        if 'normalTexture' in m:I('normal',TY.Normal3f).ConnectToSource(T('nor',m['normalTexture'],'raw',[2,2,2,1],[-1,-1,-1,0]).CreateOutput('rgb',TY.Float3))
        if 'occlusionTexture' in m:
            h=T('ao',m['occlusionTexture'],'raw');I('occlusion',TY.Float).ConnectToSource(h.CreateOutput('r',TY.Float))
        e=m.get('emissiveFactor')
        if e and max(e)>0:
            if 'emissiveTexture' in m:I('emissiveColor',TY.Color3f).ConnectToSource(T('emi',m['emissiveTexture'],'sRGB',e+[1]).CreateOutput('rgb',TY.Float3))
            else:I('emissiveColor',TY.Color3f).Set(Gf.Vec3f(*e))
        s.CreateOutput('surface',TY.Token);M.append((mt,m.get('doubleSided',False)))
    G=[]
    def mat(nd):
        if 'matrix' in nd:return np.array(nd['matrix'],float).reshape(4,4).T
        t=np.eye(4);x,y,z,w=nd.get('rotation',[0,0,0,1]);r=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);t[:3,:3]=r*np.array(nd.get('scale',[1,1,1]));t[:3,3]=nd.get('translation',[0,0,0]);return t
    def go(i,X):
        nd=j['nodes'][i];X=X@mat(nd)
        if 'mesh' in nd:
            for p in j['meshes'][nd['mesh']]['primitives']:
                a=p['attributes'];v=rd(a['POSITION'])@X[:3,:3].T+X[:3,3];N=rd(a['NORMAL'])@np.linalg.inv(X[:3,:3]) if 'NORMAL' in a else None;ix=rd(p['indices'])[:,0].astype(np.int32) if 'indices' in p else np.arange(len(v),dtype=np.int32)
                if np.linalg.det(X[:3,:3])<0:ix=ix.reshape(-1,3)[:,::-1].ravel()
                G.append((v,N,rd(a['TEXCOORD_0']) if 'TEXCOORD_0' in a else None,ix,p.get('material',0)))
        for c in nd.get('children',[]):go(c,X)
    for r in j['scenes'][0]['nodes']:go(r,np.eye(4))
    lo=np.min([g[0].min(0) for g in G],0);hi=np.max([g[0].max(0) for g in G],0);wall=CM.get(k,'').endswith('w');off=np.array([(lo[0]+hi[0])/2,lo[1],lo[2] if wall else (lo[2]+hi[2])/2])
    for i,(v,N,t,ix,mi) in enumerate(G):
        m=UsdGeom.Mesh.Define(st,f'/Root/G{i}');v=(v-off).astype('f4');m.CreatePointsAttr(Vt.Vec3fArray.FromNumpy(v));m.CreateFaceVertexCountsAttr(Vt.IntArray.FromNumpy(np.full(len(ix)//3,3,np.int32)));m.CreateFaceVertexIndicesAttr(Vt.IntArray.FromNumpy(ix));m.CreateSubdivisionSchemeAttr('none');m.CreateDoubleSidedAttr(bool(M[mi][1]));m.CreateExtentAttr([Gf.Vec3f(*map(float,v.min(0))),Gf.Vec3f(*map(float,v.max(0)))])
        if N is not None:N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);m.CreateNormalsAttr(Vt.Vec3fArray.FromNumpy(N.astype('f4')));m.SetNormalsInterpolation('vertex')
        if t is not None:pv=UsdGeom.PrimvarsAPI(m).CreatePrimvar('st',TY.TexCoord2fArray,'vertex');pv.Set(Vt.Vec2fArray.FromNumpy(np.stack([t[:,0],1-t[:,1]],1).astype('f4')))
        UsdShade.MaterialBindingAPI.Apply(m.GetPrim()).Bind(M[mi][0])
    st.GetRootLayer().Save();del st;out=B+f'usdz/{k}.usdz'
    if os.path.exists(out):os.remove(out)
    cw=os.getcwd();os.chdir(W);ok=UsdUtils.CreateNewARKitUsdzPackage('m.usdc',out);os.chdir(cw)
    s=Usd.Stage.Open(out);e=[(x.GetName(),x.GetMessage()[:160]) for x in UsdValidation.ValidationContext(REG.GetOrLoadAllValidators()).Validate(s)];z=zipfile.ZipFile(out);e+=[('file',i.filename) for i in z.infolist() if i.compress_type or not i.filename.lower().endswith(('.usdc','.jpg','.png'))];g=UsdGeom.BBoxCache(0,['default']).ComputeWorldBound(s.GetDefaultPrim()).ComputeAlignedRange();print('Z',k,os.path.getsize(out)//1024,'KB',[round(v,2) for v in g.GetMin()],[round(v,2) for v in g.GetMax()],'ok' if ok and not e else 'ERR '+str(e)[:700],flush=True)
for k in sys.argv[1:]:conv(k)
