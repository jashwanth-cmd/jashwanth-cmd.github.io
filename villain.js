// The villain: an original half-devoured devil, sculpted from distance fields and ray-marched in a
// single WebGL fragment shader, then inked and lit like anime key art. No model files, no textures, no libraries.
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

// a lowered, three-quarter glare
vec3 toHead(vec3 p){
  p.xz=rot(-uLook.x*.26-.13)*p.xz;
  p.yz=rot(-uLook.y*.20+.20)*p.yz;
  return p;
}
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
float skin(vec3 p){
  float d=ell(p-vec3(0,.28,-.04),vec3(.69,.80,.78));
  d=smin(d,ell(p-vec3(0,-.30,.20),vec3(.50,.52,.50)),.18);
  d=smin(d,cone(p,vec3(.34,-.50,.16),vec3(.0,-.80,.44),.15,.125),.17);      // jaw
  d=smin(d,cone(p,vec3(.10,.13,.72),vec3(.46,.19,.50),.045,.05),.14);        // brow bone
  d=smin(d,cone(p,vec3(.30,-.22,.63),vec3(.52,-.10,.38),.045,.065),.18);      // cheekbone
  d=smax(d,-ell(p-vec3(.25,-.03,.90),vec3(.17,.085,.20)),.12);              // sockets
  d=smin(d,cone(p,vec3(0,.08,.72),vec3(0,-.215,.825),.018,.030),.13);
  d=min(d,cone(p,vec3(.60,-.06,.0),vec3(1.02,.30,-.22),.14,.006));
  return smin(d,cone(p,vec3(0,-.5,-.10),vec3(0,-1.6,-.2),.30,.38),.10);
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
vec2 map(vec3 w){
  vec3 q=toHead(w), p=vec3(abs(q.x),q.yz);
  vec2 r=vec2(skin(p),0.);
  float h=horn(p); if(h<r.x) r=vec2(h,2.);
  h=cloak(w); if(h<r.x) r=vec2(h,3.);
  return r;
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

float T(){ return floor(uTime*15.)/15.; }

// smoke and torn light behind him, never bright
vec3 sky(vec2 uv){
  float t=uTime*.05;
  vec2 w=vec2(fbm(vec3(uv*.55,t)),fbm(vec3(uv*.55+9.,t)));
  float a=fbm(vec3(uv*.50+w*1.9,t*1.4)), b=fbm(vec3(uv*vec2(1.5,1.1)+w*2.6-vec2(0,uTime*.07),t));
  vec2 m=uv-vec2(1.0,1.15); float r=length(m);
  vec3 c=vec3(.010,.001,.004);
  c=mix(c,vec3(.095,.004,.014),smoothstep(.36,.62,a));
  // a dying moon, mostly eaten by smoke
  float disc=smoothstep(2.02,1.99,r);
  float cr=fbm(vec3(m*1.3,2.));
  vec3 moon=mix(vec3(.40,.012,.030),vec3(.17,.004,.016),smoothstep(.40,.60,cr))*(.55+.45*smoothstep(2.,-.6,length(m-vec2(.7,.6))));
  c=mix(c,moon*(1.+1.2*uRage),disc*smoothstep(.66,.36,b));
  c+=vec3(.30,.008,.022)*exp(-abs(r-2.)*(2.6-uRage))*smoothstep(.60,.34,b)*(.5+uRage);
  // torn plates of crimson cloud, hard-edged like background paint
  float k=fbm(vec3(uv*vec2(.75,1.25)*mat2(.86,.5,-.5,.86)+w*1.4+20.,t));
  c=mix(c,vec3(.27,.008,.028)*(1.+uRage),smoothstep(.565,.580,k)*.75);
  c=mix(c,vec3(.015,.001,.005),smoothstep(.585,.600,k)*.55);
  // wind
  float n=noise(vec3(uv.x*.35+T()*2.4,(uv.y-uv.x*.16)*15.,3.));
  c+=vec3(.55,.03,.05)*smoothstep(.86,.95,n)*(.06+.50*uRage);
  return c;
}

// one sheet of hair: dozens of tapering, wind-bent locks around an origin.
// returns premultiplied colour + coverage
vec4 locks(vec2 p,float seed,float N,float r0,float len,float up,float lean,vec3 tip,float fire){
  float t=T()*(.9+fire);
  float r=length(p);
  if(r>len*1.9) return vec4(0);
  if(r<r0*.5) return r0<.3?vec4(.006,.001,.003,1.):vec4(0);
  float k=clamp((r-r0)/len,0.,2.);
  p+=vec2(noise(vec3(p*1.3,t*.7+seed))-.5,noise(vec3(p*1.3+7.,t*.7+seed))-.5)*(.18+.95*k)*(.55+.45*uRage);
  float a=atan(p.x,p.y); r=length(p);
  a+=lean*k*k+.16*sin(k*5.+seed+t*.8)*k;
  float u_=a*N/6.28318; vec4 o=vec4(0);
  for(int j=-1;j<=1;j++){
    float id=floor(u_)+float(j), id2=mod(id,N);
    float h=hash(vec3(id2,seed,1.)), h2=hash(vec3(id2,seed,5.));
    float f=u_-id-.5+(h2-.5)*.7;
    float dir=(id+.5)*6.28318/N;
    float L=len*(.45+.85*h)*mix(1.,.45+.75*max(0.,cos(dir)),up);
    float s=(r-r0)/L;
    if(s>1.||s<-.6) continue;
    f+=(h-.5)*1.3*max(s,0.)*max(s,0.)+.16*sin(max(s,0.)*9.+h*20.)*max(s,0.);
    float w=(.60+.25*h2)*pow(1.-max(s,0.),.80);
    float cell=r*6.28318/N;
    float d=(w-abs(f))*cell;
    float cov=smoothstep(0.,.008,d);
    if(cov<=0.) continue;
    float e=abs(f)/max(w,.02)*sign(f);
    vec3 c=mix(vec3(.010,.002,.006),vec3(.050,.004,.012),smoothstep(-.2,.9,e));
    c=mix(c,tip,smoothstep(.35,1.05,s)*(.55+.45*h));
    // fine strands inside the lock, and a burning contour on the lit side
    float st=abs(fract((e*.5+.5)*4.+h*3.)-.5)*w*cell*.5;
    c+=vec3(.34,.012,.030)*smoothstep(.0042,.0,abs(st))*(.20+.75*s)*(.35+h2);
    c+=vec3(.92,.045,.060)*smoothstep(.013,.002,d)*(.10+.72*smoothstep(-.5,1.,e)*(.25+s))*(1.+fire*1.6);
    c*=mix(1.,smoothstep(.02,.42,r),step(r0,.3));                  // roots vanish into black
    o=vec4(mix(o.rgb,c,cov),max(o.a,cov));
  }
  return o;
}

float seg(vec2 p,vec2 a,vec2 b,float ra,float rb){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float ink(float d){ return smoothstep(.0045,-.0045,d); }

// the drawing on the face. sd: -1 the devoured side, +1 the human side
vec3 face(vec3 col,vec3 q,float dark,out float burn){
  burn=0.;
  vec2 p=vec2(abs(q.x),q.y); float sd=sign(q.x);
  vec3 K=vec3(.014,.002,.006);
  float dev=dark;
  // heavy shade pooled in the sockets
  col=mix(col,col*vec3(.30,.16,.20),.85*smoothstep(.20,.06,length((p-vec2(.25,.035))*vec2(.72,1.35))));
  // eye
  vec2 e=p-vec2(.262,-.030);
  float op=uBlink*(1.+.45*uRage);
  float up=e.y-(.026*op+.22*e.x-1.9*e.x*e.x), lo=(-.040*op+.20*e.x+1.5*e.x*e.x)-e.y;
  float eye=max(max(up,lo)*.92,abs(e.x)-.155);
  vec2 g=q.xy-vec2(sd*.248+uLook.x*.022+.012,-.030+uLook.y*.010);
  float ir=length(g), ang=atan(g.y,g.x);
  float fib=noise(vec3(ang*7.,ir*40.,1.));
  vec3 human=mix(vec3(.72,.40,.10),vec3(.16,.05,.03),smoothstep(.022,.050,ir)+.25*fib);
  vec3 devil=mix(vec3(1.,.16,.10),vec3(.62,.0,.02),smoothstep(.0,.05,ir)+.2*fib);
  vec3 white=mix(vec3(.74,.64,.60),vec3(.30,.015,.03),dev);
  white*=mix(.42,1.,smoothstep(.002,-.040,up));                 // lid casts a shadow
  vec3 ec=mix(white,mix(human,devil,max(dev,uRage)),smoothstep(.053,.049,ir));
  ec=mix(ec,K,smoothstep(.006,.001,abs(ir-.051))*.9);
  ec=mix(ec,K,ink(length(g*vec2(mix(1.,2.6,max(dev,uRage)),1.))-.021));
  ec=mix(ec,vec3(1.,.95,.9),ink(length(g-vec2(.016,.018))-.0075));
  float in_=ink(eye);
  col=mix(col,ec,in_);
  burn=in_*max(dev,uRage)*smoothstep(.10,.0,ir);
  vec3 L=mix(K,vec3(.0),0.);
  // lashes: thick, tapering, torn at the outer corner
  col=mix(col,L,ink(max(abs(up-.010)-(.011+.055*max(e.x+.04,0.)),abs(e.x-.012)-.178)));
  col=mix(col,L,ink(max(abs(lo-.003)-.0035-.012*max(e.x,0.),abs(e.x-.05)-.10)));
  col=mix(col,L,ink(seg(p,vec2(.40,.018),vec2(.50,.060),.012,.001)));
  // fold above, bag below
  col=mix(col,L,.8*ink(abs(e.y-(.088+.26*e.x-1.3*e.x*e.x))-.003*smoothstep(.16,.05,abs(e.x))));
  col=mix(col,L,.55*ink(max(abs(e.y-(-.088+.25*e.x+1.2*e.x*e.x))-.0028,abs(e.x-.0)-.085)));
  // brows drawn with a loaded brush
  float br=seg(p,vec2(.085,.060),vec2(.30,.155),.034,.026); br=min(br,seg(p,vec2(.30,.155),vec2(.50,.175),.026,.002));
  br+=.012*(noise(vec3(p*vec2(34.,70.)*mat2(.9,.4,-.4,.9),sd))-.5);
  col=mix(col,L,ink(br));
  // rage folds between them
  col=mix(col,L,.9*ink(seg(p,vec2(.040,.015),vec2(.060,.125),.0065,.001)));
  col=mix(col,L,.7*ink(seg(p,vec2(.018,.05),vec2(.024,.125),.004,.001)));
  // nose: one bridge line, one nostril, one wrinkle
  col=mix(col,L,.9*ink(seg(q.xy,vec2(-.052,-.215),vec2(-.020,-.242),.0075,.003)));
  col=mix(col,L,.9*ink(seg(q.xy,vec2(.052,-.212),vec2(.022,-.240),.0065,.002)));
  col=mix(col,L,.6*ink(seg(p,vec2(.055,-.07),vec2(.085,-.13),.0035,.001)));
  // clenched teeth, dragged to one side; the jaw drops when he wakes
  float x=q.x-.035, sn=.055*smoothstep(-.05,.24,x);
  float hw=.205+.02*uRage, prof=sqrt(max(0.,1.-x*x/(hw*hw)));
  float cy=-.475+.55*x*x+sn*.6-.035*uRage, op2=(.040+.020*smoothstep(0.,.2,x)+.072*uRage)*pow(prof,.7);
  float mo=max(abs(q.y-cy)-op2,abs(x)-hw);
  vec3 gum=mix(vec3(.16,.008,.016),vec3(.30,.0,.02),uRage);
  float tx=x/.0445+.5, id=floor(tx), tf=abs(fract(tx)-.5)*2.;
  float cn=step(1.5,abs(id))*step(abs(id),2.5);
  float lu=(op2+.008)*mix(1.,.62,uRage)*(1.+.55*cn), ll=(op2+.004)*mix(1.,.50,uRage);
  float prx=pow(tf,mix(4.,1.5,cn));
  float tu=max(cy+op2-lu*(1.-prx*mix(.25,.9,cn))-q.y,tf*.02-.0185);
  float tl=max(q.y-(cy-op2+ll*(1.-prx*.30)),tf*.02-.0185);
  vec3 tc=mix(vec3(.80,.69,.60),vec3(.42,.20,.18),smoothstep(.3,1.,abs(x)/hw))*mix(1.,.55,smoothstep(.0,.05,cy+op2-.02-q.y)*.4);
  vec3 mc=mix(gum,tc,max(ink(tu),ink(tl)));
  mc=mix(mc,K,.9*ink(abs(q.y-(cy-op2+ll*1.02))-.0035)*(1.-uRage));
  col=mix(col,K,ink(mo-.0075-.006*noise(vec3(q.xy*30.,2.))));
  col=mix(col,mc,ink(mo));
  // creases pulled by the snarl
  col=mix(col,L,.75*ink(seg(q.xy,vec2(.125,-.225),vec2(.262,-.405),.0055,.001)));
  col=mix(col,L,.45*ink(seg(q.xy,vec2(-.110,-.235),vec2(-.225,-.400),.0045,.001)));
  col=mix(col,L,.55*ink(seg(q.xy,vec2(-.055,-.610),vec2(.085,-.606),.005,.001)));
  // cuts
  col=mix(col,vec3(.26,.006,.014),ink(seg(q.xy,vec2(.315,-.185),vec2(.455,-.262),.008,.001)));
  col=mix(col,vec3(.26,.006,.014),ink(seg(q.xy,vec2(.345,-.262),vec2(.420,-.300),.005,.001)));
  col=mix(col,vec3(.26,.006,.014),ink(seg(q.xy,vec2(.150,-.655),vec2(.235,-.560),.006,.001)));
  col=mix(col,vec3(.26,.006,.014),ink(seg(q.xy,vec2(.045,-.150),vec2(-.060,-.120),.005,.001)));
  return col;
}

vec2 proj(vec3 c,float cz){ c.yz=c.yz*rot(-uLook.y*.20+.20); c.xz=c.xz*rot(-uLook.x*.26-.13); return (c.xy-vec2(0,.35))*6.2/(cz-c.z)+vec2(0,.35); }

void main(){
  vec2 uv=((gl_FragCoord.xy-.5*uRes)/uRes.y)*uScale-uOff;
  uv=rot(.20+.05*uRage)*(uv-vec2(0,.1))+vec2(0,.1);              // the camera is never level
  float D=6.2, cz=D-uZoom;
  vec3 ro=vec3(0,.35,cz), rd=normalize(vec3(uv.x,uv.y-.35,-D));
  vec3 col=sky(uv*(1.-.10*uZoom)+uLook*vec2(-.10,-.06));
  float zs=D/cz;                                                 // size of the head plane
  vec2 C=proj(vec3(0,.34,-.1),cz), hp=(uv-C)/zs;
  // smoke gathers behind the head so the hair can burn against it
  col*=1.-.55*exp(-dot(hp,hp)*.35);
  col+=vec3(.20,.004,.014)*exp(-dot(hp-vec2(-.3,.7),hp-vec2(-.3,.7))*.55)*(.6+1.5*uRage);
  vec4 h=locks(hp,3.,46.,.60,2.05,.75,-.55,vec3(.34,.006,.022),uRage); col=mix(col,h.rgb,h.a*.94);
  h=locks(hp,11.,38.,.58,1.60,.70,-.42,vec3(.20,.004,.016),uRage*.8); col=mix(col,h.rgb,h.a);

  float t=max(.1,3.2-uZoom), hit=-1., prev=9., edge=0.;
  if(length(hp)<2.9||hp.y<-.7){
    for(int i=0;i<84;i++){
      vec2 m=map(ro+rd*t);
      if(prev<.0026*t&&m.x>prev+.0003){ vec3 w=toHead(ro+rd*t); if(w.z<.58||abs(w.x)>.2||w.y>.5){ edge=1.; break; } }   // no outline around the nose
      if(m.x<.0010*t){ hit=m.y; break; }
      prev=m.x; t+=m.x*.80; if(t>10.)break;
    }
  }
  vec3 K=vec3(.010,.002,.005); float burn=0.;
  // the fringe is needed twice: once as hair, once as the shadow it throws
  vec2 F=proj(vec3(.06,.98,.42),cz), fp=(uv-F)/zs;
  if(edge>.5) col=K;
  else if(hit>-.5){
    vec3 p=ro+rd*t, n=normal(p), q=toHead(p), v=-rd;
    vec3 l=normalize(vec3(3.4+uLook.x*1.5,2.5+uLook.y*1.5,3.0)-p);
    float dif=dot(n,l), sh=dif>0.?smoothstep(.15,.40,shade(p+n*.03,l)):0.;
    float fr=1.-max(dot(n,v),0.), g=fbm(q*6.);
    float lit=smoothstep(.30,.36,dif+.10*(g-.5))*sh, half_=smoothstep(-.06,.02,dif+.14*(g-.5));
    vec3 bk=normalize(vec3(-.9,.55,-.55));
    float rim=smoothstep(.50,.60,fr*(.35+.9*max(dot(n,bk),0.)));
    if(hit<.5){
      vec2 so=vec2(-.055,.075);
      float thrown=locks(vec2(fp.x+so.x,-(fp.y+so.y)),21.,30.,.10,.84,0.,.25,vec3(0),0.).a*step(0.,-fp.y);
      lit*=1.-thrown;
      vec3 a=mix(vec3(.110,.022,.030),vec3(.300,.092,.084),half_);
      a=mix(a,vec3(.800,.470,.350),lit);
      a*=mix(.55,1.,smoothstep(-1.0,.0,q.y))*(1.-.35*smoothstep(.1,.7,q.y));
      a*=.92+.16*fbm(q*vec3(24.,24.,24.));
      // darkness is eating half of him
      float bd=q.x+.02+.30*(fbm(vec3(q.yz*3.2,T()*.16))-.47)+.16*(noise(vec3(q.yx*vec2(17.,5.),T()*.3))-.5)-.22*uRage*(1.-.0);
      bd+=.26*smoothstep(-.25,-.75,q.y)-.12*smoothstep(.15,.6,q.y);
      float dark=smoothstep(.015,-.015,bd);
      vec3 dk=vec3(.016,.003,.008)+vec3(.085,.004,.014)*half_*smoothstep(.45,.62,fbm(q*vec3(4.,13.,4.)))+vec3(.12,.006,.016)*lit*.5;
      a=mix(a,dk,dark);
      a+=vec3(.95,.05,.05)*smoothstep(.020,.0,abs(bd))*.55*(1.+uRage);
      // veins creeping past the border
      float vn=abs(fbm(q*4.2+3.)-.47);
      a=mix(a,vec3(.10,.004,.012),smoothstep(.016,.004,vn)*smoothstep(.30,.02,bd)*(1.-dark));
      a+=vec3(.9,.06,.03)*smoothstep(.0075,.0,vn)*dark*(.10+.95*uRage);
      if(q.z>.22&&q.y>-.84) a=face(a,q,dark,burn);
      col=a;
    } else if(hit<2.5){
      float rg=smoothstep(.55,.9,fbm(q*vec3(5.,16.,5.))*1.4);
      col=mix(vec3(.018,.004,.009),vec3(.085,.026,.032),half_);
      col=mix(col,vec3(.300,.135,.120),lit*(.55+.45*rg));
      col+=vec3(.62,.42,.36)*pow(max(dot(n,normalize(l+v)),0.),30.)*sh*.55;
      col+=vec3(.95,.07,.03)*smoothstep(.009,.0,abs(fbm(q*3.1)-.47))*(.06+1.5*uRage);
      col*=mix(.45,1.,smoothstep(.5,1.3,q.y));
    } else {
      float fold=fbm(vec3(p.x*3.4,p.y*.9,p.z*3.));
      col=mix(vec3(.008,.002,.005),vec3(.050,.007,.014),half_*smoothstep(.35,.6,fold));
      col=mix(col,vec3(.120,.018,.026),lit*smoothstep(.42,.62,fold));
    }
    col+=vec3(.95,.045,.055)*rim*(.50+uRage)*(1.-burn)*(hit>2.5?.45:.8);
    col=mix(col,vec3(.006,.001,.003),smoothstep(-1.2,-2.2,p.y));
  }
  // hair over the face: brow-length, uneven, blown sideways
  vec2 dn=vec2(fp.x,-fp.y);
  if(fp.y<.42){
    h=locks(dn,21.,30.,.10,.80,0.,.25,vec3(.085,.004,.012),uRage*.5); col=mix(col,h.rgb,h.a);
    h=locks(dn*vec2(1.05,1.),33.,23.,.08,.66,0.,.30,vec3(.13,.004,.014),uRage*.5); col=mix(col,h.rgb,h.a);
  }
  // crown: rises from the fringe root and hides the seam
  h=locks(fp+vec2(0,.10),5.,34.,.06,1.18,.85,-.50,vec3(.27,.006,.020),uRage); col=mix(col,h.rgb,h.a*smoothstep(-.18,.06,fp.y));

  // light that bleeds out of the eye
  vec2 E=uv-proj(vec3(-.262,-.03,.72),cz); E/=zs;
  float lit2=uBlink*(.55+.9*uRage);
  col+=vec3(1.,.035,.045)*lit2*(.0042/(dot(E,E)+.006)*.32+.10*exp(-dot(E,E)*5.));
  vec2 tr=E; tr.y-=.10*sin(tr.x*3.+uTime*2.)*tr.x; tr.y+=tr.x*.10;
  col+=vec3(1.,.10,.09)*lit2*exp(-abs(tr.y)*(70.+60.*tr.x*tr.x))*smoothstep(.02,-.12,tr.x)*smoothstep(-1.5,-.1,tr.x)*.85;
  vec2 E2=(uv-proj(vec3(.262,-.03,.72),cz))/zs;
  col+=vec3(1.,.05,.05)*uRage*uBlink*(.0036/(dot(E2,E2)+.006)*.30);

  // ash and embers, out of focus up close
  for(int i=0;i<4;i++){
    float f=float(i), z=1.+f*.85; vec2 g=uv*z*1.1+vec2(-T()*(.16+.05*f+uRage*.5)+sin(uTime*.4+f)*.2,-uTime*(.20+f*.09+uRage*.4));
    vec2 id=floor(g); float hh=hash(vec3(id,f+1.));
    if(hh>.66){
      vec2 o=vec2(hash(vec3(id,5.)),hash(vec3(id,8.)))*.6+.2, d=rot(hh*50.+uTime*.8)*(fract(g)-o);
      float sz=.010+.020*hash(vec3(id,2.)), blur=f<1.?.030:.005;
      float q_=max(abs(d.x)*1.7+abs(d.y)*.5,abs(d.y))-sz;
      float on=smoothstep(blur,-blur*.3,q_);
      col=mix(col,hh>.84?vec3(.9,.10,.05)*(.5+.5*sin(uTime*4.+hh*90.)):vec3(.012,.002,.005),on*(f<1.?.55:.9));
    }
  }
  col+=vec3(.7,.05,.06)*uFlash*.22*step(uFlash,.5);
  vec2 w=gl_FragCoord.xy/uRes-.5;
  col*=1.-1.05*dot(w,w);
  // grade: lift crimson into the blacks, roll off the lights
  col=max(col,0.); col=col*1.42/(1.+col*.52);
  col=pow(col,vec3(.80,.88,.86));
  col+=vec3(.010,.0,.004);
  float lum=dot(col,vec3(.5,.35,.15));
  col=mix(col,mix(vec3(.01,0.,.005),vec3(1.,.95,.92),smoothstep(.17,.20,lum)),step(.5,uFlash));
  col+=(hash(vec3(gl_FragCoord.xy,T()))-.5)*.026;
  gl_FragColor=vec4(clamp(col,0.,1.),1);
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
