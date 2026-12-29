# هندسة البوابة لملف واحد صغير: مواقع بنصف سنتيمتر، وإحداثيات الضوه
import os,sys
SD=sys.argv[1] if len(sys.argv)>1 else ''
if not SD:
    import subprocess
    for x in 'wt':subprocess.run([sys.executable,'exp.py',x],check=True,stdout=subprocess.DEVNULL)
    import numpy as np,json,io
    M=[];B=b''
    for x in 'wt':
        for n,v,i in __import__('pickle').load(open(f'_e{x}.pkl','rb')):
            M.append(dict(n=n,v=len(v),i=len(i),o=len(B)));B+=v.tobytes();B+=i.tobytes();B+=b'\0'*(-len(B)%4)
    C=[]
    for i in range(7):C+=json.load(open(f'c1/{i}.json'))
    os.makedirs('pack',exist_ok=True);io.open('pack/gate.bin','wb').write(B);json.dump(dict(m=M,c=C),io.open('pack/gate.json','w'),separators=(',',':'));print(len(B),len(M),[m['n'] for m in M]);sys.exit()
os.environ['SIDE']=SD
from g3 import *
import pickle
reset();court();st=mat('nero','#0b0b0c')
if SD=='w':rooms();mark(st,y=.18,th=.26)
word(st,SD=='w')
dg=bpy.context.evaluated_depsgraph_get();bpy.context.view_layer.update();O=[]
def dump(obs,name):
    V={};L=[];I=[]
    for o in obs:
        e=o.evaluated_get(dg);m=e.to_mesh();m.calc_loop_triangles();u=m.uv_layers.get('L');M=o.matrix_world
        for t in m.loop_triangles:
            for li,vi in zip(t.loops,t.vertices):
                p=M@m.vertices[vi].co;q=u.data[li].uv if u else (0,0);k=(round(p.x*1000),round(p.y*1000),round(p.z*1000),round(min(max(q[0],0),1)*65535),round(min(max(q[1],0),1)*65535))
                if k not in V:V[k]=len(L);L.append(k)
                I.append(V[k])
    a=np.zeros(len(L),dtype=[('p','<i2',3),('u','<u2',2),('_','<i2',1)]);A=np.array(L);assert abs(A[:,:3]).max()<32767*2,abs(A[:,:3]).max();a['p']=np.round(A[:,:3]/2);a['u']=A[:,3:];O.append((name,a,np.array(I,dtype='<u4' if len(L)>65535 else '<u2')));print(name,len(L),len(I)//3)
N=bpy.data.objects
if SD=='w':
    dump([N['wall']],'wall-w');dump([N['band']],'band');dump([N['floor']],'floor')
    for i in range(7):dump([N[f'room{i}']],f'room{i}')
    for i in range(5):dump([N[f'mark{i}']],f'mark{i}')
    dump([o for o in N if o.get('tag')=='word'],'word-w')
else:dump([N['wall']],'wall-t');dump([o for o in N if o.get('tag')=='word'],'word-t')
pickle.dump(O,io.open(f'_e{SD}.pkl','wb'))
