# استوديو تصوير المنتجات: كل منتج بمقاسه بمشهد قسمه، حايط وأرضية وشمس وظل حقيقي
# python3 prod.py W H SPP OUT key...
from sets import *
import sets,json,io
CAT=json.load(io.open('/home/user/ziru/src/data/catalog.json'));CM=CAT['cm'];Q='/home/user/souq-tashteeb/img/q/';X='/home/user/souq-tashteeb/img/x/'
G=dict(base='plaster insul gyps tools',surface='tiles marble clad paint',water='plumb bath',power='elec light power smart',open='wood alum kitchen',air='cool appl',home='decor textile art kids',yard='out plants',pro='cafe shopfit office salon gym')
DG={d:g for g,l in G.items() for d in l.split()};IM={}
for sh in CAT['shops']:
    for n,d,p,u,im in sh['items']:IM.setdefault(im,(n,DG[d]))
WALL=dict(base=['#c3bbae','#8f877b','#e4ded3'],surface=['#d0683f','#f0c6ac','#a24a2a'],water=['#a9d3da','#5f9fae','#e2f0f1'],power=['#4a2844','#c9a3b8','#7a3a58'],open=['#3c7058','#abcab6','#2b5342'],air=['#dde5e4','#94abb1','#c3d0d2'],home=['#3b62c8','#b6c7f2','#203f94'],yard=['#9dab52','#c8d38c','#6f7f35'],pro=['#8e2a3b','#e7b6bb','#5f1a28'])
SUNG=dict(base=dict(kind='open',size=(2.5,3.5),at=(.45,0,1.35)),surface=dict(kind='open',size=(2.6,3.5),at=(.45,0,1.35)),water=dict(kind='blind',size=(2.7,3.7),at=(.40,0,1.35)),power=dict(size=(2.5,3.6),at=(.40,0,1.35)),open=dict(bars=(3,1),size=(2.9,3.5),at=(.45,0,1.35),gap=.14),air=dict(kind='blind',size=(2.8,3.6),at=(.42,0,1.35)),home=dict(kind='arch',size=(2.7,3.9),at=(.38,0,1.25)),yard=dict(kind='palm',at=(.2,0,1.5),dist=5),pro=dict(kind='round',size=(3.1,3.3),at=(.38,0,1.35)))
SZ=dict(parq_oak=1.3,parq_walnut=1.3,woodtile=1.2,porc_grey=1.2,porc_beige=1.2,marble_beige=1.6,marble_mosul=1.6,terrazzo=1,interlock=1.6,glaze=.8,cer_white=1.2,brick=1,stone=1.5,parq_herring=2,parq_smoked=1.9,marble_carrara=2.2,marble_green=2.2,microcement=3,cotto=1.6,slats=.6,granite=1.2,wp_modern=1,wp_classic=1)
GLOSS=dict(porc_beige=.08,cer_white=.06,granite=.34,marble_beige=.1,marble_mosul=.12,marble_carrara=.1,marble_green=.08,glaze=.1,parq_oak=.4,parq_walnut=.38,parq_herring=.35,parq_smoked=.4,terrazzo=.25)
LAMP='globe pend3 pendant chand chand2 lamp lamp2 lamp3 lamp4 plamp wallight lantern2 candle'.split()
def lab(c):
    a=np.array(lin('#%02x%02x%02x'%tuple(int(v) for v in c))[:3]);M=np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]]);x=M@a/np.array([.9505,1,1.089]);f=np.where(x>.008856,np.cbrt(x),7.787*x+16/116);return np.array([116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])])
def pick(k,g):
    """من ألوان القسم الثلاثة، اللي يبيّن القطعة أكثر"""
    from PIL import Image
    a=np.asarray(Image.open(Q+k+'.webp').convert('RGBA').resize((64,64))).reshape(-1,4).astype(float);a=a[a[:,3]>200][:,:3];P_=[lab(c) for c in a[::9]] or [np.array([50,0,0])]
    W=WALL[g] if k not in LAMP else [WALL[g][0],WALL[g][2]];h=lambda s:int(s[1:3],16)*1
    sc=[np.percentile([np.linalg.norm((p-lab([int(w[i:i+2],16) for i in(1,3,5)]))*np.array([1.2,.7,.7])) for p in P_],25) for w in W];o=sorted(range(len(W)),key=lambda i:-sc[i])
    n=sum(map(ord,k));return W[o[0] if len(o)<2 or sc[o[1]]<.86*sc[o[0]] else o[n%2]]
def ext(tag):
    P_=[o.matrix_world@Vector(c) for o in ITEMS[tag] if o.type=='MESH' for c in o.bound_box];return [min(p[i] for p in P_) for i in range(3)],[max(p[i] for p in P_) for i in range(3)]
def xm(k,m=None,size=None,rough=None):
    n='xm'+k
    if n in MT:return MT[n]
    m=mat(n,'#888888',rough=GLOSS.get(k,.6) if rough is None else rough,coat=.35 if GLOSS.get(k,1)<.2 else 0);nt=m.node_tree;b=next(q for q in nt.nodes if q.type=='BSDF_PRINCIPLED');c=nt.nodes.new('ShaderNodeTexCoord');q=nt.nodes.new('ShaderNodeMapping');s=1/(size or SZ[k]);q.inputs['Scale'].default_value=(s,)*3;t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(X+k+'.webp',check_existing=True)
    if t.image.size[0]!=t.image.size[1]:q.inputs['Scale'].default_value=(s,s*t.image.size[0]/t.image.size[1],s)
    nt.links.new(c.outputs['UV'],q.inputs[0]);nt.links.new(q.outputs[0],t.inputs[0]);nt.links.new(t.outputs[0],b.inputs['Base Color'])
    bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.25 if k not in('brick','stone','slats','interlock') else .8;bp.inputs['Distance'].default_value=.006;nt.links.new(t.outputs[0],bp.inputs['Height']);nt.links.new(bp.outputs[0],b.inputs['Normal']);return m
TILE=dict(porc_grey=.6,porc_beige=.6,cer_white=.3,glaze=.2,terrazzo=.5,cotto=.4,marble_beige=.8,marble_mosul=.8,granite=.6)
def joint(k):
    from PIL import Image
    a=np.asarray(Image.open(X+k+'.webp').convert('L')).astype(float);n=a.shape[0]*TILE[k]/SZ[k];o=[]
    for v in(a.mean(0),a.mean(1)[::-1]):
        d=np.abs(v-np.convolve(np.pad(v,12,'wrap'),np.ones(25)/25,'valid'));m=int(round(n));q=[d[i::m].sum() if m<len(d) else d[i] for i in range(min(m,len(d)))];o.append(int(np.argmax(q))/len(v))
    return o
def lean(o,x,y,a,r=0):o.matrix_world=T((x,y,0))@RZ(r)@Matrix.Rotation(D(a),4,'X')@o.matrix_world
FW,FH=3.0,3.75;CZ=[1.36]
YAW={}
for k in 'arm arm2 arm3 arm4 arm5 arm6 arm7 chair3 chair5 chair6 dchair lounge rocking stool stool2 stool4 stool5 ochair ochair2 barber2 lounger'.split():YAW[k]=-28
for k in 'mirror mirror2 mirror3 frame wallight ac door screen tv tv2 gclock mclock window wclock cctv chand chand2 globe pendant pend3 pend4 cfan'.split():YAW[k]=0
def above(tag,z):
    """الضوه بس من هذا الارتفاع وفوق: الشمسية تضوي والقاعدة لا"""
    for o in ITEMS[tag]:
        if o.type!='MESH':continue
        for sl in o.material_slots:
            nt=sl.material.node_tree
            if sl.material.get('abv'):continue
            sl.material['abv']=1;b=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None);e=b and b.inputs['Emission Strength']
            if not b or not e.is_linked:continue
            f=e.links[0].from_socket;g=nt.nodes.new('ShaderNodeNewGeometry');x=nt.nodes.new('ShaderNodeSeparateXYZ');c=nt.nodes.new('ShaderNodeMath');c.operation='GREATER_THAN';c.inputs[1].default_value=z;m=nt.nodes.new('ShaderNodeMath');m.operation='MULTIPLY'
            nt.links.new(g.outputs['Position'],x.inputs[0]);nt.links.new(x.outputs[2],c.inputs[0]);nt.links.new(c.outputs[0],m.inputs[0]);nt.links.new(f,m.inputs[1]);nt.links.new(m.outputs[0],e)
def scene(k):
    n,g=IM[k];c=pick(k,g);CZ[0]=1.36;studio(c);cm=CM.get(k,'');wall=cm.endswith('w');hang=cm.endswith('h');h=float(''.join(ch for ch in cm if ch.isdigit()) or 60)
    if k in SZ and k not in('wp_modern','wp_classic'):
        m=xm(k)
        if k=='microcement':
            q=next(n for n in m.node_tree.nodes if n.type=='MAPPING');q.inputs['Location'].default_value=(.5,.12,0)
        if k in TILE:
            u,v=joint(k);q=next(n for n in m.node_tree.nodes if n.type=='MAPPING');q.inputs['Location'].default_value=(u,v,0);e=TILE[k];W_=round(1.55/e)*e;H_=round(2.2/e)*e;o=box(m,0,W_,-.03,0,0,H_,0,'x');lean(o,-.22-W_/2,-.16,4)
        else:o=box(m,-.80,.80,-.03,0,0,2.25,.003,'x');lean(o,-.22,-.16,4)
        t=box(m,-.36,.36,-.024,0,0,.72 if k not in('parq_oak','parq_walnut','woodtile','parq_smoked','parq_herring','slats') else 1.30,.002,'x');lean(t,.66,-.62,13,-14)
        for i in range(4):box(m,.02+(i%2)*.012,.62+(i%2)*.012,-1.32,-.92,i*.026,i*.026+.022,.002,'x')
        return g,c
    if k in('wp_modern','wp_classic'):
        m=xm(k,rough=.85);box(m,-.95,.30,-.012,0,.0,3.9,0,'x')
        for x,r_,z in((.78,.10,0),(1.02,.10,0)):cyl(m,r_,z,.92+(x>1)*-.0,x,-.55 if x<1 else -.42,tag='x')
        return g,c
    if os.path.exists(GLB+k+'.glb') and k!='cctv':
        d=put(k,0,0);lo,hi=ext(k);w,dp,hh=hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2];rug=hh<.06*max(w,dp)
        for o in list(ITEMS[k]):bpy.data.objects.remove(o,do_unlink=True)
        y=YAW.get(k,16 if w>1.5*hh else -20)
        if rug:
            s=min(2.0/w,2.5/dp) if w<dp else min(1.9/dp,2.3/w);put(k,0,0,s=s);R=T((0,-.03,1.72 if 1 else 0))@Matrix.Rotation(D(90),4,'X')@(RZ(90) if w>dp and dp*s<1.9 and w*s>2.0 else I)
            for o in ITEMS[k]:
                if o.parent is None:o.matrix_world=R@o.matrix_world
            return g,c
        a=D(abs(y));bw=w*math.cos(a)+dp*math.sin(a);small=hh<.5 and max(w,dp)<.75 and not wall and not hang
        if wall:s=min(1.75/bw,1.8/hh);z=2.0-hh*s/2 if k not in('door','window') else 0;put(k,0,-dp*s/2-.012,0,z=z,s=s)
        elif hang and k in('fan','cfan'):
            put(k,0,0,s=1);bpy.context.view_layer.update();V=np.array([tuple(o.matrix_world@v.co) for o in ITEMS[k] if o.type=='MESH' for v in o.data.vertices]);top=V[:,2].max();c_=V[V[:,2]>top-.12*np.ptp(V[:,2])].mean(0);s=1.18/np.linalg.norm(V[:,:2]-c_[:2],axis=1).max()
            for o in list(ITEMS[k]):bpy.data.objects.remove(o,do_unlink=True)
            put(k,0,0,s=1);bpy.context.view_layer.update();R=T((0,-1.0,2.45))@Matrix.Rotation(D(-20),4,'X')@RZ(dict(fan=20,cfan=50)[k])@Matrix.Scale(s,4)@T((-c_[0],-c_[1],-top))
            for o in ITEMS[k]:
                if o.parent is None:o.matrix_world=R@o.matrix_world
            cyl(mat('rod','#1c1c1c',rough=.35),.022,2.43,3.8,0,-1.0,tag='x')
        elif hang:s=min(1.9/bw,2.35/hh);put(k,0,-.95,0,hang=3.42,s=s)
        elif k in('door','window'):s=min(2.0/bw,2.75/hh);put(k,0,-dp*s/2-.01,0,z=0 if k=='door' else .8,s=s)
        elif small:
            s=min(1.35/bw,1.45/hh);plinth(c,-.92,.92,-1.65,-.35,.62);put(k,0,-1.0,y,z=.62,s=s)
        else:s=min(2.22/bw,2.25/hh);CZ[0]=min(1.36,max(.98,.72+.38*hh*s));put(k,.02,-max(.45,min(1.25,dp*s*.62+w*s*math.sin(a)*.4+.12)),y,s=s)
        if k=='lamp2':
            bpy.context.view_layer.update();V=np.array([tuple(o.matrix_world@v.co) for o in ITEMS[k] if o.type=='MESH' for v in o.data.vertices]);px=np.median(V[(V[:,2]>V[:,2].max()*.35)&(V[:,2]<V[:,2].max()*.6)][:,:2],axis=0);far=V[np.linalg.norm(V[:,:2]-px,axis=1)>.05*np.ptp(V[:,2])/1.5];far=far[far[:,2]>V[:,2].max()*.7];f_=far[np.linalg.norm(far[:,:2]-px,axis=1).argmax()]
            d_=(f_[:2]-px)/np.linalg.norm(f_[:2]-px);r_=f_[2]-far[:,2].min();bpy.ops.mesh.primitive_uv_sphere_add(radius=r_*1.012,segments=64,ring_count=32,location=(f_[0]-d_[0]*r_,f_[1]-d_[1]*r_,f_[2]));o=bpy.context.object;bpy.ops.object.shade_smooth();gm=mat('globe','#ffe9d0',rough=.3);b=next(q for q in gm.node_tree.nodes if q.type=='BSDF_PRINCIPLED');b.inputs['Emission Color'].default_value=lin('#ffcf96');b.inputs['Emission Strength'].default_value=1.9;o.data.materials.append(gm)
        if k in LAMP:
            lo,hi=dict(lamp2=(.98,.99),lantern2=(.10,.28)).get(k,(.35,.62));lit(k,2.6 if k not in('chand','chand2') else 3.2,lo=lo,hi=hi)
            if k in('lamp','lamp2','lamp3','plamp'):
                bpy.context.view_layer.update();a_,b_=ext(k);above(k,a_[2]+(b_[2]-a_[2])*dict(lamp=.84,lamp2=.80,lamp3=.56,plamp=.70)[k])
                if k=='lamp':bulb((a_[0]+b_[0])/2,(a_[1]+b_[1])/2,b_[2]-.22,16,'#ffc98a',.05)
        if k=='lamp2':
            lo,hi=ext(k);bulb(lo[0]+.13,lo[1]-.22,hi[2]-.25,7,'#ffd9a8',.10)
        return g,c
    im=bpy.data.images.load(Q+k+'.webp',check_existing=True);r=im.size[0]/im.size[1];small=h<=46 and not wall and not hang and cm[-1:]!='s' or k in('grout','wire','switch','solarcable','conduit','paint_l','paint_white','paint_color','primer','putty','spot')
    if k=='ceiling':
        hh=2.3/r;card(k,0,-.75,hh,z=2.05-hh/2);w_=mat('wire','#5a564e',rough=.4)
        for x,z in((-.62,2.12),(.55,2.22)):cyl(w_,.006,z,3.7,x,-.78,tag='x')
    elif small and not wall and not hang:hh=min(1.35/r,1.5);plinth(c,-.92,.92,-1.55,-.35,.62);card(k,0,-.95,hh,z=.62)
    elif wall:hh=min(1.6/r,1.7);card(k,0,-.03,hh,z=2.0-hh/2)
    elif hang and k=='track':
        hh=2.1/r;card(k,0,-.75,hh,z=2.25-hh/2);w_=mat('wire','#2a2a2a',rough=.4)
        for x in(-.8,.8):cyl(w_,.006,2.25+hh/2-.02,3.7,x,-.75,tag='x')
    elif hang:hh=min(2.0/r,2.3);card(k,0,-.9,hh,z=3.42-hh)
    else:hh=min(2.05/r,2.2);CZ[0]=min(1.36,max(1.0,.74+.38*hh));card(k,0,-.8,hh)
    for o in ITEMS[k]:
        m=o.data.materials[0];b=next(q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED');b.inputs['Emission Strength'].default_value=.42
    return g,c
def go(k,W,HH,spp,p):
    reset();s=setup(W,HH,spp);g,c=scene(k);night=k in LAMP
    world('#f1f3f7' if not night else '#d8c6e0',.95 if not night else .78)
    if not night:sun(SUN,3.0,'#fff1dc',.7);gobo(SUN,**SUNG[g])
    area((-3,-6,4.5),(0,0,1.2),4,3,125 if not night else 45,'#ffffff')
    if night:bulb(0,-1.0,1.7 if CM.get(k,'').endswith('h') else 1.55,14,'#ffc98a',.12)
    cam(0,CZ[0],FW,W,HH,dist=9,eye=1.95);s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=.10;s.cycles.adaptive_threshold=.035;s.cycles.diffuse_bounces=2;s.cycles.max_bounces=5;s.render.filepath=p;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    W,HH,spp,out=*map(int,sys.argv[1:4]),sys.argv[4];O=Z+'ziru/prod/'+out+'/';os.makedirs(O,exist_ok=True)
    K=sys.argv[5:] or list(IM)
    for k in K:
        if os.path.exists(O+k+'.png') and len(K)>40:continue
        t0=time.time()
        try:go(k,W,HH,spp,O+k+'.png');print('DONE',k,round(time.time()-t0,1),flush=True)
        except Exception as e:
            import traceback;traceback.print_exc();print('ERR',k,e,flush=True)
