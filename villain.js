// The villain: a horned mask sculpted from distance fields and ray-marched in a
// single WebGL fragment shader. No model files, no textures, no libraries.
const FRAG = `
precision highp float;
uniform vec2 uRes, uLook, uOff;
uniform float uTime, uRage, uZoom, uScale, uFlash, uBlink;

float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){
  vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }

float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float ell(vec3 p,vec3 r){ float a=length(p/r), b=length(p/(r*r)); return a*(a-1.)/b; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float cone(vec3 p,vec3 a,vec3 b,float ra,float rb){
  vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
  return length(pa-ba*h)-mix(ra,rb,h);
}

vec3 toHead(vec3 p){
  p.xz=rot(-uLook.x*.42)*p.xz;
  p.yz=rot(-uLook.y*.26+.05)*p.yz;
  return p;
}
const vec3 EYE=vec3(.325,.05,.70);

float horn(vec3 p){
  // one great horn, swept out, up, then in
  vec3 a=vec3(.50,.62,.10), b=vec3(1.02,.86,-.02), c=vec3(1.42,1.28,-.04), d=vec3(1.52,1.80,.10), e=vec3(1.34,2.28,.34), f=vec3(1.08,2.60,.60);
  float h=cone(p,a,b,.25,.215);
  h=smin(h,cone(p,b,c,.215,.17),.10);
  h=smin(h,cone(p,c,d,.17,.12),.09);
  h=smin(h,cone(p,d,e,.12,.065),.07);
  h=smin(h,cone(p,e,f,.065,.006),.05);
  float l=length(p-vec3(.45,1.75,.1));
  h-=.016*pow(abs(sin(atan(p.y-1.75,p.x-.45)*17.)),.6)*smoothstep(2.5,1.1,p.y)*smoothstep(.55,.9,p.x);
  return h;
}
float head(vec3 q){
  vec3 p=vec3(abs(q.x),q.yz);
  float d=ell(p-vec3(0,.22,-.05),vec3(.80,.92,.86));
  d=smin(d,ell(p-vec3(0,-.72,.24),vec3(.40,.56,.44)),.34);
  // cheekbones and brow: everything slants down toward the nose
  d=smin(d,cone(p,vec3(.30,-.24,.74),vec3(.70,.06,.40),.045,.10),.15);
  d=smin(d,cone(p,vec3(.07,.13,.90),vec3(.70,.54,.48),.085,.085),.09);
  d=smin(d,cone(p,vec3(0,.28,.84),vec3(0,-.30,.99),.055,.075),.13);
  // forehead ridge
  d=smin(d,cone(p,vec3(0,.3,.86),vec3(0,1.02,.48),.05,.09),.10);
  // hollow cheeks
  d=smax(d,-ell(p-vec3(.56,-.48,.58),vec3(.17,.34,.24)),.16);
  // eye slits
  vec3 e=p-EYE; e.xy=rot(.50)*e.xy;
  d=smax(d,-ell(e-vec3(0,0,.10),vec3(.225,.070,.30)),.04);
  // nose cavity
  d=smax(d,-ell(p-vec3(.065,-.36,1.02),vec3(.045,.10,.16)),.04);
  // grin, opens with rage
  float open=.085+.10*uRage;
  vec3 m=p-vec3(0,-.70-.03*uRage,.72); m.y-=.55*m.x*m.x;
  d=smax(d,-ell(m,vec3(.37,open,.36)),.03);
  // fangs
  float tx=p.x, id=floor(tx/.085);
  if(id<3.){
    float cx=(id+.5)*.085, z=.60-.55*cx*cx, yy=.55*cx*cx-.70-.03*uRage;
    float big=id==2.?2.1:1.;
    vec3 c=vec3(cx,yy,z);
    d=min(d,cone(p,c+vec3(0,open+.03,0),c+vec3(0,open-.085*big-.02*uRage,.03),.038,.004));
    d=min(d,cone(p,c-vec3(0,open+.03,0),c-vec3(0,open-.065-.02*uRage,-.03),.034,.004));
  }
  // jaw spikes
  d=smin(d,cone(p,vec3(.42,-.72,.18),vec3(.74,-1.16,.26),.12,.008),.07);
  d=smin(d,cone(p,vec3(.0,-1.15,.42),vec3(.0,-1.62,.58),.13,.008),.09);
  // crown
  d=smin(d,cone(p,vec3(.0,.95,.48),vec3(.0,1.62,.62),.12,.006),.07);
  d=smin(d,cone(p,vec3(.30,.90,.40),vec3(.42,1.38,.50),.10,.006),.07);
  return smin(d,horn(p),.09);
}
float cloak(vec3 p){
  p.x=abs(p.x);
  float d=ell(p-vec3(0,-3.0,-.5),vec3(2.7,1.35,1.1));
  d=smin(d,ell(p-vec3(0,-1.5,-.3),vec3(.62,.9,.55)),.5);
  // collar blades
  d=smin(d,cone(p,vec3(.9,-1.95,-.35),vec3(1.34,-.70,-.55),.30,.012),.18);
  d=smin(d,cone(p,vec3(1.5,-2.05,-.35),vec3(2.20,-1.05,-.55),.28,.012),.18);
  d=smin(d,cone(p,vec3(2.0,-2.3,-.35),vec3(3.0,-1.65,-.5),.24,.012),.18);
  return d;
}
vec2 map(vec3 p){
  float h=head(toHead(p)), c=cloak(p);
  return h<c?vec2(h,0.):vec2(c,1.);
}
vec3 normal(vec3 p){
  vec2 e=vec2(1,-1)*.0022;
  return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);
}
float shade(vec3 p,vec3 l){
  float r=1.,t=.06;
  for(int i=0;i<14;i++){ float h=map(p+l*t).x; r=min(r,9.*h/t); t+=clamp(h,.04,.25); if(r<.01||t>2.6)break; }
  return clamp(r,0.,1.);
}

vec3 sky(vec2 uv){
  // uv is in world units on the plane of the head
  vec2 m=uv-vec2(0,.62);
  float r=length(m), R=2.05;
  float smoke=fbm(vec3(uv*.55+vec2(uTime*.03,-uTime*.05),uTime*.04));
  float wisps=fbm(vec3(uv.x*.9,uv.y*.9-uTime*.10,uTime*.06+smoke*2.));
  vec3 c=vec3(.016,.004,.006)+vec3(.20,.012,.012)*smoke*smoke*exp(-r*.20);
  // the moon
  float disc=smoothstep(R+.012,R-.012,r);
  float z=sqrt(max(0.,1.-r*r/(R*R)));
  float crater=fbm(vec3(m*1.5,3.))*.75+fbm(vec3(m*5.,9.))*.35;
  vec3 moon=mix(vec3(.50,.012,.012),vec3(1.5,.26,.10),smoothstep(.28,.82,crater))*(.38+.62*z);
  moon*=.62+.38*smoothstep(-1.6,1.9,m.y);
  c=mix(c,moon*(.72+.45*uRage),disc);
  // corona
  float ang=atan(m.y,m.x);
  float ray=noise(vec3(cos(ang)*5.,sin(ang)*5.,uTime*.16))*.7+noise(vec3(cos(ang)*14.,sin(ang)*14.,uTime*.22))*.3;
  c+=(1.-disc)*vec3(.95,.085,.045)*exp(-(r-R)*(2.5-1.3*uRage))*(.20+.60*ray*ray)*(1.+uRage);
  // smoke crosses in front
  c*=1.-.72*smoothstep(.42,.80,wisps)*smoothstep(1.7,-1.5,uv.y);
  c+=vec3(.9,.62,.60)*uFlash*(.14+.5*smoke);
  return c;
}

void main(){
  vec2 uv=((gl_FragCoord.xy-.5*uRes)/uRes.y)*uScale-uOff;
  float D=6.2;
  vec3 ro=vec3(0,.35,D), rd=normalize(vec3(uv.x,uv.y-.35,-D));
  ro.z-=uZoom;
  vec2 bg=uv*(1.-.10*uZoom)+uLook*vec2(-.10,-.06);
  vec3 col=sky(bg);

  vec3 glow=vec3(0);
  float t=3.0-uZoom; if(t<.1)t=.1;
  float hit=-1.;
  // cheap reject: outside the bounding shape there is only sky
  float near=length(cross(-ro+vec3(0,.3,0),rd));
  if(near<2.75||uv.y<-1.0){
    for(int i=0;i<84;i++){
      vec3 p=ro+rd*t; vec2 h=map(p);
      vec3 q=toHead(p); q.x=abs(q.x);
      vec3 ed=q-EYE-vec3(0,0,.02); ed.xy=rot(.50)*ed.xy; ed.x*=.48;
      float e2=dot(ed,ed);
      glow+=vec3(1.,.10,.025)*min(h.x+.01,.2)*.0125/(e2+.0035)*(1.+1.8*uRage);
      if(h.x<.0016*t){ hit=h.y; break; }
      t+=h.x*.86; if(t>10.)break;
    }
  }
  if(hit>-.5){
    vec3 p=ro+rd*t, n=normal(p), q=toHead(p);
    vec3 tex=hit<.5?q:p;
    // hammered black metal, worn to bone on the edges
    float g=fbm(tex*11.), s=noise(vec3(tex.x*42.,tex.y*5.,tex.z*42.));
    n=normalize(n+.30*(vec3(fbm(tex*9.+3.),fbm(tex*9.+19.),g)-.47)+.07*(s-.5));
    vec3 v=-rd;
    float ao=clamp(map(p+n*.16).x/.16,0.,1.)*.6+clamp(map(p+n*.45).x/.45,0.,1.)*.4;
    vec3 lamp=vec3(uLook.x*3.2-.9,uLook.y*2.4+1.5,4.2);
    vec3 l=normalize(lamp-p), hv=normalize(l+v);
    float dif=max(dot(n,l),0.), sp=pow(max(dot(n,hv),0.),34.);
    float sh=dif>0.?shade(p+n*.02,l):0.;
    vec3 base=mix(vec3(.040,.034,.037),vec3(.155,.125,.108),smoothstep(.30,.75,g*.6+.4*fbm(tex*vec3(19.,8.,19.))));
    if(hit>.5) base=vec3(.030,.020,.023)*(.6+g);
    col=base*dif*sh*vec3(2.5,2.12,1.86)*(hit>.5?.8:1.);
    col+=vec3(1.,.88,.76)*sp*sh*(hit>.5?.16:.95);
    // the moon behind him burns every edge
    float fr=pow(1.-max(dot(n,v),0.),2.6);
    vec3 back=normalize(vec3(p.x*.9,.75+p.y*.5,-1.3));
    col+=vec3(1.,.11,.055)*fr*(.35+1.5*max(dot(n,back),0.))*(.95+uRage);
    col+=vec3(.20,.014,.012)*max(n.y*.5+.3,0.)*(.45+uRage*.5);
    col*=ao*.85+.15;
    col+=vec3(.9,.72,.72)*uFlash*max(dot(n,normalize(vec3(-.6,1.,.5))),0.)*.8;
    if(hit<.5){
      // fire in the cracks
      float k=abs(fbm(q*2.7+vec3(0,uTime*.02,0))-.47);
      float crack=smoothstep(.022,.0,k)*(.10+uRage*1.5)*smoothstep(-1.5,-.2,q.y+uRage);
      col+=vec3(1.,.17,.03)*crack;
      // eyes
      vec3 e=vec3(abs(q.x),q.yz)-EYE; e.xy=rot(.50)*e.xy;
      float in_=smoothstep(1.06,.55,length(vec2(e.x/.205,e.y/(.066*uBlink))))*step(.0,q.z);
      vec2 look=vec2(sign(q.x)*uLook.x*.05,0.);
      float core=exp(-dot(e.xy-look,e.xy-look)*900.);
      col+=in_*(vec3(1.5,.15,.03)+vec3(1.4,1.,.5)*core)*(1.1+uRage);
      // throat
      vec3 m=vec3(q.x,q.y+.70,q.z);
      col+=vec3(1.,.14,.02)*uRage*1.6*exp(-dot(m.xy*vec2(3.2,6.5),m.xy*vec2(3.2,6.5)))*smoothstep(.74,.42,q.z)*step(0.,q.z);
    }
    // he rises out of smoke
    float fog=smoothstep(-1.15,-2.5,p.y+.35*fbm(vec3(p.xy*1.3+uTime*.05,uTime*.07)));
    col=mix(col,vec3(.012,.004,.005),fog);
  }
  col+=glow*uBlink;
  // embers
  for(int i=0;i<3;i++){
    float f=float(i); vec2 g=uv*(1.5+f*.8)+vec2(sin(uTime*.3+f*2.+uv.y)*.25,-uTime*(.34+f*.13+uRage*.5));
    vec2 id=floor(g); float h=hash(vec3(id,f+1.));
    if(h>.72){
      vec2 o=vec2(hash(vec3(id,5.)),hash(vec3(id,8.)))*.7+.15;
      float d=length((fract(g)-o)*vec2(1.,.72));
      col+=vec3(1.,.26,.06)*smoothstep(.026,.0,d)*(.5+.5*sin(uTime*3.+h*60.))*(1.+uRage);
    }
  }
  col=col*(1.+col*.25)/(1.+col);
  col=pow(col,vec3(.80))*1.16-.012;
  vec2 w=gl_FragCoord.xy/uRes-.5;
  col*=1.-.62*dot(w,w)*1.5;
  col+=(hash(vec3(gl_FragCoord.xy,uTime))-.5)*.028;
  gl_FragColor=vec4(max(col,0.),1);
}`;

export function summon(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  const fs = sh(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'));
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('The villain refused to appear:', gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog));
    return null;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ['uRes', 'uLook', 'uOff', 'uTime', 'uRage', 'uZoom', 'uScale', 'uFlash', 'uBlink']) u[n] = gl.getUniformLocation(prog, n);

  return {
    size(w, h) { canvas.width = Math.max(2, w | 0); canvas.height = Math.max(2, h | 0); },
    draw(s) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform2f(u.uLook, s.x, s.y);
      gl.uniform2f(u.uOff, s.ox || 0, s.oy || 0);
      gl.uniform1f(u.uTime, s.time);
      gl.uniform1f(u.uRage, s.rage);
      gl.uniform1f(u.uZoom, s.zoom);
      gl.uniform1f(u.uScale, s.scale);
      gl.uniform1f(u.uFlash, s.flash);
      gl.uniform1f(u.uBlink, s.blink);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
