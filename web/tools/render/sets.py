# استوديو تصوير الأقسام: كل قسم حايطه وأرضيته لون واحد، وقطعه بنفس اللون أو قريبة منه، بشمس شباك حقيقية
import sys;import os;Z=os.environ.get('ZR_WORK','./');sys.path[:0]=[Z+'v2']
import numpy as np,random
from beit import *
T=Matrix.Translation;I=Matrix.Identity(4);RZ=lambda a:Matrix.Rotation(D(a),4,'Z')
def paint(c,rough=.82,k=None):return mat('p'+(k or c),c,rough=rough,nor='plastered_wall_04_n',ns=.10,size=3.2)
def tone(tag,c,g=.55,rough=None,only=None):
    """تلوين القطعة بلون واحد مع بقاء خامتها وتفاصيلها"""
    col=lin(c)
    for o in ITEMS[tag]:
        if o.type!='MESH':continue
        for sl in o.material_slots:
            m=sl.material
            if not m or m.get('toned') or (only and not only(m)):continue
            m['toned']=1;nt=m.node_tree;b=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if not b:continue
            i=b.inputs['Base Color']
            if i.is_linked:
                src=i.links[0].from_socket;im=next((n.image for n in nt.nodes if n.type=='TEX_IMAGE' and n.image and n.image.colorspace_settings.name=='sRGB'),None);mean=.3
                if im and im.size[0]:
                    px=np.empty(im.size[0]*im.size[1]*4,dtype=np.float32);im.pixels.foreach_get(px);px=px.reshape(-1,4)[::97];px=px[px[:,3]>.5] if (px[:,3]>.5).any() else px;l=px[:,:3];l=np.where(l<=.04045,l/12.92,((l+.055)/1.055)**2.4) if im.colorspace_settings.name=='sRGB' and not im.is_float else l;mean=max(.02,float((l@np.array([.2126,.7152,.0722])).mean()))
                bw=nt.nodes.new('ShaderNodeRGBToBW');nt.links.new(src,bw.inputs[0]);d=nt.nodes.new('ShaderNodeMath');d.operation='DIVIDE';d.inputs[1].default_value=mean;nt.links.new(bw.outputs[0],d.inputs[0]);p=nt.nodes.new('ShaderNodeMath');p.operation='POWER';p.inputs[1].default_value=g;nt.links.new(d.outputs[0],p.inputs[0]);k=nt.nodes.new('ShaderNodeMath');k.operation='MINIMUM';k.inputs[1].default_value=1.5;nt.links.new(p.outputs[0],k.inputs[0])
                v=nt.nodes.new('ShaderNodeVectorMath');v.operation='SCALE';v.inputs[0].default_value=col[:3];nt.links.new(k.outputs[0],v.inputs['Scale']);nt.links.new(v.outputs[0],i)
            else:i.default_value=col
            if not b.inputs['Metallic'].is_linked:b.inputs['Metallic'].default_value*=.25
            else:
                nt.links.remove(b.inputs['Metallic'].links[0]);b.inputs['Metallic'].default_value=0
            if rough is not None:
                for q in list(b.inputs['Roughness'].links):nt.links.remove(q)
                b.inputs['Roughness'].default_value=rough
def studio(c,floor=None):
    box(paint(c),-14,14,0,.2,-.2,9,tag='W');box(paint(floor or c,.7,'f'+(floor or c)),-14,14,-12,.2,-.2,0,tag='F')
def frame_(d,at,dist,tilt=0):
    d=Vector(d).normalized();return T(Vector(at)-d*dist)@(d.to_track_quat('Y','Z').to_matrix().to_4x4())@Matrix.Rotation(D(tilt),4,'Y')
def hide(o):o.visible_camera=False;o.visible_diffuse=False;o.visible_glossy=False;o.visible_transmission=False
def gobo(d,kind='win',size=(1.5,2.6),at=(0,0,1.7),dist=7,tilt=0,bars=(2,3),gap=.10):
    """اللي يكسر الشمس برّا الكادر: شباك، ستارة شرايح، عگد، دائرة، أو سعف نخل"""
    m=mat('blk','#000000');w,h=size;M=frame_(d,at,dist,tilt);o=[]
    bx=lambda *a:o.append(box(m,a[0],a[1],-.02,.02,a[2],a[3],tag='x'))
    if kind in('win','blind','open'):
        for a in((-30,30,h/2,30),(-30,30,-30,-h/2),(-30,-w/2,-h/2,h/2),(w/2,30,-h/2,h/2)):bx(*a)
    if kind=='win':
        for i in range(1,bars[0]):x=-w/2+w*i/bars[0];bx(x-gap/2,x+gap/2,-h/2,h/2)
        for i in range(1,bars[1]):z=-h/2+h*i/bars[1];bx(-w/2,w/2,z-gap/2,z+gap/2)
    if kind=='blind':
        n=int(h/.17)
        for i in range(n+1):z=-h/2+i*h/n;bx(-w/2,w/2,z-.032,z+.032)
        bx(-.02,.02,-h/2,h/2)
    if kind in('arch','round'):
        N=48;pts=[(w/2*math.cos(2*math.pi*i/N),h/2*math.sin(2*math.pi*i/N)) for i in range(N)] if kind=='round' else arch(0,-h/2,w,h,24,'r')
        q=slab(m,rect(-30,30,-30,30),[pts],.03,I,'x');o.append(q)
        if kind=='arch':bx(-.045,.045,-h/2,h/2)
    if kind=='palm':
        r=random.Random(7)
        for fx,fz,an,L in((-1.9,1.55,-32,2.6),(-1.2,2.0,-58,2.5),(1.9,1.9,205,2.7),(-2.0,.5,-8,2.2),(1.7,2.3,232,2.2)):
            V=[];F=[];n=34
            for i in range(n):
                t=i/n;x=L*t;z=.42*math.sin(t*2.2)-.9*t*t;l=.78*math.sin(math.pi*min(1,.12+t*.9))+.08
                for sg in(-1,1):
                    a=math.radians(62-34*t)*sg+r.uniform(-.06,.06);dx,dz=math.cos(a)*l,math.sin(a)*l-.10*l;b=len(V);V+=[(x,0,z),(x+dx*.5-.018*dz/l,0,z+dz*.5+.018*dx/l),(x+dx,0,z+dz),(x+dx*.5+.018*dz/l,0,z+dz*.5-.018*dx/l)];F.append((b,b+1,b+2,b+3))
                b=len(V);V+=[(x,0,z-.012),(x+L/n,0,z-.012),(x+L/n,0,z+.012),(x,0,z+.012)];F.append((b,b+1,b+2,b+3))
            me=bpy.data.meshes.new('f');me.from_pydata(V,[],F);q=link(me,m,'x');q.matrix_world=T((fx,0,fz))@Matrix.Rotation(D(-an),4,'Y');o.append(q)
    for q in o:q.matrix_world=M@q.matrix_world;hide(q)
def lit(tag,k=2.2,lo=.35,hi=.62,c='#ffcf96'):
    """الشمسيات الفاتحة تضوي من جوّا، والمعدن يبقى مثل ما هو"""
    for o in ITEMS[tag]:
        if o.type!='MESH':continue
        for sl in o.material_slots:
            nt=sl.material.node_tree;b=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if not b or sl.material.get('lit'):continue
            sl.material['lit']=1;i=b.inputs['Base Color'];r=nt.nodes.new('ShaderNodeMapRange');r.interpolation_type='SMOOTHSTEP';r.inputs['From Min'].default_value=lo;r.inputs['From Max'].default_value=hi;r.inputs['To Max'].default_value=k
            w=nt.nodes.new('ShaderNodeRGBToBW')
            if i.is_linked:nt.links.new(i.links[0].from_socket,w.inputs[0])
            else:w.inputs[0].default_value=i.default_value
            nt.links.new(w.outputs[0],r.inputs[0]);b.inputs['Emission Color'].default_value=lin(c)
            for l in list(b.inputs['Emission Color'].links):nt.links.remove(l)
            nt.links.new(r.outputs[0],b.inputs['Emission Strength'])
def cam(cx,cz,width,w,h,dist=9,eye=1.35):
    k=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',k);bpy.context.scene.collection.objects.link(o);bpy.context.scene.camera=o;k.sensor_width=36;k.sensor_fit='HORIZONTAL';k.lens=36*dist/width;o.location=(cx,-dist,eye);o.rotation_euler=(D(90),0,0);k.shift_y=(cz-eye)/width;return o
def plinth(c,x0,x1,y0,y1,h,k=''):return box(paint(c,.7,'pl'+c+k),x0,x1,y0,y1,0,h,.004,'x')
def tx(k,t,size=1,rough=.25,**q):return mat('tx'+k,tex=t,size=size,rough=rough,**q)
P=put
# لكل قسم: اللون، ومكان الكاميرا للعريض (نص عرض الفراغ) وللطولي
S={}
def st(f):S[f.__name__]=f;return f
SUN=(.62,.60,-.50)
@st
def zero():
    c='#ffe800';studio(c);P('arm4',.10,-1.35,14,s=1.08);tone('arm4',c,.35)
    P('lamp',.98,-.75);tone('lamp',c,.02,.6);P('door',-1.05,-.10,0,s=1.04);tone('door',c)
    P('plant2',-.78,-1.65,s=1.05);tone('plant2',c,.3);P('pend4',.10,-.9,hang=3.0);tone('pend4',c,.02,.4)
    plinth(c,.86,1.40,-1.95,-1.45,.44);P('vase5',1.0,-1.72,z=.44,s=1.1);tone('vase5',c);P('bust',1.25,-1.65,z=.44,s=.62);tone('bust',c)
    for i in range(6):box(paint(c,.35,'tl'),-1.62-(i%2)*.02,-1.22+(i%2)*.015,-1.85,-1.43,i*.035,i*.035+.031,.002,'x')
    return dict(c=c,sc='#fffaf0',se=2.7,g=dict(size=(2.0,2.9),at=(.30,0,1.5)),w=(1.12,1.42,6.35),t=(-.08,1.66,3.05))
def room2(done):
    if done:
        box(mat('wdone','#3f6d8e',rough=.85,nor='plastered_wall_04_n',ns=.06,size=3.2),-14,14,0,.2,-.2,9,tag='W');box(mat('fdone',tex='herringbone_parquet_d',tint='#e0b88a',rough=.32,size=1.5),-14,14,-12,.2,-.2,0,tag='F')
        box(mat('skirt','#f4f2ec',rough=.5),-14,14,-.02,0,0,.12,.003,'x')
        P('sofa7',-.2,-.75,0,s=1.0);P('rug5',-.1,-1.75,0,s=1.15);P('coffee4',-.15,-1.75,0,s=.95);P('lamp2',1.35,-.55);P('arm7',1.75,-1.75,-38);P('plant2',-1.95,-.6,s=1.25);P('pend4',-.15,-1.4,hang=3.4,s=1.1);P('mirror',.0,-.04,z=1.35,s=1.0);P('side3',-1.45,-.7)
    else:
        box(mat('wraw','#a19b92',rough=.98,nor='plastered_wall_04_n',ns=1.5,size=1.4),-14,14,0,.2,-.2,9,tag='W');box(mat('fraw','#8d877e',rough=.95,nor='plastered_wall_04_n',ns=1.1,size=1.1),-14,14,-12,.2,-.2,0,tag='F')
        o=mat('cond','#d98a3a',rough=.5)
        for x,z in((-1.2,1.2),(.9,.35),(-.15,9)):cyl(o,.014,z,3.6,x,-.012,tag='x');box(mat('cbox','#2b2c2e',rough=.6),x-.045,x+.045,-.03,0,z-.08,z,.004,'x')
        b=mat('cmu','#aaa297',rough=.95,nor='plastered_wall_04_n',ns=.9,size=.6)
        for r in range(3):
            for i in range(3-r):
                M=T((1.35+i*.42+r*.21,-.55,r*.195))
                for a in((-.2,.2,-.1,-.068,0,.19),(-.2,.2,.068,.1,0,.19),(-.2,-.17,-.068,.068,0,.19),(.17,.2,-.068,.068,0,.19),(-.016,.016,-.068,.068,0,.19)):q=box(b,*a,.003,'x');q.matrix_world=M@q.matrix_world
        P('toolch',-1.55,-1.0,18)
    return dict(c='#888',g=dict(size=(2.6,2.6),at=(-.2,0,1.7)),w=(0,1.10,5.6),t=(0,1.3,3.2))
@st
def raw():return room2(0)
@st
def done():return room2(1)
@st
def home():
    c='#3b62c8';studio(c);P('sofa9',0,-1.05,0,s=1.05);tone('sofa9','#4a74e0',.45);P('arm4',1.42,-2.0,-36);tone('arm4','#3158bd')
    P('rug4',.2,-2.0,0,s=1.0);tone('rug4','#5078da',.9);P('lamp2',-1.32,-.75);tone('lamp2','#4a70d2');P('coffee5',.05,-2.05,0,s=1.0);tone('coffee5','#3158bd')
    P('mirror2',.35,-.03,0,z=1.32,s=.9)
    return dict(c=c,g=dict(kind='arch',size=(1.55,2.7),at=(-.05,0,1.55)),w=(1.12,1.42,6.35),t=(.02,1.58,3.2))
@st
def surface():
    c='#d0683f';studio(c)
    L=[('zel','k_zel_d',.7),('ter','h_terrazzo',.9),('mos','h_marble_mosul',1.4),('her','herringbone_parquet_d',.8),('gre','x_marble_green',1.3),('gla','h_glaze',.8),('car','h_marble_beige',1.2),('blu','k_blue_d',.7)]
    m={k:tx(k,t,s,.16,coat=.4) for k,t,s in L}
    for k,x0,x1,y0,y1,z0,z1 in(('mos',-1.25,-.55,-1.0,-.4,0,1.55),('zel',-.5,.15,-1.15,-.5,0,.62),('gre',-.36,.02,-1.0,-.64,.625,1.35),('ter',.2,.95,-.95,-.35,0,1.05),('gla',.36,.80,-.85,-.45,1.055,1.5),('her',-1.05,-.4,-1.85,-1.3,0,.34),('car',.45,1.2,-1.7,-1.15,0,.42),('blu',1.0,1.4,-.75,-.35,0,1.85)):box(m[k],x0,x1,y0,y1,z0,z1,.004,'x')
    return dict(c=c,g=dict(kind='open',size=(1.9,2.5),at=(.15,0,1.45)),w=(1.12,1.42,6.35),t=(.07,1.42,2.95))
@st
def water():
    c='#a9d3da';studio(c);P('vanity',0,-.30,0,s=1.05);P('mirror',0,-.04,z=1.12,s=1.0);P('wallight',0,-.03,z=2.12)
    P('stool5',1.02,-.95,s=.8);tone('stool5','#8fc4cd');P('vase4',1.02,-.95,z=.53,s=.9);tone('vase4','#eef5f5')
    w=mat('pvc','#f3f6f5',rough=.25,coat=.3)
    for i,(x,h,r) in enumerate(((-1.32,1.62,.09),(-1.09,1.15,.09),(-1.2,.72,.055),(-.96,.52,.055))):
        y=-.55-.14*(i%2);cyl(w,r,0,h,x,y,tag='x');cyl(mat('hol','#40565a'),r*.86,h-.01,h+.001,x,y,tag='x')
    return dict(c=c,g=dict(kind='blind',size=(1.9,2.6),at=(.1,0,1.55)),w=(1.12,1.42,6.35),t=(-.12,1.48,2.9))
@st
def power():
    c='#4a2844';studio(c)
    for k,x,y,h,s in(('globe',-.78,-.9,2.75,1.15),('pend3',-.12,-1.3,2.62,1.05),('globe',.5,-.8,2.45,.95),('pend4',1.05,-1.1,2.72,1.05)):P(k,x,y,hang=h,s=s,tag=k+str(x));lit(k+str(x),3.2 if k!='pend4' else 0)
    P('lamp2',-1.22,-.8);lit('lamp2',3.0);P('lamp3',.95,-1.0,z=.5);lit('lamp3',2.6);plinth(c,.65,1.25,-1.25,-.75,.5);P('lamp4',.2,-.95,z=.26);lit('lamp4',2.6);plinth(c,-.1,.5,-1.2,-.7,.26,'b')
    return dict(c=c,night=1,w=(1.12,1.42,6.35),t=(-.05,1.52,2.95))
@st
def open():
    c='#3c7058';studio(c);P('kitchen',-.35,-.36,0);P('door',1.22,-.06,0,s=1.02);tone('door','#3c7058');P('stool4',.28,-1.5,30);tone('stool4','#356650');P('vase6',-.75,-.4,z=.93,s=.7)
    return dict(c=c,g=dict(kind='win',bars=(3,1),size=(2.4,2.5),at=(.1,0,1.4),gap=.16),w=(1.12,1.42,6.35),t=(.20,1.58,3.25))
@st
def yard():
    c='#9dab52';studio(c);P('gset',-.05,-1.25,10,s=1.08);P('planter4',-1.12,-.8,s=1.2);P('planter2',.98,-.55,s=1.0);P('plant2',1.22,-1.6,s=1.1);P('planter3',-1.28,-1.7,s=.95);P('planter',-.78,-2.15,s=1.0)
    return dict(c=c,g=dict(kind='palm',at=(.2,0,1.5),dist=5),w=(1.12,1.42,6.35),t=(0,1.45,3.0))
@st
def pro():
    c='#8e2a3b';studio(c);P('booth',-.15,-.62,0);tone('booth','#8e2a3b',.7);P('dtable',-.05,-1.6,s=.95);tone('dtable','#7a2131');P('pendant',-.05,-1.4,hang=2.75);tone('pendant','#b04558');P('stool',1.22,-1.35,-25);tone('stool','#8e2a3b',.7)
    return dict(c=c,g=dict(kind='round',size=(2.1,2.1),at=(.05,0,1.5)),w=(1.12,1.42,6.35),t=(.0,1.50,3.0))
def fridge(x,y):
    w=mat('fr','#eceeed',rough=.28,coat=.3);h=mat('frh','#c9cccb',rough=.25,metal=.8);j=mat('frj','#9da19f')
    box(j,x-.45,x+.45,y-.30,y+.36,.04,1.80,tag='x')
    for a in((-.455,-.004,.70,1.81),(.004,.455,.70,1.81),(-.455,.455,.06,.69)):box(w,x+a[0],x+a[1],y-.36,y-.30,a[2],a[3],.008,'x')
    for a in((-.045,-.022,.86,1.62),(.022,.045,.86,1.62)):box(h,x+a[0],x+a[1],y-.41,y-.385,a[2],a[3],.006,'x')
    box(h,x-.33,x+.33,y-.41,y-.385,.585,.61,.006,'x')
def washer(x,y):
    w=mat('fr','#eceeed',rough=.28,coat=.3);k=mat('wk','#2b2f30',rough=.12,coat=.6);g=mat('wg','#c9cccb',rough=.25,metal=.8)
    box(w,x-.30,x+.30,y-.30,y+.30,.02,.85,.012,'x');box(mat('wp','#d5d9d8',rough=.3),x-.30,x+.30,y-.304,y-.29,.72,.84,.003,'x')
    for r,m,d in((.215,g,.312),(.175,k,.325)):q=cyl(m,r,-.01,.01,0,0,seg=64,tag='x');q.matrix_world=T((x,y-d,.38))@Matrix.Rotation(D(90),4,'X')
    q=cyl(g,.035,-.012,.012,0,0,tag='x');q.matrix_world=T((x+.02,y-.31,.78))@Matrix.Rotation(D(90),4,'X')
@st
def air():
    c='#dde5e4';studio(c);P('ac',.45,-.12,z=2.02,s=1.0);fridge(-.72,-.5);washer(.35,-.55);P('planter',1.12,-.75,s=.95);P('cfan',.75,-1.6,hang=3.0,s=.01) if 0 else None
    return dict(c=c,g=dict(kind='blind',size=(2.3,2.4),at=(.2,0,1.45)),w=(1.12,1.42,6.35),t=(.05,1.50,2.95))
@st
def base():
    c='#c3bbae';studio(c);b=mat('cmu','#aaa297',rough=.95,nor='plastered_wall_04_n',ns=.9,size=.6)
    def cmu(x,y,z,r=0):
        M=T((x,y,z))@RZ(r)
        for a in((-.2,.2,-.1,-.068,0,.19),(-.2,.2,.068,.1,0,.19),(-.2,-.17,-.068,.068,0,.19),(.17,.2,-.068,.068,0,.19),(-.016,.016,-.068,.068,0,.19)):q=box(b,*a,.003,'x');q.matrix_world=M@q.matrix_world
    for r in range(7):
        for i in range(3-(r//3)):cmu(-1.05+i*.41+(r%2)*.2,-.55,r*.195,0)
    br=mat('brk','#c0663f',rough=.9,nor='plastered_wall_04_n',ns=.8,size=.5)
    for r in range(13):
        for i in range(3):
            q=box(br,-.12,.12,-.057,.057,0,.066,.003,'x');q.matrix_world=T((.46+(i-1)*.125 if r%2 else .46,-.75 if r%2 else -.75+(i-1)*.125,r*.069))@RZ(90 if r%2 else 0)@q.matrix_world
    bl=mat('bit','#1f1f20',rough=.6)
    for x,y,h in((1.0,-.62,1.0),(1.25,-.85,1.0)):cyl(bl,.125,0,h,x,y,tag='x');cyl(mat('core','#8a6f4e'),.03,h-.01,h+.002,x,y,tag='x')
    P('toolch',-.25,-1.65,16,s=1.0)
    return dict(c=c,g=dict(kind='open',size=(1.7,2.9),at=(.25,0,1.5),tilt=0),w=(1.12,1.42,6.35),t=(.02,1.34,2.8))
def go(k,v,W,HH,spp,p):
    reset();s=setup(W,HH,spp);i=S[k]();n=i.get('night')
    world('#f1f3f7' if not n else '#c9b4d6',.95 if not n else .55)
    if not n:sun(SUN,i.get('se',3.5),i.get('sc','#fff1dc'),.7);gobo(SUN,**i['g'])
    else:
        for x,y,z,e in((-.78,-.9,1.42,16),(.5,-.8,1.3,13),(-.12,-1.3,1.2,9),(1.05,-1.1,1.5,26),(-1.15,-.9,1.42,10),(.95,-1.0,1.05,7),(.2,-.95,.80,7)):bulb(x,y,z,e,'#ffc98a',.09)
    area((-3,-6,4.5),(0,0,1.2),4,3,80 if not n else 10,'#ffffff')
    x,z,w=i[v];cam(x,z,w,W,HH);s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=i.get('ev',.0);s.cycles.adaptive_threshold=.012;s.render.filepath=p;bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    v,W,HH,spp,out=sys.argv[1],*map(int,sys.argv[2:5]),sys.argv[5];os.makedirs(Z+'ziru/sets/'+out,exist_ok=True)
    for k in sys.argv[6:]:
        t0=time.time()
        try:go(k,v,W,HH,spp,Z+f'ziru/sets/{out}/{k}_{v}.png');print('DONE',k,round(time.time()-t0),flush=True)
        except Exception as e:
            import traceback;traceback.print_exc();print('ERR',k,e,flush=True)
