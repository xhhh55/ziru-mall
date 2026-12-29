import os
# «الشعار باب»: حايط مضلّع أبيض، علامة زيرو حجر أسود، ووراها غرف مقوّسة كل وحدة بلون قسم
import sys,os,io,re,json,math
ZZ=os.environ.get('ZR_WORK','./');sys.path[:0]=[ZZ+'ziru',ZZ+'v2']
from sets import *
S_=.05;R0=1.965;ZC=3.115;TW=1.0   # نص عرض الفتحة، ومركز القوس، وسمك الحايط
BW=.46                               # إطار القوس
ROOMS=[('zero',None,None,'#ffdc50'),('walnut','walnut','parq_herring','#7a4a2c'),('carrara','marble_carrara','marble_carrara','#d9d9d9'),('green','marble_green','marble_green','#2a4a3c'),('brick','brick','cotto','#d6a962'),('nero','granite','granite','#1c1d22'),('end',None,None,'#f3f1ec')]
RD,DT,RW,RH=4.2,.35,4.2,6.6         # عمق الغرفة، سمك القاطع، نص العرض، الارتفاع
Y0=lambda i:TW+i*(RD+DT)
LEN=TW+len(ROOMS)*(RD+DT)
def arc(r,n=40):return [(r*math.cos(math.pi*i/n),ZC+r*math.sin(math.pi*i/n)) for i in range(n+1)]
def hole(r=R0,n=40):return [(-r,0),(r,0)]+arc(r,n)
def me_(name,V,F,m,tag):
    me=bpy.data.meshes.new(name);me.from_pydata(V,[],F);me.update();o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);me.materials.append(m);o['tag']=tag;o.name=name;return o
def uv_(o,f):
    u=o.data.uv_layers.new(name='L') if not o.data.uv_layers else o.data.uv_layers[0]
    for p in o.data.polygons:
        for li in p.loop_indices:u.data[li].uv=f(o.data.vertices[o.data.loops[li].vertex_index].co,p)
FLW=.40;FD=.15
def flute(x):
    t=(x/FLW)%1.0;return FD*(1-abs(2*t-1)**2.2)**.9 if 0<t<1 else 0.0
WX,WZ=9.2,10.35
if 't' in os.environ.get('SIDE','w'):WX,WZ=4.0,13.6
def wallmesh(m):
    R=R0+BW-.03;n=10;xs=sorted(set([round(i*FLW/n,5) for i in range(-int(WX/FLW)*n,int(WX/FLW)*n+1)]+[-R,R]));V=[];F=[]
    za=lambda x:0 if abs(x)>=R-1e-6 else ZC+math.sqrt(max(0,R*R-x*x))
    for a,b in zip(xs,xs[1:]):
        c=(a+b)/2;z0=0 if abs(c)>R else za(a);z1=0 if abs(c)>R else za(b);i=len(V);V+=[(a,flute(a),z0),(b,flute(b),z1),(b,flute(b),WZ),(a,flute(a),WZ)];F.append((i,i+1,i+2,i+3))
    o=me_('wall',V,F,m,'wall');uv_(o,lambda v,p:((v.x+WX)/(2*WX),v.z/WZ));return o
def prof(r,n=40):return [(r,0)]+arc(r,n)+[(-r,0)]
def band(m):
    """إطار أملس حوالين القوس، بارز، والنفق وراه"""
    o_,i_=prof(R0+BW),prof(R0);y=-.10;V=[];F=[];U=[];L=0
    for k in range(len(o_)-1):
        s=math.dist(i_[k],i_[k+1])
        def q(P,uv):i=len(V);V.extend(P);F.append((i,i+1,i+2,i+3));U.append(uv)
        a,b,c,d=i_[k],i_[k+1],o_[k+1],o_[k];u0,u1=L,L+s
        q([(a[0],y,a[1]),(d[0],y,d[1]),(c[0],y,c[1]),(b[0],y,b[1])],[(u0,.62),(u0,.98),(u1,.98),(u1,.62)])
        q([(a[0],y,a[1]),(b[0],y,b[1]),(b[0],TW,b[1]),(a[0],TW,a[1])],[(u0,.60),(u1,.60),(u1,.16),(u0,.16)])
        q([(d[0],y,d[1]),(d[0],FD,d[1]),(c[0],FD,c[1]),(c[0],y,c[1])],[(u0,.12),(u0,.02),(u1,.02),(u1,.12)])
        L+=s
    o=me_('band',V,F,m,'band');u=o.data.uv_layers.new(name='L')
    for p,uv in zip(o.data.polygons,U):
        for li,(a,b) in zip(p.loop_indices,uv):u.data[li].uv=(a/L,b)
    return o
def quad(P,uv,V,F,U):i=len(V);V.extend(P);F.append((i,i+1,i+2,i+3));U.append(uv)
AT=dict(back=(0,0,1024,800),tun=(0,804,1024,850),ceil=(0,856,1024,1022),floor=(1030,2,1534,254),right=(1030,260,1534,580),left=(1030,586,1534,906))
def a_(k,u,v):x0,y0,x1,y1=AT[k];return ((x0+(x1-x0)*u)/1536,(y0+(y1-y0)*v)/1024)
SLOT=(-3.9,.2,.45,3.75)              # شباك السقف: x0 x1 y0 y1
def roomesh(i,m):
    y0,y1=Y0(i),Y0(i)+RD;V=[];F=[];U=[]
    q=lambda P,uv:quad(P,uv,V,F,U)
    q([(-RW,y0,0),(RW,y0,0),(RW,y1,0),(-RW,y1,0)],[a_('floor',0,0),a_('floor',1,0),a_('floor',1,1),a_('floor',0,1)])
    q([(RW,y0,0),(RW,y0,RH),(RW,y1,RH),(RW,y1,0)],[a_('right',0,0),a_('right',1,0),a_('right',1,1),a_('right',0,1)])
    q([(-RW,y0,0),(-RW,y1,0),(-RW,y1,RH),(-RW,y0,RH)],[a_('left',0,0),a_('left',0,1),a_('left',1,1),a_('left',1,0)])
    x0,x1,s0,s1=SLOT;X=[-RW,x0,x1,RW];Y=[0,s0,s1,RD]
    for a in range(3):
        for b in range(3):
            if a==1 and b==1:continue
            q([(X[a],y0+Y[b],RH),(X[a],y0+Y[b+1],RH),(X[a+1],y0+Y[b+1],RH),(X[a+1],y0+Y[b],RH)],[a_('ceil',(xx+RW)/(2*RW),yy/RD) for xx,yy in((X[a],Y[b]),(X[a],Y[b+1]),(X[a+1],Y[b+1]),(X[a+1],Y[b]))])
    last=i==len(ROOMS)-1;bu=lambda x,z:a_('back',(x+RW)/(2*RW),z/RH)
    if last:q([(-RW,y1,0),(RW,y1,0),(RW,y1,RH),(-RW,y1,RH)],[bu(-RW,0),bu(RW,0),bu(RW,RH),bu(-RW,RH)])
    else:
        P=[(-RW,0),(-R0,0)]+arc(R0)[::-1]+[(R0,0),(RW,0),(RW,RH)]
        # شرايح عمودية فوق القوس وجنبه
        q([(-RW,y1,0),(-R0,y1,0),(-R0,y1,RH),(-RW,y1,RH)],[bu(-RW,0),bu(-R0,0),bu(-R0,RH),bu(-RW,RH)]);q([(R0,y1,0),(RW,y1,0),(RW,y1,RH),(R0,y1,RH)],[bu(R0,0),bu(RW,0),bu(RW,RH),bu(R0,RH)])
        A=arc(R0)[::-1]
        for a,b in zip(A,A[1:]):q([(a[0],y1,a[1]),(b[0],y1,b[1]),(b[0],y1,RH),(a[0],y1,RH)],[bu(*a),bu(*b),bu(b[0],RH),bu(a[0],RH)])
        I_=prof(R0);T_=sum(math.dist(a,b) for a,b in zip(I_,I_[1:]));L=0
        for a,b in zip(I_,I_[1:]):
            s=math.dist(a,b);q([(a[0],y1,a[1]),(b[0],y1,b[1]),(b[0],y1+DT,b[1]),(a[0],y1+DT,a[1])],[a_('tun',L/T_,0),a_('tun',(L+s)/T_,0),a_('tun',(L+s)/T_,1),a_('tun',L/T_,1)]);L+=s
        q([(-R0,y1,0),(R0,y1,0),(R0,y1+DT,0),(-R0,y1+DT,0)],[a_('floor',.5-.234,.96),a_('floor',.5+.234,.96),a_('floor',.5+.234,.999),a_('floor',.5-.234,.999)])
    o=me_(f'room{i}',V,F,m,f'room{i}');u=o.data.uv_layers.new(name='L')
    for p,uv in zip(o.data.polygons,U):
        for li,t in zip(p.loop_indices,uv):u.data[li].uv=t
    # ظهر الحايط الأمامي للغرفة: بس حتى الضوه ينعكس، ما ينصدّر
    if i:
        s=slab(m,rect(-RW,RW,0,RH),[hole()],.01,T((0,y0,0)),'aux')
    else:s=slab(m,rect(-RW,RW,0,RH),[hole()],.01,T((0,y0+.01,0)),'aux')
    return o
def path(d):
    """مسار SVG بسيط M L C Z إلى نقاط"""
    k=re.findall(r'([MLCZ])|(-?[\d.]+)',d);out=[];sub=[];i=0;c='M';T_=[a or b for a,b in k]
    while i<len(T_):
        if T_[i] in 'MLCZ':
            c=T_[i];i+=1
            if c=='Z':out.append(sub);sub=[]
            continue
        if c in 'ML':
            if c=='M' and sub:out.append(sub);sub=[]
            sub.append((float(T_[i]),float(T_[i+1])));i+=2
            if c=='M':c='L'
        else:
            p=[float(v) for v in T_[i:i+6]];i+=6;x0,y0=sub[-1]
            for j in range(1,13):
                t=j/12;u=1-t;sub.append((u**3*x0+3*u*u*t*p[0]+3*u*t*t*p[2]+t**3*p[4],u**3*y0+3*u*u*t*p[1]+3*u*t*t*p[3]+t**3*p[5]))
    if sub:out.append(sub)
    o=max(out,key=len);r=[]
    for p in o:
        if not r or math.dist(p,r[-1])>.15:r.append(p)
    if math.dist(r[0],r[-1])<.15:r.pop()
    return r
LOGO=json.load(io.open('/home/user/ziru/src/data/logo.json'))
def mark(m,y=-.16,th=.34,off=None):
    """قطع العلامة، كل قطعة لوح حجر"""
    L=[]
    for i,d in enumerate(LOGO['mark']):
        P=[((x-LOGO['mw']/2)*S_,(100-z)*S_+.02) for x,z in path(d)];o=slab(m,P,[],th,T((0,y+th/2,0)),'mark')
        md=o.modifiers.new('b','BEVEL');md.width=.014;md.segments=2;md.limit_method='ANGLE';md.angle_limit=.6;o.name=f'mark{i}'
        if off:o.matrix_world=T(off[i])@o.matrix_world
        L.append(o)
    return L
def word(m,wide=True,y=-.20,th=.14):
    """الاسم حروف معدن سوداء بارزة عن الحايط: يمين ويسار الباب بالعريض، وفوگه بالطولي"""
    k=.0245 if wide else .0101;L=[]
    for i,d in enumerate(LOGO['word']):
        S=[path(q) for q in re.findall(r'M[^M]*',d)];S=[q for q in S if len(q)>2];left=i<6
        if wide:cx=101 if left else 343.6;X0=-5.2 if left else 5.2;Z0=2.2
        else:cx=226.3;X0=0;Z0=6.35
        f=lambda P:[((x-cx)*k+X0,(94-z)*k+Z0) for x,z in P]
        S.sort(key=lambda P:-abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(P,P[1:]+P[:1]))))
        def inside(p,Q):
            c=False
            for (x1,y1),(x2,y2) in zip(Q,Q[1:]+Q[:1]):
                if (y1>p[1])!=(y2>p[1]) and p[0]<(x2-x1)*(p[1]-y1)/(y2-y1)+x1:c=not c
            return c
        outs=[]
        for P in S:
            for o in outs:
                if inside(P[0],o[0]):o[1].append(P);break
            else:outs.append((P,[]))
        for P,H in outs:o=slab(m,f(P),[f(h) for h in H],th,T((0,y+th/2,0)),'word');o.name=f'w{i}';L.append(o)
    return L
SUNV=(.60,.40,-.69)
def court():
    w=mat('plw','#efede8',rough=.9);wallmesh(w);band(w);f=mat('cfl','#dcdad5',rough=.35)
    o=me_('floor',[(-13,-14,0),(13,-14,0),(13,TW,0),(-13,TW,0)],[(0,1,2,3)],f,'floor');uv_(o,lambda v,p:((v.x+13)/26,(v.y+14)/15))
    # سقف الحايط من ورا حتى الشمس ما تدخل للغرف من فوق الحايط
    return w,f
def rooms():
    for i,(k,w,f,c) in enumerate(ROOMS):roomesh(i,mat('r_'+k,c,rough=.85))
HANG=3.9
PR=[(0,'arm4',2.35,2.5,-42,{}),(0,'plant2',-2.45,3.0,0,dict(s=1.25)),(1,'sofa7',-2.35,2.5,62,{}),(1,'lamp2',2.35,3.2,0,dict(s=1.15)),(2,'vanity',2.75,3.8,0,dict(z=.35,s=1.2)),(2,'mirror',2.75,4.14,0,dict(z=1.72,s=1.3)),(2,'stool4',-2.4,2.5,25,{}),(3,'chand2',-2.3,2.5,0,dict(hang=4.5,s=1.5)),(3,'cafeset',2.4,2.6,20,{}),(4,'lounger',-2.35,2.3,125,{}),(4,'plant2',2.5,3.0,40,dict(s=1.3,tag='plantb')),(5,'barber2',2.2,2.4,-28,{}),(5,'lamp3',-2.3,3.0,0,dict(z=.55,s=1.2)),(6,'lounge',2.05,2.5,-32,{}),(6,'palm1' if 0 else 'plant2',-2.7,3.0,80,dict(s=1.35,tag='plantc'))]
def props(only=None):
    for i,k,x,y,a,q in PR:
        if only is None or i in only:
            put(k,x,Y0(i)+y,a,**q);t=q.get('tag',k)
            if k=='chand2':lit(t,4.5)
            if k in('lamp2','lamp3'):lit(t,3.0)
            if k=='lamp3':plinth('#24252a',x-.36,x+.36,Y0(i)+y-.36,Y0(i)+y+.36,.55)
def light(sk=1.0,su=4.2):
    world('#e9eff6',sk);sun(SUNV,su,'#fff4e6',.8)
def look(p,W,H,spp,cy,cz,tx_,tz,wd,op=0,rm=1,pr=1,wide=True,plm=1):
    reset();s=setup(W,H,spp);court()
    if rm:rooms()
    if pr:props()
    st=mat('nero','#0b0b0c',rough=.16,coat=.4)
    dg=lambda k:[(k*2.2,0,k*1.7),(-k*3.2,0,0),(k*3.2,0,0),(0,0,k*2.6),(k*3.2,0,0)]
    mark(st,off=dg(op) if op else None);light();word(st,wide)
    if plm:gobo(SUNV,'palm',at=(-4.6,0,6.3) if wide else (-1.6,0,9.6),dist=9,tilt=0)
    k=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',k);s.collection.objects.link(o);s.camera=o;k.sensor_width=36;k.sensor_fit='HORIZONTAL';k.lens=wd;o.location=(tx_,cy,cz);o.rotation_euler=(D(90),0,0);k.shift_y=tz
    s.view_settings.view_transform='Khronos PBR Neutral';s.view_settings.look='None';s.view_settings.exposure=-.1;s.cycles.max_bounces=8;s.cycles.diffuse_bounces=6;s.render.filepath=p;bpy.ops.render.render(write_still=True)
