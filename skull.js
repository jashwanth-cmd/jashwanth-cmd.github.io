// A porcelain skull floating over a mirrored floor. When the lights come up it turns to obsidian.
// Model: Skull, from Babylon.js Assets (CC BY 4.0), repacked. Plain WebGL2, no libraries.
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes,uLook,uOff; uniform float uTime,uGlory,uZoom,uScale,uElev,uRise,uBob; uniform vec2 uTurn; uniform vec3 uTitle;
const vec3 TG=vec3(0,1.30,0);
void camera(out vec3 ro,out vec3 f,out vec3 rt,out vec3 up){
  float D=7.4-uZoom, el=uElev+uLook.y*.04, az=uLook.x*.06;
  ro=TG+D*vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el));
  f=normalize(TG-ro); rt=normalize(cross(f,vec3(0,1,0))); up=cross(rt,f);
}
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
`;
const GRADE = `
vec3 grade(float c){
  c=c*(1.+c*.16)/(1.+c*.62); c=pow(max(c,0.),.80)*mix(1.14,1.36,uGlory);
  c=mix(c,c*c*(3.-2.*c),.35);
  vec2 w=gl_FragCoord.xy/uRes-.5; c*=1.-.55*dot(w,w)*(1.-uGlory);
  c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.02;
  return vec3(clamp(c,0.,1.));
}`;
const ROOM = COMMON + GRADE + `
uniform sampler2D uWord; uniform float uSeat; out vec4 o;
void main(){
  vec2 uv=((gl_FragCoord.xy-.5*uRes)/uRes.y)*uScale-uOff;
  vec3 ro,f,rt,up; camera(ro,f,rt,up);
  vec3 rd=normalize(f*6.4+rt*uv.x+up*uv.y);
  float beam=exp(-abs(uv.x)*(1.05-.16*uv.y))*smoothstep(-2.,3.2,uv.y);
  float dark=.006+.060*beam*(.75+.25*noise(vec2(uv.x*3.+uTime*.05,uv.y*.6-uTime*.03)));
  float room=mix(dark,.93-.01*dot(uv,uv),uGlory), c=room;
  float tf=-ro.y/rd.y;
  if(tf>0.){
    vec3 p=ro+rd*tf; float r=length(p.xz);
    float fl=mix(.004+.060*exp(-r*r*.16),.93-.03*r,uGlory);
    fl*=mix(1.,mix(.30,1.,smoothstep(.1,1.5,length(p.xz*vec2(1.,.85)))),uSeat);
    c=mix(room,fl,exp(-max(tf-7.4,0.)*.11));
  }
  // the title hangs in the room behind the skull, fading toward the floor. uTitle: scroll, top, bottom
  vec2 wp=gl_FragCoord.xy/uRes; wp.y-=uTitle.x;
  float ink=texture(uWord,clamp(wp,0.,1.)).r*step(wp.y,1.)*step(0.,wp.y)*smoothstep(uTitle.z,uTitle.y,wp.y);
  c=mix(c,mix(1.25,.0,uGlory),ink);
  for(int i=0;i<3;i++){                                            // dust turning in the light
    float k=float(i); vec2 g=uv*(1.6+k)+vec2(sin(uTime*.10+k)*.5,-uTime*(.05+k*.02)), id=floor(g); float h=hash(id+k*17.);
    if(h>.62){ vec2 a=vec2(hash(id+3.),hash(id+9.))*.7+.15; c+=(1.-uGlory)*beam*1.6*smoothstep(.022,.0,length(fract(g)-a))*(.5+.5*sin(uTime*.9+h*50.)); }
  }
  o=vec4(grade(c),1);
}`;
const MESH_V = COMMON + `
in vec4 aP; in vec3 aN; uniform float uMirror;
out vec3 vP,vN; out float vA; flat out vec3 vEye;
void main(){
  vec3 p=(aP.xyz*2.-1.)*1.30, n=aN;
  float a=uTurn.x, b=uTurn.y;
  mat2 B=mat2(cos(b),sin(b),-sin(b),cos(b)), A=mat2(cos(a),-sin(a),sin(a),cos(a));
  p.yz=B*p.yz; n.yz=B*n.yz; p.xz=A*p.xz; n.xz=A*n.xz;
  p.y+=1.58+uBob;
  vec3 ro,f,rt,up; camera(ro,f,rt,up);
  vP=p; vN=n; vA=aP.w; vEye=uMirror>.5?ro*vec3(1,-1,1):ro;
  vec3 q=uMirror>.5?p*vec3(1,-1,1):p, v=q-ro; float z=dot(v,f);
  vec2 uv=vec2(dot(v,rt),dot(v,up))/z*6.4+uOff;
  gl_Position=vec4(uv/uScale*2.*vec2(uRes.y/uRes.x,1)*z,(z-8.)/8.*z,z);
}`;
const MESH_F = COMMON + GRADE + `
in vec3 vP,vN; in float vA; flat in vec3 vEye; uniform float uMirror; out vec4 o;
float lamp(vec3 r,vec3 d,float a,float s){ return smoothstep(a-s,a+s,dot(r,normalize(d))); }
void main(){
  if(vP.y>uRise) discard;
  vec3 n=normalize(vN), rd=normalize(vP-vEye); if(dot(n,rd)>0.) n=normalize(n-rd*dot(n,rd)*1.02);
  vec3 r=reflect(rd,n); float fr=pow(1.-max(dot(n,-rd),0.),5.), ao=vA;
  vec3 key=normalize(vec3(-.85+uLook.x*1.3,.75+uLook.y*.5,.70));       // the key light follows the cursor
  float d=max(dot(n,key),0.), side=max(dot(n,normalize(vec3(1.,.25,-.45))),0.), low=max(dot(n,normalize(vec3(-.9,-.3,-.5))),0.);
  // porcelain: soft body, thin gloss
  float white=(1.25*d*d+.30*d+.95*side*side+.10*low+.012)*ao;
  float gloss=1.5*lamp(r,key,.95,.04)+.5*lamp(r,key,.80,.16)+1.3*lamp(r,vec3(1.25,.3,-.4),.74,.14);
  white+=gloss*(.07+.7*fr)*ao;
  // obsidian: no body at all, only reflections of a white room
  float env=.03+.30*smoothstep(.1,1.,r.y)+1.2*lamp(r,key,.86,.10)+4.5*lamp(r,key,.965,.02)+2.2*lamp(r,vec3(1.25,.2,-.3),.74,.12)+1.8*lamp(r,vec3(-1.25,.1,-.5),.78,.12);
  float black=env*(.10+.75*fr)*ao;
  float c=mix(white,black,uGlory);
  if(uRise<4.) c+=smoothstep(.05,0.,uRise-vP.y)*mix(2.,-2.,uGlory);   // the edge being built
  if(!gl_FrontFacing) c*=.12;
  float al=uMirror>.5?mix(.42,.22,uGlory)*exp(-vP.y*1.1)*smoothstep(1.9,.3,vP.y):1.;
  o=vec4(grade(c),al);
}`;

export function unveil(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const program = (v, f) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('The skull could not be drawn:', gl.getShaderInfoLog(s));
    }
    ['aP', 'aN'].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const room = program(`#version 300 es\nvoid main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0,1); }`, ROOM);
  const mesh = program(MESH_V, MESH_F);
  if (!room || !mesh) return null;

  const texture = (unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    const set = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
    set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    set(gl.TEXTURE_MIN_FILTER, gl.LINEAR); set(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  };
  texture(0);
  const empty = gl.createVertexArray(), vao = gl.createVertexArray(), COUNT = 224994, VERTS = 41864;
  let loaded = false;

  const ready = (async () => {
    const res = await fetch(new URL('skull.bin', import.meta.url));
    if (!res.ok) throw new Error('skull.bin ' + res.status);
    const buf = await res.arrayBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 0, VERTS * 12), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 12, 0);      // position, and how open to light each point is
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 8);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, VERTS * 12), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    loaded = true;
  })();

  const common = ({ p, u }, s) => {
    gl.useProgram(p);
    gl.uniform2f(u.uRes, canvas.width, canvas.height); gl.uniform2f(u.uLook, s.x, s.y); gl.uniform2f(u.uOff, s.ox, s.oy);
    gl.uniform2f(u.uTurn, s.turn, s.nod); gl.uniform3f(u.uTitle, ...s.title);
    for (const [n, v] of [['uTime', s.time], ['uGlory', s.glory], ['uZoom', s.zoom], ['uScale', s.scale], ['uElev', s.elev], ['uRise', s.rise], ['uBob', s.bob || 0]]) gl.uniform1f(u[n], v);
  };
  const api = {
    ready, get loaded() { return loaded; },
    size(w, h) { canvas.width = Math.max(2, w | 0); canvas.height = Math.max(2, h | 0); },
    // white lettering on a black canvas the shape of the screen
    title(source) {
      gl.activeTexture(gl.TEXTURE0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    },
    draw(s) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
      common(room, s); gl.uniform1i(room.u.uWord, 0); gl.uniform1f(room.u.uSeat, loaded ? Math.min(1, Math.max(0, s.rise * 2)) : 0);
      gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!loaded || s.rise <= 0) return;
      common(mesh, s); 
      gl.bindVertexArray(vao); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      const go = () => gl.drawElements(gl.TRIANGLES, COUNT, gl.UNSIGNED_SHORT, 0);
      // its reflection in the floor, near side only, so the faded layers never show through each other
      gl.uniform1f(mesh.u.uMirror, 1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);            // a mirror flips every triangle
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); go(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.uniform1f(mesh.u.uMirror, 0); gl.clear(gl.DEPTH_BUFFER_BIT); go();
      gl.bindVertexArray(null);
    },
    // milliseconds per frame, measured by waiting for the pixels
    time(s) {
      const px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      api.draw(s); wait();
      let best = 1e9;                    // the best of six: early ones catch the GPU still waking up
      for (let i = 0; i < 6 && best > 5; i++) { const t = performance.now(); api.draw(s); wait(); best = Math.min(best, performance.now() - t); }
      return best;
    },
  };
  return api;
}
