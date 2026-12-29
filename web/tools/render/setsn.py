# مشاهد الأقسام على خلفية بيضا مطفية، والقطع بألوانها الحقيقية بلا صبغ
import sets
from sets import *
P0,S0=sets.paint,sets.studio
N='#e4e1dc'
sets.paint=lambda c,rough=.82,k=None:P0(N,rough,(k and k[:2]) or None)
sets.studio=lambda c,floor=None:S0(N,'#dcd8d1')
W1=sets.world
sets.world=lambda c,k:W1('#efe9e2' if c=='#c9b4d6' else c,k)
sets.tone=lambda *a,**k:None
# المعلّق ينزل بسلكه من فوگ الكادر: گاعدة السقف تختفي والسلك يكمّل، ولمبة المغسلة تنشال حتى اسم القسم ينقري
P1=sets.P
def hung(k,*a,**w):
    if k=='wallight':return
    r=P1(k,*a,**w);h=w.get('hang')
    if h:
        bpy.context.view_layer.update();t=w.get('tag',k);L=[o for o in ITEMS[t] if o.type=='MESH'];top=max((o.matrix_world@Vector(c)).z for o in L for c in o.bound_box);S=[]
        for o in L:
            o.data=o.data.copy();M=o.matrix_world
            for v in o.data.vertices:
                p=M@v.co
                if p.z>top-.10:S.append((o,v,p))
        x=(min(p.x for *_,p in S)+max(p.x for *_,p in S))/2;y=(min(p.y for *_,p in S)+max(p.y for *_,p in S))/2
        for o,v,p in S:v.co=o.matrix_world.inverted()@Vector((x+(p.x-x)*.09,y+(p.y-y)*.09,p.z))
        c=dict(pend3='#e6d6c0',pendant='#b08d4f').get(k,'#2c2a28');cyl(mat('cord'+c,c,rough=.4),.0045 if k=='pendant' else .0028,top-.03,5,x,y,tag='x')
    return r
sets.P=hung
if __name__=='__main__':
    v,W,HH,spp,out=sys.argv[1],*map(int,sys.argv[2:5]),sys.argv[5];os.makedirs(Z+'ziru/sets/'+out,exist_ok=True)
    for k in sys.argv[6:]:
        t0=time.time()
        try:sets.go(k,v,W,HH,spp,Z+f'ziru/sets/{out}/{k}_{v}.png');print('DONE',k,round(time.time()-t0),flush=True)
        except Exception as e:
            import traceback;traceback.print_exc();print('ERR',k,e,flush=True)
