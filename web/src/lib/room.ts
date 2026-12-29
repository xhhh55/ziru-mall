// غرفة الحاسبة: تتبّع أشعة مباشر. الغرفة صندوق بقياس الزبون، فكل ارتداد معادلة وحدة، والصورة تصفى بأقل من ثانية
import { asset } from './base';
import type { Room } from './calc';

/** قياس صورة الخامة بالمتر، الخشونة، والبروز */
const MAT: Record<string, [number, number, number]> = {
  porc_grey: [1.6, 0.42, 0],
  porc_beige: [1.6, 0.07, 0],
  woodtile: [1.6, 0.4, 0.15],
  cotto: [1.6, 0.6, 0.25],
  terrazzo: [1.6, 0.14, 0],
  marble_mosul: [1.8, 0.05, 0],
  marble_beige: [1.8, 0.05, 0],
  marble_carrara: [1.8, 0.05, 0],
  granite: [1.6, 0.04, 0],
  parq_oak: [1.6, 0.3, 0.1],
  parq_walnut: [1.6, 0.3, 0.1],
  parq_smoked: [1.6, 0.3, 0.1],
  parq_herring: [1.6, 0.3, 0.1],
  microcement: [2.2, 0.45, 0],
  interlock: [1.6, 0.8, 0.5],
  cer_white: [1.6, 0.07, 0.1],
  glaze: [1.2, 0.08, 0.15],
  brick: [1.6, 0.9, 0.9],
  slats: [1.0, 0.5, 0.8],
  stone: [1.8, 0.85, 0.8],
};
export const PAINT: [string, string][] = [
  ['رملي', '#e3c7a2'],
  ['تراكوتا', '#c8694a'],
  ['خردلي', '#d9a441'],
  ['زيتوني', '#8a9166'],
  ['أخضر غامق', '#2f5546'],
  ['سماوي', '#a9c7d2'],
  ['أزرق غامق', '#2b4468'],
  ['وردي', '#dfaea2'],
  ['رمادي', '#a5a39d'],
];
export const WINDOW = 1.2;

const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const TRACE = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec3 uR,uFc,uVc,uP,uX,uY,uZ,uSun;uniform vec4 uW[6],uF,uV;uniform vec2 uD[6],uS;uniform int uWn,uDn,uLamp,uC,uN,uK;uniform float uPx;
uniform sampler2D uTf,uTw,uTd,uPrev;out vec4 o;
const float PI=3.14159265;const vec3 SKY=vec3(.86,.97,1.14)*9.;const vec3 SUN=vec3(1.,.86,.68)*34.;const vec3 LAMP=vec3(1.,.9,.76)*34.;const vec3 COVE=vec3(1.,.78,.54)*5.;const float RV=.16;
uvec2 px;uint dim;int smp;
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return(w>>22u)^w;}
const float A[8]=float[8](.7548776662,.5698402910,.6180339887,.8191725134,.6710436067,.5497004779,.4142135624,.7320508076);
float rnd(){dim++;uint h=pcg(px.x+pcg(px.y+pcg(dim)));return fract(float(h>>8u)/16777216.+float(smp)*A[dim&7u]);}
vec3 hemi(vec3 n){float a=2.*PI*rnd(),z=rnd(),r=sqrt(z);vec3 u=normalize(abs(n.z)<.9?cross(n,vec3(0,0,1)):cross(n,vec3(1,0,0)));return normalize(u*cos(a)*r+cross(n,u)*sin(a)*r+n*sqrt(1.-z));}
struct H{float t;vec3 p,n,a,e;float r,s;int k;};
/* k: 0 حايط 1 أرضية 2 سقف 3 برّا الشباك 4 لمبة */
float hs(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
vec3 tex(sampler2D s,vec2 uv,float lod){return textureLod(s,uv,lod).rgb;}
/* الخامة: صورة، لون، أو زليج مربعات */
void skin(sampler2D s,vec4 m,vec3 c,vec2 q,float lod,bool first,vec3 tx,vec3 ty,inout H h){
  h.r=m.y;h.s=1.;
  if(m.w<.5){vec2 uv=q/m.x;h.a=tex(s,uv,lod);
    if(first&&m.z>0.){float e=.0035;float l0=dot(tex(s,uv,lod),vec3(.33)),lx=dot(tex(s,uv+vec2(e,0),lod),vec3(.33)),ly=dot(tex(s,uv+vec2(0,e),lod),vec3(.33));h.n=normalize(h.n-(tx*(lx-l0)+ty*(ly-l0))*m.z*2.2);}
  }else if(m.w<1.5){h.a=c;h.r=.75;h.s=.5;}
  else{vec2 g=q/.1,i=floor(g),f=fract(g);float v=hs(i);float w=min(min(f.x,1.-f.x),min(f.y,1.-f.y));h.a=mix(vec3(.004,.10,.062),vec3(.012,.24,.15),v);
    if(first){h.a=mix(vec3(.45,.44,.40),h.a,smoothstep(.015,.035,w));vec2 b=(f-.5)*.10+(vec2(hs(i+7.),hs(i+13.))-.5)*.09;h.n=normalize(h.n+tx*b.x+ty*b.y);}h.r=.06;}
}
bool frame(vec2 q,vec4 w){vec2 a=q-w.xz,b=w.yw-q;return min(min(a.x,b.x),min(a.y,b.y))<.055||abs(a.x-b.x)<.05;}
H hit(vec3 ro,vec3 rd,bool first,float dist){
  H h;h.e=vec3(0);h.k=0;h.s=1.;h.r=.6;h.a=vec3(.8);
  vec3 t3=(step(vec3(0),rd)*uR-ro)/rd;t3=mix(vec3(1e9),t3,greaterThan(abs(rd),vec3(1e-7)));float t=min(t3.x,min(t3.y,t3.z));
  float sf=uR.z-.16;vec2 m=min(vec2(.5),uR.xy*.2);
  if(uC==2&&rd.z>0.&&ro.z<sf){float q=(sf-ro.z)/rd.z;vec2 c=ro.xy+rd.xy*q;
    if(q<t){if(any(lessThan(c,m))||any(greaterThan(c,uR.xy-m))){h.t=q;h.p=ro+rd*q;h.n=vec3(0,0,-1);h.a=vec3(.84);h.r=.9;h.s=.3;h.k=2;return h;}
      vec2 tt=((step(vec2(0),rd.xy)*(uR.xy-2.*m)+m)-ro.xy)/rd.xy;float w=min(abs(rd.x)>1e-6?tt.x:1e9,abs(rd.y)>1e-6?tt.y:1e9);
      if(w<t){h.t=w;h.p=ro+rd*w;h.n=vec3(0,0,-1);h.a=vec3(.84);h.r=.9;h.s=0.;h.e=COVE*1.4;h.k=2;return h;}}}
  h.t=t;h.p=ro+rd*t;float lod=5.;
  if(t==t3.z){
    if(rd.z<0.){h.n=vec3(0,0,1);h.k=1;if(first)lod=log2(max(1.,uPx*(dist+t)/uF.x*768./sqrt(max(.04,-rd.z))))-.6;skin(uTf,uF,uFc,h.p.xy,lod,first,vec3(1,0,0),vec3(0,1,0),h);}
    else{h.n=vec3(0,0,-1);h.k=2;h.r=.9;h.s=.3;h.a=uC==0?vec3(.42,.41,.39):vec3(.86);
      if(uC==2){vec2 c=min(h.p.xy-m,uR.xy-m-h.p.xy);float d=max(0.,min(c.x,c.y));h.e=COVE*(exp(-d/.16)*.9+exp(-d/.5)*.28);}
      if(uLamp==1){vec2 c=abs(h.p.xy-uR.xy*.5);if(max(c.x,c.y)<.3){h.e=LAMP;h.k=4;}}}
    return h;}
  bool xw=t==t3.x;float u=xw?h.p.y:h.p.x;h.n=xw?vec3(rd.x>0.?-1.:1.,0,0):vec3(0,rd.y>0.?-1.:1.,0);vec3 tx=xw?vec3(0,1,0):vec3(1,0,0);
  if(!xw&&rd.y<0.)for(int i=0;i<uWn;i++){vec4 w=uW[i];if(h.p.x>w.x&&h.p.x<w.y&&h.p.z>w.z&&h.p.z<w.w){
      vec3 q=h.p+rd*(RV/-rd.y);h.k=3;
      if(q.x>w.x&&q.x<w.y&&q.z>w.z&&q.z<w.w){if(frame(q.xz,w))h.e=vec3(.05,.05,.055)*(first?1.:0.);else{float g=smoothstep(-.25,.5,rd.z);h.e=SKY*mix(vec3(1.02,.92,.80)*.62,vec3(.82,.98,1.2),g);}}
      else h.e=SKY*.30;return h;}}
  if(xw&&rd.x<0.)for(int i=0;i<uDn;i++){vec2 d=uD[i];if(u>d.x-.07&&u<d.y+.07&&h.p.z<2.17){
      if(u<d.x||u>d.y||h.p.z>2.1){h.a=vec3(.80);h.r=.45;return h;}
      vec2 q=vec2(u-d.x,h.p.z);float w=d.y-d.x;h.a=pow(tex(uTd,q.yx/1.5,first?1.:5.),vec3(.72))*vec3(1.05,1.,.95);h.r=.35;
      vec2 c=abs(vec2(q.x-w*.5,q.y<.95?q.y-.5:q.y-1.5));vec2 b=vec2(w*.5-.14,q.y<.95?.36:.47);float e=max(c.x-b.x,c.y-b.y);h.a*=1.-.55*smoothstep(.012,.004,abs(e));
      if(min(min(q.x,w-q.x),2.1-q.y)<.006)h.a*=.25;
      if(q.x>w-.13&&q.x<w-.03&&abs(q.y-1.02)<.011){h.a=vec3(.55,.42,.24);h.r=.2;}return h;}}
  if(first)lod=log2(max(1.,uPx*(dist+t)/uV.x*768./sqrt(max(.04,abs(dot(rd,h.n))))))-.6;
  skin(uTw,uV,uVc,vec2(u,h.p.z),lod,first,tx,vec3(0,0,1),h);
  if(h.p.z<.085&&uV.w>.5&&uV.w<1.5){h.a=vec3(.80)*(h.p.z>.079?.7:1.);h.r=.4;}
  return h;}
/* ضوء مستطيل على نقطة: معادلة مضبوطة، بلا حبيبات */
float edge(vec3 a,vec3 b,vec3 n){vec3 c=cross(a,b);float l=length(c);return l<1e-6?0.:acos(clamp(dot(a,b),-.99999,.99999))*dot(c/l,n);}
float quad(vec3 p,vec3 n,vec3 a,vec3 b,vec3 c,vec3 d){a=normalize(a-p);b=normalize(b-p);c=normalize(c-p);d=normalize(d-p);return max(0.,abs(edge(a,b,n)+edge(b,c,n)+edge(c,d,n)+edge(d,a,n)))/(2.*PI);}
vec3 direct(vec3 p,vec3 n,bool own){vec3 s=vec3(0);
  for(int i=0;i<uWn;i++){vec4 w=uW[i];s+=SKY*quad(p,n,vec3(w.x,0,w.z),vec3(w.y,0,w.z),vec3(w.y,0,w.w),vec3(w.x,0,w.w))*.93;}
  if(uLamp==1&&p.z<uR.z-.02){vec2 c=uR.xy*.5;float z=uR.z;s+=LAMP*quad(p,n,vec3(c-.3,z),vec3(c.x+.3,c.y-.3,z),vec3(c+.3,z),vec3(c.x-.3,c.y+.3,z));}
  /* الضوء المخفي بالسقف: فتحته مستطيل ضوء بنفس قوته */
  float sf=uR.z-.16;if(uC==2&&p.z<sf-.004){vec2 m=min(vec2(.5),uR.xy*.2),b=uR.xy-m,d=b-m;s+=COVE*(d.x+d.y)*.8/(d.x*d.y)*quad(p,n,vec3(m,sf),vec3(b.x,m.y,sf),vec3(b,sf),vec3(m.x,b.y,sf));}
  if(own&&uWn>0){float a=2.*PI*rnd(),r=.011*sqrt(rnd());vec3 u=normalize(cross(uSun,vec3(0,0,1)));vec3 d=normalize(uSun+(u*cos(a)+cross(uSun,u)*sin(a))*r);float c=dot(n,d);
    if(c>0.&&p.y>.001){vec3 q=p+d*(p.y/-d.y),g=q+d*(RV/-d.y);for(int i=0;i<uWn;i++){vec4 w=uW[i];if(q.x>w.x&&q.x<w.y&&q.z>w.z&&q.z<w.w&&g.x>w.x&&g.x<w.y&&g.z>w.z&&g.z<w.w&&!frame(g.xz,w))s+=SUN*c/PI;}}}
  return s;}
/* بقعة الشمس نفسها مصدر ضوء: نرمي شعاع من الشباك وية الشمس، ومحل ما ينزل ينوّر الباقي */
vec3 spill(vec3 p,vec3 n){if(uWn<1)return vec3(0);vec4 w=uW[min(uWn-1,int(rnd()*float(uWn)))];vec3 g=vec3(mix(w.x,w.y,rnd()),-RV,mix(w.z,w.w,rnd()));vec3 q=g-uSun*(RV/-uSun.y);
  if(q.x<w.x||q.x>w.y||q.z<w.z||q.z>w.w||frame(g.xz,w))return vec3(0);
  H h=hit(q+vec3(0,.0008,0),-uSun,false,0.);vec3 d=h.p-p;float r2=dot(d,d);d/=sqrt(r2);float c=dot(n,d)*dot(h.n,-d);if(c<=0.||dot(n,d)<=0.)return vec3(0);
  return h.a*SUN/PI*c/max(r2,.03)*(w.y-w.x)*(w.w-w.z)*-uSun.y*float(uWn)/PI;}
vec3 path(vec3 ro,vec3 rd){vec3 c=vec3(0),k=vec3(1);bool see=true,first=true,own=true,cov=false;float dist=0.;
  for(int b=0;b<5;b++){H h=hit(ro,rd,first,dist);
    if(h.k==3||h.k==4){if(see)c+=k*h.e;break;}
    if(!cov||h.k!=2)c+=k*h.e;float v=clamp(-dot(rd,h.n),0.,1.),f=h.s*(.04+.96*pow(1.-v,5.)*(1.-h.r*.85)),q=first?clamp(f,.18,.9):f;
    if(h.r>.7)q=0.;
    if(rnd()<q){k*=f/q;vec3 r=reflect(rd,h.n);vec3 g=hemi(r);float a=h.r*h.r;rd=normalize(mix(r,g,a*.8));if(dot(rd,h.n)<=0.)break;see=true;own=true;cov=false;dist+=h.t;}
    else{k*=h.a*(q<1.?(1.-f)/(1.-q):1.);c+=k*(direct(h.p,h.n,own)+spill(h.p,h.n));rd=hemi(h.n);see=false;own=false;cov=uC==2&&h.p.z<uR.z-.164;first=false;dist=0.;if(b>1){float s=max(k.r,max(k.g,k.b));if(rnd()>s)break;k/=s;}}
    ro=h.p+h.n*.0006;}
  return min(c,vec3(9.));}
void main(){px=uvec2(gl_FragCoord.xy);vec4 s=uN==0?vec4(0):texelFetch(uPrev,ivec2(px),0);vec3 a=vec3(0);
  for(int i=0;i<uK;i++){smp=uN+i;dim=0u;vec2 j=vec2(rnd(),rnd())-.5;vec2 q=((gl_FragCoord.xy+j*1.3)/uS*2.-1.);vec3 c=path(uP,normalize(uZ+uX*q.x+uY*q.y));if(!(c.r+c.g+c.b<1e4))c=vec3(0);a+=c;}
  /* ينخزن المعدل مو المجموع، حتى يكفيه لون بنص دقة بالموبايلات */
  float k=float(uK),n=s.a+k;o=vec4(s.rgb+(a-s.rgb*k)/n,n);}`;

const SHOW = `#version 300 es
precision highp float;uniform sampler2D uT;uniform vec3 uE;uniform vec2 uS;out vec4 o;
/* خريطة ألوان محايدة: لون الخامة يبقى مثل ما هو بالمحل */
vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b)),f=x<.08?x-6.25*x*x:.04;c-=f;float p=max(c.r,max(c.g,c.b)),s=.76;if(p<s)return c;float d=1.-s,n=1.-d*d/(p+d-s);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
vec3 at(ivec2 p){return texelFetch(uT,clamp(p,ivec2(0),textureSize(uT,0)-1),0).rgb;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 t=texelFetch(uT,p,0);vec3 c=at(p);
  /* أول الإطارات بيهن حبيبات: ننعّمها بين المتشابهات حوالين معدل الجيران، ويختفي التنعيم من تصفى */
  if(t.a<160.){vec3 m=vec3(0);float e=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 q=min(at(p+ivec2(x,y)),vec3(6));float w=x==0&&y==0?1.6:1.;m+=q*w;e+=w;}
    float l=dot(m/e,vec3(.33)),k=0.,z=1.4/sqrt(max(1.,t.a*.12));vec3 s=vec3(0);
    for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){vec3 q=at(p+ivec2(x,y));float d=abs(dot(q,vec3(.33))-l)/(l+.04)/max(z,.22);float w=exp(-d*d*2.2)*exp(-float(x*x+y*y)*mix(.12,.6,smoothstep(8.,160.,t.a)));s+=q*w;k+=w;}
    if(k>.001)c=mix(s/k,c,smoothstep(60.,160.,t.a));}
  c=tone(c*uE);vec2 v=gl_FragCoord.xy/uS-.5;c*=1.-dot(v,v)*.16;c=mix(c*12.92,1.055*pow(max(c,vec3(0)),vec3(1./2.4))-.055,step(.0031308,c));
  o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.,1);}`;

export interface Look {
  room: Room;
  floor: string;
  wall: string;
  ceil: string;
  paint: string;
}
export type Mark = [x: number, y: number, text: string];

const lin = (h: string): [number, number, number] =>
  [1, 3, 5].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
type V3 = [number, number, number];
/** صورة تتجمّع عينة فوق عينة: مقاسها، شگد بيها، ومخزنها */
type Film = { w: number; h: number; n: number; b: [WebGLTexture, WebGLFramebuffer][] };
const spread = (n: number, len: number, w: number, gap: number): number[] => {
  const k = Math.min(n, 6, Math.floor((len - 0.2) / (w + gap)));
  return Array.from({ length: Math.max(0, k) }, (_, i) => (len * (i + 1)) / (k + 1));
};

export class RoomView {
  private g: WebGL2RenderingContext;
  private fmt: number;
  private pt: WebGLProgram;
  private ps: WebGLProgram;
  private tx = new Map<string, WebGLTexture>();
  /** معدل انعكاس كل خامة، حتى التعريض ينضبط */
  private mean = new Map<string, V3>([['', [0.36, 0.35, 0.33]]]);
  private shot: ((b: Blob | null) => void) | null = null;
  /** النسخة السريعة وقت الحركة، والدقيقة اللي تنرسم على مهل من توقف */
  private quick: Film | null = null;
  private fine: Film | null = null;
  private row = 0;
  private rows = 0;
  private full: number;
  private u = new Map<string, WebGLUniformLocation | null>();
  private look: Look | null = null;
  private k = 1;
  private scale: number;
  private raf = 0;
  private late = 0;
  private last = 0;
  private slow = 0;
  private on = true;
  private yaw = 0;
  private pitch = 0;
  private dead = false;
  private seen = false;
  onMarks: (m: Mark[]) => void = () => {};
  onReady: () => void = () => {};

  constructor(
    private c: HTMLCanvasElement,
    /** المتصفح اللي يرسم بالمعالج: صورة أصغر وعينات أقل */
    private lite: boolean,
  ) {
    const g = c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!g) throw new Error('gl');
    this.fmt = g.getExtension('EXT_color_buffer_float') ? g.RGBA32F : g.getExtension('EXT_color_buffer_half_float') ? g.RGBA16F : 0;
    if (!this.fmt) throw new Error('float');
    this.g = g;
    this.full = lite ? 1 : Math.min(devicePixelRatio || 1, 1.75);
    this.scale = lite ? 0.5 : this.full;
    this.pt = this.prog(TRACE);
    this.ps = this.prog(SHOW);
    g.bindVertexArray(g.createVertexArray());
  }
  private prog(fs: string): WebGLProgram {
    const g = this.g;
    const p = g.createProgram();
    for (const [t, s] of [
      [g.VERTEX_SHADER, VS],
      [g.FRAGMENT_SHADER, fs],
    ] as const) {
      const h = g.createShader(t)!;
      g.shaderSource(h, s);
      g.compileShader(h);
      g.attachShader(p, h);
      g.deleteShader(h);
    }
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? 'link');
    return p;
  }
  private at(p: WebGLProgram, n: string): WebGLUniformLocation | null {
    const k = (p === this.pt ? 't' : 's') + n;
    if (!this.u.has(k)) this.u.set(k, this.g.getUniformLocation(p, n));
    return this.u.get(k)!;
  }
  /** صورة الخامة من ملفات الموقع. لحد ما توصل ينشاف لونها الوسطي */
  private texture(k: string): WebGLTexture {
    const old = this.tx.get(k);
    if (old) return old;
    const g = this.g;
    const t = g.createTexture();
    this.tx.set(k, t);
    g.bindTexture(g.TEXTURE_2D, t);
    g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([176, 168, 158, 255]));
    if (!k) return t;
    const im = new Image();
    im.src = asset(`img/x/${k}.webp`);
    im.decode()
      .then(() => {
        if (this.dead) return;
        g.bindTexture(g.TEXTURE_2D, t);
        g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
        g.texImage2D(g.TEXTURE_2D, 0, g.SRGB8_ALPHA8, g.RGBA, g.UNSIGNED_BYTE, im);
        g.generateMipmap(g.TEXTURE_2D);
        g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
        const d = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }).getContext('2d')!;
        d.drawImage(im, 0, 0, 8, 8);
        const px = d.getImageData(0, 0, 8, 8).data;
        const sum: V3 = [0, 0, 0];
        for (let i = 0; i < px.length; i++) if (i % 4 < 3) sum[i % 4]! += (px[i]! / 255) ** 2.2 / 64;
        this.mean.set(k, sum);
        this.restart();
      })
      .catch(() => {});
    return t;
  }
  set(l: Look): void {
    this.look = l;
    this.restart();
  }
  restart(): void {
    if (this.quick) this.quick.n = 0;
    this.fine = this.drop(this.fine);
    this.row = 0;
    this.next();
  }
  /** الإطار الجاي، وواحد بس بالانتظار. الرسم بالمعالج ياخذ نفس بين إطار وإطار */
  private next(wait = 0): void {
    window.clearTimeout(this.late);
    if (this.raf || !this.on || this.dead) return;
    if (wait) this.late = window.setTimeout(() => this.next(), wait);
    else this.raf = requestAnimationFrame(this.tick);
  }
  /** يوگف من تطلع الغرفة من الشاشة */
  show(on: boolean): void {
    this.on = on;
    if (on && !this.done) this.next();
    if (!on) {
      window.clearTimeout(this.late);
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  }
  turn(dx: number, dy: number): void {
    this.yaw -= dx * 0.0042;
    this.pitch = Math.max(-0.7, Math.min(0.7, this.pitch + dy * 0.0036));
    this.restart();
  }
  /** صورة الغرفة مثل ما هي هسه */
  save(): Promise<Blob | null> {
    return new Promise((ok) => {
      this.shot = ok;
      window.clearTimeout(this.late);
      this.raf ||= requestAnimationFrame(this.tick);
    });
  }
  /** إذا صغرت الصورة حتى تلحك، عينات أقل بالسريعة والباقي للدقيقة */
  private get most(): number {
    return this.lite ? 40 : this.scale < this.full ? 96 : 420;
  }
  private get enough(): number {
    return this.lite ? 48 : 144;
  }
  private get done(): boolean {
    return !!this.quick && this.quick.n >= this.most && (this.scale >= this.full || (this.fine?.n ?? 0) >= this.enough);
  }
  /** وين توگف وشتشوف: يم الزاوية، والعين على الشباك والباب */
  private cam(f: Film): { p: V3; x: V3; y: V3; z: V3; tan: number } {
    const { l, w, h } = this.look!.room;
    const asp = f.w / f.h;
    const p: V3 = [l - Math.min(0.35, l * 0.2), w - Math.min(0.3, w * 0.2), Math.min(1.5, h * 0.55)];
    /* 45 درجة من الزاوية: الحايطين اللي وراك ما يدخلن بالصورة مهما كان القياس */
    const fov = ((asp > 1 ? 88 : 74) * Math.PI) / 180;
    const free = Math.max(0, Math.PI / 4 - fov / 2);
    const mid = (-3 * Math.PI) / 4;
    const a = Math.max(mid - free, Math.min(mid + free, Math.atan2(-p[1] + w * 0.12, l * 0.2 - p[0]))) + this.yaw;
    const b = -0.09 + this.pitch;
    const z: V3 = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)];
    const r: V3 = [Math.sin(a), -Math.cos(a), 0];
    const u: V3 = [r[1] * z[2] - r[2] * z[1], r[2] * z[0] - r[0] * z[2], r[0] * z[1] - r[1] * z[0]];
    /* الشاشة العريضة تشوف 88 درجة، والموبايل الطولي 74 */
    const tan = Math.tan(fov / 2);
    return { p, x: r.map((v) => v * tan) as V3, y: u.map((v) => (v * tan) / asp) as V3, z, tan };
  }
  private film(old: Film | null, scale: number): Film {
    const g = this.g;
    const w = Math.max(2, Math.round(this.c.clientWidth * scale));
    const h = Math.max(2, Math.round(this.c.clientHeight * scale));
    if (old && old.w === w && old.h === h) return old;
    this.drop(old);
    const b = [0, 1].map(() => {
      const t = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, t);
      g.texStorage2D(g.TEXTURE_2D, 1, this.fmt, w, h);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
      const f = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, f);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
      return [t, f] as [WebGLTexture, WebGLFramebuffer];
    });
    return { w, h, n: 0, b };
  }
  private drop(f: Film | null): null {
    for (const [t, b] of f?.b ?? []) {
      this.g.deleteTexture(t);
      this.g.deleteFramebuffer(b);
    }
    return null;
  }
  private tick = (now: number): void => {
    this.raf = 0;
    const l = this.look;
    if (!l || this.dead || !this.c.clientWidth) return;
    /* وقت الاستراحة مال الرسم بالمعالج مو من وقت الشغل */
    const dt = now - this.last - (this.lite ? 70 : 0);
    this.last = now;
    let q = (this.quick = this.film(this.quick, this.scale));
    if (q.n < this.most) {
      /* الجهاز القوي ياخذ عينات أكثر بكل إطار، والضعيف أقل، وبعدها تصغر الصورة */
      if (!this.lite && q.n > 0 && dt < 400) {
        if (dt < 19 && this.k < 8) this.k++;
        else if (dt > 30 && this.k > 1) this.k--;
        else if (dt > 55 && this.k === 1 && ++this.slow > 6 && this.scale > 0.45) {
          this.scale *= 0.75;
          this.slow = 0;
          q = this.quick = this.film(q, this.scale);
        }
      }
      this.trace(l, q, this.k, 0, q.h);
      this.expose(l, q);
    } else if (!this.done) {
      /* وقفت الحركة والصورة مصغّرة: نرسمها بدقتها الكاملة شريط شريط، وتطلع من تصفى */
      const f = (this.fine ??= this.film(null, this.full));
      if (!f.n && !this.row) this.rows = Math.ceil((q.w * q.h) / f.w);
      else if (dt > 45) this.rows = Math.max(8, Math.floor(this.rows * 0.7));
      else if (dt < 19) this.rows = Math.min(f.h, Math.ceil(this.rows * 1.2));
      const to = Math.min(f.h, this.row + this.rows);
      this.trace(l, f, 1, this.row, to);
      this.row = to < f.h ? to : 0;
      if (!this.row && f.n >= 48 && f.n % 24 === 0) this.expose(l, f);
    }
    if (this.shot) {
      /* الحفظ من نفس الإطار، حتى المتصفح ما يمسح اللوحة قبله */
      this.expose(l, (this.fine?.n ?? 0) >= 48 ? this.fine! : q);
      this.c.toBlob(this.shot, 'image/jpeg', 0.92);
      this.shot = null;
    }
    if (!this.seen) {
      this.seen = true;
      this.onReady();
    }
    if (!this.done) this.next(this.lite ? 60 : 0);
  };
  /** عينة جديدة لكل نقطة بين صفين، وتنضاف لمعدل اللي قبلها */
  private trace(l: Look, f: Film, k: number, from: number, to: number): void {
    const g = this.g;
    const t = this.pt;
    const { l: L, w: W, h: H, wins, doors } = l.room;
    const c = this.cam(f);
    const ws = H < 2 ? [] : spread(wins, L, WINDOW, 0.25);
    const top = Math.min(H - 0.12, 2.15);
    const ds = H < 2.1 ? [] : spread(doors, W, 0.9, 0.2);
    const kind = (k: string): [number, number, number, number] => (MAT[k] ? [...MAT[k], 0] : [1, 0.7, 0, k === 'zellige' ? 2 : 1]);
    g.viewport(0, 0, f.w, f.h);
    g.useProgram(t);
    const v3 = (n: string, v: V3): void => g.uniform3f(this.at(t, n), ...v);
    v3('uR', [L, W, H]);
    v3('uP', c.p);
    v3('uX', c.x);
    v3('uY', c.y);
    v3('uZ', c.z);
    const s = Math.hypot(0.42, 1, 0.74);
    v3('uSun', [0.42 / s, -1 / s, 0.74 / s]);
    v3('uFc', l.floor ? [0.5, 0.5, 0.5] : [0.36, 0.35, 0.33]);
    v3('uVc', l.wall === 'paint_color' ? lin(l.paint) : [0.86, 0.855, 0.84]);
    g.uniform4f(this.at(t, 'uF'), ...kind(l.floor));
    g.uniform4f(this.at(t, 'uV'), ...kind(l.wall));
    g.uniform1i(this.at(t, 'uC'), l.ceil === 'ceiling' ? 2 : l.ceil ? 1 : 0);
    g.uniform1i(this.at(t, 'uWn'), ws.length);
    g.uniform1i(this.at(t, 'uDn'), ds.length);
    g.uniform1i(this.at(t, 'uLamp'), ws.length ? 0 : 1);
    if (ws.length)
      g.uniform4fv(
        this.at(t, 'uW'),
        ws.flatMap((x) => [x - WINDOW / 2, x + WINDOW / 2, top - WINDOW, top]),
      );
    if (ds.length)
      g.uniform2fv(
        this.at(t, 'uD'),
        ds.flatMap((x) => [x - 0.45, x + 0.45]),
      );
    g.uniform2f(this.at(t, 'uS'), f.w, f.h);
    g.uniform1f(this.at(t, 'uPx'), (2 * c.tan) / f.w);
    g.uniform1i(this.at(t, 'uN'), f.n);
    g.uniform1i(this.at(t, 'uK'), k);
    const [a, b] = f.b as [[WebGLTexture, WebGLFramebuffer], [WebGLTexture, WebGLFramebuffer]];
    [this.texture(MAT[l.floor] ? l.floor : ''), this.texture(MAT[l.wall] ? l.wall : ''), this.texture('walnut'), a[0]].forEach((x, i) => {
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, x);
      g.uniform1i(this.at(t, ['uTf', 'uTw', 'uTd', 'uPrev'][i]!), i);
    });
    g.activeTexture(g.TEXTURE0);
    g.bindFramebuffer(g.FRAMEBUFFER, b[1]);
    g.enable(g.SCISSOR_TEST);
    g.scissor(0, from, f.w, to - from);
    g.drawArrays(g.TRIANGLES, 0, 3);
    g.disable(g.SCISSOR_TEST);
    if (!f.n && !from) this.marks(c);
    if (to < f.h) return;
    f.n += k;
    f.b = [b, a];
  }
  /** يطلّع الصورة على الشاشة: تعريض، توازن أبيض، وتنعيم أول العينات */
  private expose(l: Look, f: Film): void {
    const g = this.g;
    const { l: L, w: W, h: H, wins } = l.room;
    const lights = H < 2 ? 0 : spread(wins, L, WINDOW, 0.25).length;
    if (this.c.width !== f.w || this.c.height !== f.h) {
      this.c.width = f.w;
      this.c.height = f.h;
    }
    /* التعريض مثل الكاميرا: غرفة چبيرة بشباك واحد تنفتح عدستها أكثر */
    const surf = 2 * (L * W + L * H + W * H);
    const mw: V3 = l.wall === 'paint_color' ? lin(l.paint) : l.wall === 'zellige' ? [0.02, 0.16, 0.1] : (this.mean.get(l.wall) ?? [0.86, 0.855, 0.84]);
    const mf = this.mean.get(l.floor) ?? this.mean.get('')!;
    const rgb = [0, 1, 2].map((i) => Math.min(0.8, (mf[i]! * L * W + mw[i]! * 2 * (L + W) * H + (l.ceil ? 0.86 : 0.41) * L * W) / surf));
    const lum = (v: number[]): number => v[0]! * 0.3 + v[1]! * 0.59 + v[2]! * 0.11;
    const rho = lum(rgb);
    const lit = lights ? lights * WINDOW * WINDOW * 11.5 : 0.36 * 34;
    const seen = (lit * (0.3 + rho)) / (surf * (1 - rho));
    /* وتوازن الأبيض مثل الكاميرا: لون الحايط يبين مثل علبته، والغرفة ما تنصبغ كلها بيه */
    const warm = l.ceil === 'ceiling' ? [1.06, 1, 0.88] : [0.98, 1, 1.06];
    const cast = rgb.map((x, i) => (warm[i]! * (0.35 + x)) / (1 - x));
    const wb = cast.map((x) => (lum(cast) / x) ** 0.52);
    const ev = (0.82 * (0.62 + rho * 1.25)) / Math.pow(seen, 0.8) / (l.ceil === 'ceiling' ? 1.7 : 1);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, f.w, f.h);
    g.useProgram(this.ps);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, f.b[0]![0]);
    g.uniform1i(this.at(this.ps, 'uT'), 0);
    g.uniform3f(this.at(this.ps, 'uE'), ev * wb[0]!, ev * wb[1]!, ev * wb[2]!);
    g.uniform2f(this.at(this.ps, 'uS'), f.w, f.h);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }
  /** أماكن أرقام القياس على الصورة، بالنسبة المئوية */
  private marks(c: { p: V3; x: V3; y: V3; z: V3; tan: number }): void {
    const { l, w, h } = this.look!.room;
    const at = (q: V3): [number, number] | null => {
      const d = q.map((v, i) => v - c.p[i]!) as V3;
      const dot = (a: V3): number => a[0] * d[0] + a[1] * d[1] + a[2] * d[2];
      const z = dot(c.z);
      if (z < 0.05) return null;
      const x = dot(c.x) / (c.x[0] ** 2 + c.x[1] ** 2 + c.x[2] ** 2) / z;
      const y = dot(c.y) / (c.y[0] ** 2 + c.y[1] ** 2 + c.y[2] ** 2) / z;
      return Math.abs(x) < 0.94 && Math.abs(y) < 0.94 ? [50 + x * 50, 50 - y * 50] : null;
    };
    const f = (n: number): string => `${Number(n.toFixed(1))} م`;
    const o: Mark[] = [];
    for (const [q, n] of [
      [[l * 0.42, 0, 0], l],
      [[0, w * 0.42, 0], w],
      [[0, 0, h * 0.5], h],
    ] as [V3, number][]) {
      const p = at(q);
      if (p) o.push([p[0], p[1], f(n)]);
    }
    this.onMarks(o);
  }
  close(): void {
    this.dead = true;
    window.clearTimeout(this.late);
    cancelAnimationFrame(this.raf);
    this.g.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
