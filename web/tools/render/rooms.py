# غرف الأتيليه: غرفة كاملة من بضاعة السوق بمقاسها، ومكان كل قطعة بالصورة ينحفظ حتى تنضغط
# python3 rooms.py w|t W H SPP OUT room...
from sets import *
import sets,json,io
from bpy_extras.object_utils import world_to_camera_view as v2c
X='/home/user/souq-tashteeb/img/x/'
HOT={}
def xt(k,s,rough=.45,rot=0,bump=.15,file=None,tint=None,coat=0):
    n='xt'+k
    if n in MT:return MT[n]
    m=mat(n,'#888888',rough=rough,coat=coat);nt=m.node_tree;b=next(q for q in nt.nodes if q.type=='BSDF_PRINCIPLED');c=nt.nodes.new('ShaderNodeTexCoord');q=nt.nodes.new('ShaderNodeMapping');t=nt.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(file or X+k+'.webp',check_existing=True)
    w,h=t.image.size;q.inputs['Scale'].default_value=(1/s,w/h/s,1/s);q.inputs['Rotation'].default_value=(0,0,D(rot));nt.links.new(c.outputs['UV'],q.inputs[0]);nt.links.new(q.outputs[0],t.inputs[0]);o=t.outputs[0]
    if tint:
        x=nt.nodes.new('ShaderNodeMix');x.data_type='RGBA';x.blend_type='MULTIPLY';x.inputs[0].default_value=1;A=[i for i in x.inputs if i.type=='RGBA'];nt.links.new(o,A[0]);A[1].default_value=lin(tint);o=[z for z in x.outputs if z.type=='RGBA'][0]
    nt.links.new(o,b.inputs['Base Color'])
    if bump:bp=nt.nodes.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.004;nt.links.new(t.outputs[0],bp.inputs['Height']);nt.links.new(bp.outputs[0],b.inputs['Normal'])
    return m
TX=V2+'tx/'
def shell(wall,floor,L=-2.95,R=3.6,H=3.05,win=(-3.0,-.95,.0,2.62),skirt='#f3f1ec',side=None,ceil=True):
    """حايط ورا وحايط يسار بيه شباك لحد الأرض، والشمس تدخل منه"""
    box(wall,L,R+3,0,.2,0,H,tag='W');s=side or wall;y0,y1,z0,z1=win
    for a in((-9,y0,0,H),(y1,.2,0,H),(y0,y1,z1,H),(y0,y1,0,z0)):
        if a[1]>a[0] and a[3]>a[2]:box(s,L-.22,L,a[0],a[1],a[2],a[3],tag='W')
    box(floor,L-.3,R+3,-9,.2,-.1,0,tag='F')
    if ceil:box(mat('ceil','#f7f6f3',rough=.95),L-.3,R+3,-9,.2,H,H+.1,tag='W')
    if skirt:
        k=mat('sk',skirt,rough=.5);box(k,L,R+3,-.015,0,0,.10,.003,tag='W')
        for a,b in((-9,y0),(y1,0)):box(k,L,L+.015,a,b,0,.10,.003,tag='W')
    f=mat('fr','#24262a',rough=.4,metal=.4);w=.045
    for y in(y0,(y0+y1)/2,y1):box(f,L-.14,L-.08,y-w/2,y+w/2,z0,z1,.003,'W')
    for z in(z0+w/2,z0+(z1-z0)*.72,z1-w/2):box(f,L-.14,L-.08,y0,y1,z-w/2,z+w/2,.003,'W')
def sheer(L,y0,y1,z1):
    """ستارة شفافة خفيفة يم الشباك"""
    m=bpy.data.materials.new('sheer');m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');t=nt.nodes.new('ShaderNodeBsdfTransparent');d=nt.nodes.new('ShaderNodeBsdfTranslucent');d.inputs[0].default_value=lin('#f6f2ea');e=nt.nodes.new('ShaderNodeBsdfDiffuse');e.inputs[0].default_value=lin('#f6f2ea');a=nt.nodes.new('ShaderNodeMixShader');b=nt.nodes.new('ShaderNodeMixShader');a.inputs[0].default_value=.5;b.inputs[0].default_value=.80;nt.links.new(d.outputs[0],a.inputs[1]);nt.links.new(e.outputs[0],a.inputs[2]);nt.links.new(t.outputs[0],b.inputs[1]);nt.links.new(a.outputs[0],b.inputs[2]);nt.links.new(b.outputs[0],o.inputs[0])
    n=240;V=[];F=[]
    for i in range(n+1):
        u=i/n;y=y0+(y1-y0)*u;x=L+.07+.032*math.sin(u*(y1-y0)*52+.8*math.sin(u*17));V+=[(x,y,.015),(x,y,z1)]
    for i in range(n):F.append((2*i,2*i+2,2*i+3,2*i+1))
    me=bpy.data.meshes.new('sh');me.from_pydata(V,[],F);q=link(me,m,'W');[setattr(p,'use_smooth',True) for p in me.polygons]
def day(sd=(.80,.30,-.46),e=4.6,c='#ffedd2',w=1.0,fill=70):
    world('#eaf1fb',w);sun(sd,e,c,.8);area((1.2,-7.4,2.8),(0,-.6,1),5,2.6,fill*2.6,'#fffaf4');area((-3.35,-2.0,1.5),(0,-1.6,.9),2.1,2.6,fill*3.6,'#f4f8ff')
def eye(x,y,z,yaw,lens,sy,W,HH):
    k=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',k);bpy.context.scene.collection.objects.link(o);bpy.context.scene.camera=o;k.sensor_width=36;k.sensor_fit='HORIZONTAL';k.lens=lens;k.shift_y=sy;o.location=(x,y,z);o.rotation_euler=(D(90),0,D(yaw));return o
R={}
def rm(f):R[f.__name__]=f;return f
@rm
def salon():
    shell(mat('wl','#e9e4da',rough=.93,nor='plastered_wall_04_n',ns=.22,size=3),xt('parq_herring',2.0,.34,bump=.05,file=TX+'herringbone_parquet_d.jpg',tint='#ffe6c8'))
    sheer(-2.95,-3.2,-2.35,2.9);sheer(-2.95,-1.15,-.55,2.9)
    P('sofa7',-.10,-.66,0);P('rug5',-.05,-1.95,0);P('coffee2',-.25,-1.95,20);P('arm4',1.75,-1.75,-42);P('lamp2',1.42,-.42,0);P('side3',-1.62,-.55,0);P('vase5',-1.62,-.55,z=.53,s=1.25);P('plant2',-2.42,-.52,s=1.18);P('pend3',.0,-1.55,hang=3.05,s=.80);P('vase4',-.42,-1.9,z=.49,s=.9)
    card('art',.0,-.035,1.05,z=1.22);P('pouf',-1.72,-2.25,62,s=.82);P('mirror2',1.95,-.035,z=1.15,s=1.25);P('tv2',2.95,-.45,-0) if 0 else None
    HOT.update(floor=('parq_herring',(.95,-2.45,0),(1.05,-2.0,0)),wall=('paint_color',(-1.1,0,2.35),(.95,0,2.2)))
    return dict(w=(.02,-6.3,1.32,2.2,33.5,-.045),t=(-.08,-6.4,1.36,.6,54,-.06),ev=.55,h=(1.62,-6.3,1.32,1.2,27.5,-.045))
@rm
def cafe():
    shell(xt('brick',1.0,.85,bump=.6,file=TX+'tabuq_d.jpg',tint='#dcdcdf'),xt('terrazzo',1.5,.22,bump=0,file=TX+'h_terrazzo.jpg',coat=.3),skirt='#2a2725',R=5.2,win=(-3.1,-1.0,.55,2.6))
    P('booth',-1.55,-.42,0);P('cafeset',-1.45,-1.95,8);P('coffeebar',1.62,-.95,0);P('stool4',1.15,-1.95,170);P('stool4',2.05,-1.98,195,tag='stool4b')
    card('espresso',1.95,-1.0,.42,z=1.12)
    for i,x in enumerate((-1.75,-.75)):P('pendant',x,-1.0,hang=3.05,s=.85,tag='pendant%d'%i);lit('pendant%d'%i,1.6)
    for i,x in enumerate((.95,1.62,2.3)):P('pend4',x,-1.15,hang=3.05,s=.88,tag='pend4%d'%i)
    P('plant2',.05,-.45,s=1.15);P('menub',-2.42,-1.0,38,s=.72);P('mirror3',-1.55,-.035,z=1.38,s=1.05)
    for x in(-1.75,-.75,.95,1.62,2.3):bulb(x,-1.1,2.05,13,'#ffc890',.09)
    HOT.update(floor=('terrazzo',(-.35,-2.9,0),(-.4,-2.6,0)),wall=('brick',(-.55,0,2.0),(.05,0,1.95)))
    return dict(w=(.35,-6.4,1.36,1.0,31,-.02),t=(-.72,-6.4,1.36,1.2,49,-.03),day=dict(e=4.2,w=.9,fill=70,c='#fff0dc'),ev=.35,h=(2.75,-6.4,1.36,.5,29,-.03))
@rm
def bw():
    shell(mat('wl2','#efeeec',rough=.93,nor='plastered_wall_04_n',ns=.15,size=3),xt('marble_carrara',1.9,.10,bump=0,coat=.3))
    P('sofa6',-.15,-.70,0);P('rug4',-.1,-2.0,0,s=1.12);P('coffee5',-.10,-1.95,0,s=1.25);P('arm2',1.95,-1.65,-35);P('lamp',1.55,-.42)
    P('pend4',-.95,-.75,hang=3.05);P('pend4',.65,-.75,hang=3.05,tag='pend4b');P('shelf2',-2.25,-.42,0);P('vase6',-.02,-1.95,z=.55,s=.8);P('frame',-.55,-.05,z=1.25);P('mirror',.35,-.04,z=1.28,s=1.15);P('horse',-2.4,-.42,z=1.02,s=1) if 0 else None;P('planter4',-1.72,-.40,s=1.0)
    HOT.update(floor=('marble_carrara',(1.05,-2.75,0),(1.0,-2.3,0)),wall=('paint_white',(1.15,0,2.35),(1.1,0,2.3)))
    return dict(w=(.15,-6.4,1.36,1.2,31,-.03),t=(-.1,-6.4,1.36,.8,45,-.04))
@rm
def bed():
    shell(mat('wl3','#cfd3c6',rough=.93,nor='plastered_wall_04_n',ns=.2,size=3),xt('parq_walnut',1.6,.34,bump=.05,file=TX+'wood_floor_d.jpg',tint='#e0a878',rot=90))
    sheer(-2.95,-3.2,-2.35,2.9);sheer(-2.95,-1.15,-.55,2.9)
    P('bed3',-.30,-1.10,0);P('rug2',-.30,-1.95,0);P('side3',-1.42,-.42);P('side3',.82,-.42,tag='side3b');P('lamp3',-1.42,-.42,z=.53);P('lamp3',.82,-.42,z=.53,tag='lamp3b');lit('lamp3',1.9);lit('lamp3b',1.9)
    P('bench2',-.30,-2.55,0);P('dresser',2.15,-.36,0,s=1.0);P('mirror2',2.15,-.035,z=1.30,s=1.25);P('vase2',1.72,-.36,z=1.02,s=.9);P('plant2',-2.45,-.48,s=1.15);P('globe',-.30,-1.3,hang=3.05,s=.95);P('arm3',2.05,-1.95,-38)
    HOT.update(floor=('parq_walnut',(1.15,-2.75,0),(1.05,-2.35,0)),wall=('paint_color',(-1.3,0,2.1),(-1.25,0,2.1)))
    return dict(w=(.35,-6.6,1.42,.6,31,-.035),t=(-.3,-6.6,1.42,.4,47,-.05),h=(1.75,-6.6,1.42,.2,27.5,-.03))
@rm
def office():
    shell(mat('wl4','#e6e5e1',rough=.93,nor='plastered_wall_04_n',ns=.2,size=3),xt('parq_smoked',1.9,.4,bump=.05,rot=90))
    box(xt('slats',.62,.5,bump=.7),-1.25,1.55,-.03,.0,0,3.05,tag='W')
    P('desk3',.15,-1.25,0,s=1.35);P('ochair3',.10,-.62,180);P('lamp4',.62,-1.2,z=1.03,s=.95);lit('lamp4',1.8);P('shelf4',2.25,-.28,0);P('planter3',-1.62,-.45,s=1.35);P('rug4',.15,-1.6,0,s=1.15);P('arm6',-1.75,-1.95,42);P('side2',-2.35,-1.15,0);P('pend4',.15,-1.2,hang=3.05);P('frame',-2.05,-.05,z=1.35);P('vase6',-.25,-1.25,z=1.03,s=.8);P('basket',.95,-1.0,z=0) if 0 else None;P('plant2',1.62,-.5,s=1.1)
    HOT.update(floor=('parq_smoked',(1.35,-2.75,0),(1.05,-2.45,0)),wall=('slats',(1.05,-.03,2.2),(1.05,-.03,2.2)))
    return dict(w=(.25,-6.4,1.36,1.2,31,-.03),t=(.12,-6.4,1.36,0,45,-.03))
@rm
def barber():
    shell(mat('wl5','#e7e3dc',rough=.93,nor='plastered_wall_04_n',ns=.2,size=3),xt('terrazzo',1.5,.22,bump=0,file=TX+'h_terrazzo.jpg',coat=.3),R=4.2,skirt=None)
    box(xt('zellige',.8,.12,bump=.25,coat=.5,file=TX+'k_zel_d.jpg',tint='#2f6f5b'),-2.95,7,-.02,.0,0,1.95,tag='W')
    for i,x in enumerate((-.95,1.05)):P('station',x,-.30,0,tag='station%d'%i)
    P('barber2',-.95,-1.55,158);P('barber2',1.05,-1.55,-160,tag='barber2b')
    P('arm7',-2.15,-2.35,62);P('side3',-2.45,-1.45,0);P('vase5',-2.45,-1.45,z=.53,s=1.1);P('planter4',-2.42,-.45,s=1.35);P('plant2',2.62,-.5,s=1.15)
    for i,x in enumerate((-.95,.05,1.05)):P('globe',x,-1.1,hang=3.05,s=.9,tag='globe%d'%i);bulb(x,-1.1,2.1,9,'#ffd3a0',.09)
    HOT.update(floor=('terrazzo',(.15,-2.9,0),(-.15,-2.7,0)),wall=('zellige',(.05,0,1.55),(.05,0,1.5)))
    return dict(w=(.15,-6.4,1.36,.6,30,-.03),t=(.03,-6.4,1.36,.3,42,-.03),day=dict(e=4.2,w=.95,fill=74,c='#fff0dc'),ev=.12)
def spots(room,v):
    """مكان كل قطعة: نقطة ظاهرة فعلاً من الكاميرا، أقرب وحدة لوسط القطعة"""
    sc=bpy.context.scene;c=sc.camera;dg=bpy.context.evaluated_depsgraph_get();o=[];org=c.matrix_world.translation
    for t,l in ITEMS.items():
        k=t.rstrip('b') if t.rstrip('b') in KEYS else t.rstrip('0123456789');k=t if t in KEYS else k
        P_=[]
        for q in l:
            if q.type=='MESH':
                vs=q.data.vertices
                for u in list(vs)[::max(1,len(vs)//220)]:P_.append(q.matrix_world@u.co)
        vis=[]
        for p in P_:
            n=v2c(sc,c,p)
            if not(.02<n.x<.98 and .03<n.y<.97):continue
            d=(p-org);h=sc.ray_cast(dg,org,d.normalized(),distance=d.length+.02)
            if h[0] and h[4].get('tag')=='item:'+t:vis.append((n.x,1-n.y))
        if len(vis)<max(3,.06*len(P_)):continue
        a=np.array(vis);m=(a.min(0)+a.max(0))/2;i=np.argmin(((a-m)**2).sum(1));o.append([k,round(float(a[i][0]),4),round(float(a[i][1]),4)])
    for a in HOT.values():
        n=v2c(sc,c,Vector(a[2 if v=='t' else 1]));o.append([a[0],round(n.x,4),round(1-n.y,4)])
    return o
KEYS=set(json.load(io.open('/home/user/ziru/src/data/catalog.json'))['cm'])
def go(k,v,W,HH,spp,p):
    reset();HOT.clear();s=setup(W,HH,spp);i=R[k]();day(**i.get('day',{}));a=i[v];eye(*a,W,HH);bpy.context.view_layer.update()
    j=spots(k,v);json.dump(j,io.open(p[:-4]+'.json','w'));s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=i.get('ev',.35);s.cycles.adaptive_threshold=.02;s.cycles.diffuse_bounces=5;s.render.filepath=p;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    v,W,HH,spp,out=sys.argv[1],*map(int,sys.argv[2:5]),sys.argv[5];O=Z+'ziru/rooms/'+out+'/';os.makedirs(O,exist_ok=True)
    for k in sys.argv[6:] or list(R):
        t0=time.time()
        try:go(k,v,W,HH,spp,O+f'{k}-{v}.png');print('DONE',k,v,round(time.time()-t0),flush=True)
        except Exception as e:
            import traceback;traceback.print_exc();print('ERR',k,e,flush=True)
