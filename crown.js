// The crown: sculpted from distance fields and lit like a studio photograph,
// live, in one WebGL fragment shader. No model files, no textures, no libraries.
const FRAG = `
precision highp float;
uniform sampler2D uWord; uniform vec3 uTitle; uniform float uRise;
uniform vec2 uRes, uLook, uOff;
uniform float uTime, uGlory, uZoom, uScale, uElev, uSpin;
#define PI 3.14159265

float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float noise(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float slab(float d,float z,float t,float r){ vec2 w=vec2(d+r,abs(z)-t+r); return min(max(w.x,w.y),0.)+length(max(w,0.))-r; }

// materials: 0 black metal, 1 pearl, 2 diamond
vec2 map(vec3 p){
  p.xz=rot(uSpin)*p.xz;
  float r=length(p.xz), y=p.y, R=1.+.13*y+.07*y*y;
  // far from the thin shell of the crown, a rough distance is enough
  float shell=max(abs(r-R)*.93-.13,max(y-1.46,-.06-y));
  if(shell>.10) return vec2(shell,0.);
  float a=atan(p.x,p.z), s=PI/4.;
  float al=mod(a+s*.5,s)-s*.5;
  float z=r-R, ax=abs(al)*R, edge=s*.5*R-ax;
  // band, rolled rims, a row of fine beads beside each
  float d=slab(abs(y-.15)-.15,z,.034,.012);
  d=min(d,length(vec2(z,y+.005))-.050);
  d=min(d,length(vec2(z,y-.305))-.046);
  float bs=PI/40., ba=(mod(a+bs*.5,bs)-bs*.5)*R;
  float by=abs(y-.15)-.083;
  d=min(d,length(vec3(ba,by,z-.036))-.0225);
  // gothic spire: concave sides, pierced by a pointed arch
  float t=clamp((y-.28)/.66,0.,1.), w=.055+.315*pow(1.-t,1.7);
  float body=max((ax-w)*.80,max(.28-y,y-.90));
  float hole=length(vec2(ax+.085,y-.475))-.190;
  float d2=max(body,-hole);
  // fleur-de-lis
  float leaf=length(vec2(ax+.165,y-1.125))-.285;
  d2=min(d2,leaf);
  float petal=min(seg(vec2(ax,y),vec2(.035,.90),vec2(.165,1.045),.036,.050),seg(vec2(ax,y),vec2(.165,1.045),vec2(.235,.955),.050,.014));
  d2=min(d2,petal);
  float fl=slab(d2,z,.030+.030*smoothstep(.10,-.10,leaf)+.014*smoothstep(.0,-.04,petal),.014);
  d=min(d,fl);
  d=min(d,length(vec2(hole,abs(z)-.030))-.0165);                 // moulding round the arch
  d=min(d,slab(max(ax-.100,abs(y-.890)-.026),z,.062,.020));       // collar
  // lesser points between the spires
  d=min(d,slab(seg(vec2(edge,y),vec2(0.,.29),vec2(0.,.68),.075,.016),z,.036,.014));
  vec2 m=vec2(d,0.);
  // pearls
  float q=length(vec3(ax,y-1.395,r-1.317))-.060;
  q=min(q,length(vec3(edge,y-.735,r-1.133))-.070);
  q=min(q,length(vec3(edge,y-.150,z-.040))-.050);
  if(q<m.x) m=vec2(q,1.);
  // diamonds: one great stone under each spire, one in each fleur
  vec3 g=abs(vec3(ax,(y-.15)*1.28,z-.030));
  float k=max(max(dot(g,vec3(.72,.0,.694)),dot(g,vec3(.0,.72,.694))),dot(g,vec3(.50,.50,.707)))-.082;
  k=max(k,g.z-.066)*.85;
  vec3 h=abs(vec3(ax,(y-1.10)*.62,z-.050));
  float k2=max(max(dot(h,vec3(.78,.0,.625)),dot(h,vec3(.0,.78,.625))),dot(h,vec3(.55,.55,.63)))-.046;
  k=min(k,max(k2,h.z-.032)*.8);
  if(k<m.x) m=vec2(k,2.);
  return m;
}
vec3 normal(vec3 p,float e_){
  vec2 e=vec2(1,-1)*e_;
  return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);
}
float box(vec2 p,vec2 b,float s){ vec2 d=abs(p)-b; return smoothstep(s,-s,max(d.x,d.y)); }

// the studio: one broad softbox above, tall strips left and right, a rim behind
float studio(vec3 d){
  float az=atan(d.x,d.z), L=.016+.07*max(d.y,0.);
  L+=.20*smoothstep(1.15,.0,abs(az-.25-uLook.x*.8))*smoothstep(-.35,.55,d.y)*smoothstep(1.,.5,d.y);   // a soft card at the front
  if(d.y>.02){ vec2 q=d.xz/d.y; L+=1.55*box(q-vec2(uLook.x*.9,.55-uLook.y*.5),vec2(1.25,.50),.16); L+=.30*box(q-vec2(0.,-2.6),vec2(2.6,.5),.5); }
  float v=smoothstep(.95,.55,abs(d.y-.15));
  L+=2.10*v*smoothstep(.17,.11,abs(az-1.18-uLook.x*.55));
  L+=1.15*v*smoothstep(.09,.05,abs(az-1.56-uLook.x*.55));
  L+=1.70*v*smoothstep(.20,.12,abs(az+1.34-uLook.x*.55));
  L+=1.30*v*smoothstep(.30,.10,abs(abs(az)-2.65));
  return L*(1.+.9*uGlory);
}
vec2 march(vec3 ro,vec3 rd,float t,float far,int n){
  for(int i=0;i<96;i++){
    if(i>=n) break;
    vec2 m=map(ro+rd*t);
    if(m.x<.0009*t+.0002) return vec2(t,m.y);
    t+=m.x*.80; if(t>far) break;
  }
  return vec2(-1.);
}
float surface(vec3 p,vec3 rd,float mat,float rich){
  vec3 n=normal(p,.0012);
  float ao=.35+.65*clamp(map(p+n*.10).x/.10,0.,1.);
  ao*=.45+.55*clamp(map(p+n*.28).x/.28,0.,1.);
  float fr=pow(1.-max(dot(n,-rd),0.),4.);
  vec3 r=reflect(rd,n);
  float c;
  if(mat<.5){
    vec3 q=p; q.xz=rot(uSpin)*q.xz; float a=atan(q.x,q.z);
    // engraved scrollwork on the band, a whisper of brushing elsewhere
    float u=a*40./PI, band=smoothstep(.055,.045,abs(q.y-.15));
    float scr=sin(u*1.57+2.6*sin(q.y*60.))*sin(q.y*95.+1.5*sin(u*.785));
    n=normalize(n+.10*band*scr*vec3(0,1,0)+.018*(noise(vec2(a*220.,q.y*14.))-.5));
    r=reflect(rd,n);
    c=studio(r);
    if(rich>.5&&march(p+n*.02,r,.04,1.4,12).x>0.) c*=.10;          // the crown sees itself
    c=c*(.68+.32*fr)*ao+.014;
  } else if(mat<1.5){
    float df=.5+.5*dot(n,normalize(vec3(.35+uLook.x,.9,.5)));
    c=(.16+1.25*df*df)*ao+.55*studio(r)*(.10+.9*fr)+.16*pow(max(dot(n,-rd),0.),2.);
  } else {
    // brilliance: a few refracted looks at the lights, split by the facets
    vec3 f=refract(rd,n,.42), f1=reflect(f,normalize(vec3(f.y,-f.x,.6))), f2=reflect(f,normalize(vec3(-.5,f.z,f.x)+n));
    float spark=pow(.5+.5*sin(dot(f1,vec3(19.,23.,17.))+uSpin*9.),5.);
    c=studio(r)*(.35+.65*fr)+.55*studio(f1)+.55*studio(f2)+.75*spark*ao+.05;
  }
  return c;
}

void main(){
  vec2 uv=((gl_FragCoord.xy-.5*uRes)/uRes.y)*uScale-uOff;
  float D=6.4-uZoom, el=uElev+uLook.y*.05;
  vec3 tg=vec3(0,.62,0), ro=tg+D*vec3(sin(uLook.x*.10)*cos(el),sin(el),cos(uLook.x*.10)*cos(el));
  vec3 f=normalize(tg-ro), rt=normalize(cross(f,vec3(0,1,0))), up=cross(rt,f);
  vec3 rd=normalize(f*6.4+rt*uv.x+up*uv.y);
  // the room
  float beam=exp(-abs(uv.x)*(1.15-.20*uv.y))*smoothstep(-1.6,3.2,uv.y);
  float dark=.006+.050*beam*(.75+.25*noise(vec2(uv.x*3.+uTime*.05,uv.y*.6-uTime*.03)));
  float room=mix(dark,.93-.10*dot(uv,uv)*.10,uGlory), c=room;
  const float FL=-.058;
  // floor: black lacquer, or white marble when the lights come up
  float tf=(FL-ro.y)/rd.y;
  if(tf>0.){
    vec3 p=ro+rd*tf; float r=length(p.xz);
    float pool=exp(-r*r*.16);
    float fl=mix(.004+.060*pool,.93-.03*r,uGlory);
    float sh=smoothstep(.0,.55,abs(r-.98));
    fl*=mix(.25,1.,sh*.6+.4*smoothstep(1.,1.9,r));
    vec3 rr=reflect(rd,vec3(0,1,0)); rr.xz+=(noise(p.xz*38.)-.5)*.010; rr=normalize(rr);
    if(r<2.6){
      vec2 h=march(p,rr,.012,3.4,40);
      if(h.x>0.&&p.y+rr.y*h.x<uRise){ vec3 hp=p+rr*h.x; float k=mix(.42,.20,uGlory)*exp(-max(hp.y,0.)*2.)*smoothstep(1.15,.35,hp.y); fl=mix(fl,surface(hp,rr,h.y,0.),k+.10*(1.-uGlory)); }
    }
    c=mix(room,fl,exp(-max(tf-D,0.)*.11));
  }
  // the title hangs in the room behind the crown, fading toward the floor. uTitle: scroll, top, bottom
  vec2 wp=gl_FragCoord.xy/uRes; wp.y-=uTitle.x;
  float ink=texture2D(uWord,clamp(wp,0.,1.)).r*step(wp.y,1.)*step(0.,wp.y)*smoothstep(uTitle.z,uTitle.y,wp.y);
  c=mix(c,mix(1.25,.0,uGlory),ink);
  float b=dot(ro-tg,rd), q=b*b-dot(ro-tg,ro-tg)+3.1;
  if(q>0.){
    vec2 h=march(ro,rd,max(.05,-b-sqrt(q)),-b+sqrt(q),80);
    if(h.x>0.&&(tf<0.||h.x<tf)){
      float y=ro.y+rd.y*h.x;
      if(y<uRise) c=surface(ro+rd*h.x,rd,h.y,1.);
      if(uRise<3.) c+=(y<uRise?1.:0.)*smoothstep(.035,.0,uRise-y)*mix(2.,-2.,uGlory);   // the edge being built
    }
  }
  // dust turning in the light
  for(int i=0;i<3;i++){
    float k=float(i); vec2 g=uv*(1.6+k)+vec2(sin(uTime*.10+k)*.5,-uTime*(.05+k*.02)), id=floor(g); float h=hash(id+k*17.);
    if(h>.62){ vec2 o=vec2(hash(id+3.),hash(id+9.))*.7+.15; c+=(1.-uGlory)*beam*1.6*smoothstep(.022,.0,length(fract(g)-o))*(.5+.5*sin(uTime*.9+h*50.)); }
  }
  c=c*(1.+c*.16)/(1.+c*.62); c=pow(max(c,0.),.80)*mix(1.14,1.36,uGlory);
  c=mix(c,c*c*(3.-2.*c),.35);
  vec2 w=gl_FragCoord.xy/uRes-.5; c*=1.-.55*dot(w,w)*(1.-uGlory);
  c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.022;
  gl_FragColor=vec4(vec3(clamp(c,0.,1.)),1);
}`;

export function unveil(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('The crown could not be drawn:', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ['uRes', 'uLook', 'uOff', 'uTime', 'uGlory', 'uZoom', 'uScale', 'uElev', 'uSpin', 'uTitle', 'uRise']) u[n] = gl.getUniformLocation(prog, n);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array([0]));

  const api = {
    // white lettering on a black canvas the shape of the screen
    title(source) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, source); },
    size(w, h) { canvas.width = Math.max(2, w | 0); canvas.height = Math.max(2, h | 0); },
    draw(s) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform2f(u.uLook, s.x, s.y);
      gl.uniform2f(u.uOff, s.ox || 0, s.oy || 0);
      gl.uniform1f(u.uTime, s.time);
      gl.uniform1f(u.uGlory, s.glory);
      gl.uniform1f(u.uZoom, s.zoom);
      gl.uniform1f(u.uScale, s.scale);
      gl.uniform1f(u.uElev, s.elev);
      gl.uniform1f(u.uSpin, s.spin);
      gl.uniform3f(u.uTitle, ...(s.title || [0, 1, 0]));
      gl.uniform1f(u.uRise, s.rise ?? 9);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // milliseconds per frame, measured by waiting for the pixels
    time(s) {
      const px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      api.draw(s); wait();
      let best = 1e9;                    // the best of six: early ones catch the GPU still waking up
      for (let i = 0; i < 6 && best > 5; i++) {
        const t = performance.now();
        api.draw(s); wait();
        best = Math.min(best, performance.now() - t);
      }
      return best;
    },
  };
  return api;
}
