// DXF-Import für das Tischler-Cockpit. Läuft ganz ohne KI im Browser.
// DXF.parse(text) -> Zeichnung, DXF.render() -> Bild, DXF.build() -> Teile, DXF.dump() -> exakte Geometrie als Text
const DXF=(()=>{
const UNIT={1:25.4,2:304.8,4:1,5:10,6:1000,14:100},ANNO=/bema|dim|ma(ß|ss)|text|schrift|rahmen|frame|title|schraff|hatch|mittel|achs|center|centre|hilfs|defpoints|notiz/i;
const r1=v=>Math.round(v*10)/10;
function decode(buf){const u=new Uint8Array(buf),h=String.fromCharCode(...u.slice(0,22));
  if(h.startsWith('AutoCAD Binary DXF'))throw Error('Das ist eine binäre DXF. Bitte im CAD als „ASCII-DXF“ exportieren.');
  if(/^AC10\d\d/.test(h))throw Error('Das ist eine DWG-Datei. Bitte im CAD als DXF speichern.');
  try{return new TextDecoder('utf-8',{fatal:true}).decode(u)}catch(e){return new TextDecoder('windows-1252').decode(u)}}
const clean=s=>String(s||'').replace(/\\U\+([0-9a-f]{4})/gi,(m,h)=>String.fromCharCode(parseInt(h,16))).replace(/%%c/gi,'Ø').replace(/%%d/gi,'°').replace(/%%p/gi,'±').replace(/\\P/g,' ').replace(/\\S([^;]*?)[#^/]([^;]*);/g,'$1/$2').replace(/\\[ACFHQTWacfhqtwp][^;]*;/g,'').replace(/\\[LlOoKk]/g,'').replace(/[{}]/g,'').trim();
function parse(text){
  const L=text.split(/\r\n|\r|\n/),P=[];for(let i=0;i+1<L.length;i+=2)P.push([parseInt(L[i],10),L[i+1].trim()]);
  const head={},layers={},blocks={},ents=[];let i=0;
  const rec=()=>{const e={t:P[i][1],g:[]};i++;while(i<P.length&&P[i][0]!==0)e.g.push(P[i++]);return e};
  const list=(end,out)=>{while(i<P.length&&!(P[i][0]===0&&end.includes(P[i][1]))){if(P[i][0]!==0){i++;continue}const e=rec();if(e.t==='POLYLINE'){e.v=[];while(i<P.length&&P[i][0]===0&&P[i][1]==='VERTEX')e.v.push(rec())}out.push(e);if(out.length>200000)throw Error('Diese DXF ist zu groß.')}};
  while(i<P.length){if(P[i][0]!==0||P[i][1]!=='SECTION'){i++;continue}const n=P[i+1]?.[1];i+=2;
    if(n==='HEADER'){let k;while(i<P.length&&P[i][0]!==0){if(P[i][0]===9)k=P[i][1];else if(!(k in head))head[k]=P[i][1];i++}}
    else if(n==='TABLES'){const o=[];list(['ENDSEC'],o);for(const e of o)if(e.t==='LAYER')layers[G(e,2)]={off:+G(e,62)<0||(+G(e,70)&1)===1,lt:G(e,6)||''}}
    else if(n==='BLOCKS')while(i<P.length&&P[i][1]!=='ENDSEC'){if(P[i][0]===0&&P[i][1]==='BLOCK'){const b=rec(),o=[];list(['ENDBLK'],o);blocks[G(b,2)]={x:+G(b,10)||0,y:+G(b,20)||0,o}}else i++}
    else if(n==='ENTITIES')list(['ENDSEC'],ents)}
  if(!ents.length)throw Error('In dieser DXF sind keine Zeichnungselemente zu finden.');
  const model=ents.filter(e=>G(e,67)!=='1'),out=[],skip={};
  walk(model.length?model:ents,[1,0,0,1,0,0],0,'0',false);
  if(!out.length)throw Error('In dieser DXF sind keine lesbaren Linien. Enthaltene Elemente: '+Object.keys(skip).join(', '));
  return{prims:out,units:+head.$INSUNITS||0,skip};
  function G(e,c,d){for(const p of e.g)if(p[0]===c)return p[1];return d}
  function walk(es,m,depth,parent,anno){if(depth>8)return;
    const T=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
    for(const e of es){if(out.length>60000)return;const n=(c,d=0)=>{const v=parseFloat(G(e,c));return Number.isFinite(v)?v:d};
      let la=G(e,8,'0');if(la==='0')la=parent;const ly=layers[la];if(ly?.off)continue;const lt=(G(e,6)||ly?.lt||'')+'';
      const an=anno||ANNO.test(la)||/center|mitte|dashdot|strichpunkt/i.test(lt),s=n(230,1)<0?-1:1,hid=/hidden|dash|verdeckt|strich/i.test(lt),base={layer:la,anno:an,hid};
      const poly=(pts,closed)=>pts.length>1&&out.push({k:'p',pts:pts.map(p=>T(p[0]*s,p[1])),closed,...base});
      const arc=(cx,cy,rx,ry,a,b,rot=0)=>{if(b<=a)b+=Math.PI*2;const k=Math.max(6,Math.ceil((b-a)/(Math.PI/24))),o=[];for(let j=0;j<=k;j++){const t=a+(b-a)*j/k,x=Math.cos(t)*rx,y=Math.sin(t)*ry;o.push([cx+x*Math.cos(rot)-y*Math.sin(rot),cy+x*Math.sin(rot)+y*Math.cos(rot)])}return o};
      const bulge=(vs,closed)=>{const o=[];for(let j=0;j<vs.length;j++){const[a,b,u]=vs[j];o.push([a,b]);const q=vs[(j+1)%vs.length];if(!u||(!closed&&j===vs.length-1))continue;const dx=q[0]-a,dy=q[1]-b,d=Math.hypot(dx,dy);if(!d)continue;const th=4*Math.atan(u),r=d/2/Math.sin(th/2),h=r*Math.cos(th/2),cx=a+dx/2-dy/d*h,cy=b+dy/2+dx/d*h,s0=Math.atan2(b-cy,a-cx),k=Math.max(2,Math.ceil(Math.abs(th)/(Math.PI/24)));for(let z=1;z<k;z++){const t=s0+th*z/k;o.push([cx+Math.abs(r)*Math.cos(t),cy+Math.abs(r)*Math.sin(t)])}}return o};
      switch(e.t){
      case'LINE':out.push({k:'p',pts:[T(n(10),n(20)),T(n(11),n(21))],closed:false,...base});break;
      case'LWPOLYLINE':{const v=[];for(const[c,x]of e.g){if(c===10)v.push([+x,0,0]);else if(c===20&&v.length)v[v.length-1][1]=+x;else if(c===42&&v.length)v[v.length-1][2]=+x}const cl=(n(70)&1)===1;poly(bulge(v,cl),cl);break}
      case'POLYLINE':{if(n(70)&(16|64)){skip['3D-Netz']=1;break}const cl=(n(70)&1)===1;poly(bulge((e.v||[]).filter(v=>!(+G(v,70)&16)).map(v=>[+G(v,10)||0,+G(v,20)||0,+G(v,42)||0]),cl),cl);break}
      case'CIRCLE':{const c=T(n(10)*s,n(20)),a=Math.hypot(m[0],m[1]),b=Math.hypot(m[2],m[3]);if(Math.abs(a-b)<1e-6*a)out.push({k:'c',c,r:n(40)*a,...base});else poly(arc(n(10),n(20),n(40),n(40),0,Math.PI*2),true);break}
      case'ARC':poly(arc(n(10),n(20),n(40),n(40),n(50)*Math.PI/180,n(51)*Math.PI/180),false);break;
      case'ELLIPSE':{const mx=n(11),my=n(21),R=Math.hypot(mx,my),a=n(41,0),b=n(42,Math.PI*2),full=Math.abs(b-a-Math.PI*2)<1e-3;const o=arc(n(10),n(20),R,R*n(40,1)*s,a,b,Math.atan2(my,mx));if(full)o.pop();out.push({k:'p',pts:o.map(p=>T(...p)),closed:full,...base});break}
      case'SPLINE':{const f=[],c=[],kn=[];for(const[k,x]of e.g){if(k===40)kn.push(+x);for(const[A,B,l]of[[11,21,f],[10,20,c]]){if(k===A)l.push([+x,0]);else if(k===B&&l.length)l[l.length-1][1]=+x}}const d=n(71,3);let o=f;
        if(c.length>d&&kn.length>=c.length+d+1){o=[];const a=kn[d],b=kn[c.length];for(let z=0;z<=60;z++){const u=Math.min(a+(b-a)*z/60,b-1e-9*(b-a));let k=d;while(k<c.length-1&&u>=kn[k+1])k++;const q=[];for(let j=0;j<=d;j++)q[j]=c[j+k-d].slice();for(let r=1;r<=d;r++)for(let j=d;j>=r;j--){const w=kn[j+1+k-r]-kn[j+k-d],al=w?(u-kn[j+k-d])/w:0;q[j]=[(1-al)*q[j-1][0]+al*q[j][0],(1-al)*q[j-1][1]+al*q[j][1]]}o.push(q[d])}}
        if(o.length>1)out.push({k:'p',pts:o.map(p=>T(...p)),closed:(n(70)&1)===1,...base});break}
      case'TEXT':case'MTEXT':case'ATTRIB':{const t=clean(e.g.filter(p=>p[0]===3).map(p=>p[1]).join('')+(G(e,1)||''));if(t)out.push({k:'t',p:T(n(10),n(20)),h:n(40,3)*Math.hypot(m[2],m[3]),rot:e.t==='MTEXT'&&G(e,11)!=null?Math.atan2(n(21),n(11)):n(50)*(e.t==='MTEXT'?1:Math.PI/180),s:t,...base});break}
      case'DIMENSION':{const M=n(42,NaN),t=clean(G(e,1,''));out.push({k:'d',p:T(n(11,n(10)),n(21,n(20))),a:T(n(13),n(23)),b:T(n(14),n(24)),m:M,s:t&&t!=='<>'?t.replace('<>',Number.isFinite(M)?r1(M):''):Number.isFinite(M)?String(r1(M)):'',...base,anno:true});const b=blocks[G(e,2)];if(b)walk(b.o,m,depth+1,la,true);break}
      case'INSERT':{const b=blocks[G(e,2)];if(!b)break;const a=n(50)*Math.PI/180,sx=n(41,1)*s,sy=n(42,1),c=Math.cos(a),q=Math.sin(a),nx=Math.min(n(70,1)||1,200),ny=Math.min(n(71,1)||1,200);
        for(let u=0;u<nx;u++)for(let v=0;v<ny;v++){const ox=n(10)*s+c*u*n(44)-q*v*n(45),oy=n(20)+q*u*n(44)+c*v*n(45),k=[c*sx,q*sx,-q*sy,c*sy,0,0];k[4]=ox-(k[0]*b.x+k[2]*b.y);k[5]=oy-(k[1]*b.x+k[3]*b.y);walk(b.o,[m[0]*k[0]+m[2]*k[1],m[1]*k[0]+m[3]*k[1],m[0]*k[2]+m[2]*k[3],m[1]*k[2]+m[3]*k[3],m[0]*k[4]+m[2]*k[5]+m[4],m[1]*k[4]+m[3]*k[5]+m[5]],depth+1,la,an)}break}
      case'SEQEND':case'POINT':case'VIEWPORT':case'HATCH':case'ATTDEF':case'SOLID':case'LEADER':case'MULTILEADER':break;
      default:skip[e.t]=(skip[e.t]||0)+1}}}
}
const bbox=p=>{if(p.k==='c')return[p.c[0]-p.r,p.c[1]-p.r,p.c[0]+p.r,p.c[1]+p.r];if(p.pts){let a=1/0,b=1/0,c=-1/0,d=-1/0;for(const[x,y]of p.pts){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}return[a,b,c,d]}return[...p.p,...p.p]};
const uni=bs=>bs.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])],[1/0,1/0,-1/0,-1/0]);
function scaleOf(d,force){if(force)return[force,'von dir gewählt'];if(UNIT[d.units])return[UNIT[d.units],'laut Datei'];const b=uni(d.prims.filter(p=>!p.anno&&p.pts||p.k==='c').map(bbox)),m=Math.max(b[2]-b[0],b[3]-b[1]);return m<12?[1000,'geschätzt: Meter']:m<400?[10,'geschätzt: Zentimeter']:[1,'geschätzt: Millimeter']}
function scaled(d,force){const[f,why]=scaleOf(d,force),S=p=>[p[0]*f,p[1]*f];return{f,why,skip:d.skip,prims:d.prims.map(p=>{const q={...p};if(p.pts)q.pts=p.pts.map(S);if(p.c){q.c=S(p.c);q.r=p.r*f}for(const k of['p','a','b'])if(p[k])q[k]=S(p[k]);if(p.h)q.h=p.h*f;return q})}}
function render(d,max=2800){const P=d.prims,b=uni(P.filter(p=>p.k!=='d').map(bbox)),w=b[2]-b[0]||1,h=b[3]-b[1]||1,k=(max-120)/Math.max(w,h),c=document.createElement('canvas');c.width=Math.max(300,Math.round(w*k+120));c.height=Math.max(300,Math.round(h*k+120));const x=c.getContext('2d'),X=v=>(v-b[0])*k+60,Y=v=>c.height-60-(v-b[1])*k;x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  for(const p of P){x.strokeStyle=p.anno?'#5577aa':'#000';x.lineWidth=p.anno?1.5:2.5;x.setLineDash(p.hid?[12,8]:[]);x.beginPath();
    if(p.k==='p'){p.pts.forEach((q,i)=>i?x.lineTo(X(q[0]),Y(q[1])):x.moveTo(X(q[0]),Y(q[1])));if(p.closed)x.closePath();x.stroke()}
    else if(p.k==='c'){x.arc(X(p.c[0]),Y(p.c[1]),p.r*k,0,7);x.stroke()}
    else if(p.k==='t'){x.save();x.translate(X(p.p[0]),Y(p.p[1]));x.rotate(-p.rot);x.fillStyle='#123';x.font=Math.min(120,Math.max(14,p.h*k*1.2))+'px Arial';x.fillText(p.s,0,0);x.restore()}}
  return c}
/* Ansichten: zusammenhängende Gruppen von Linien */
function views(d){const all=d.prims.filter(p=>!p.anno&&(p.k==='p'||p.k==='c')).map(p=>({...p,bb:bbox(p)}));
  const cl=ps=>{const tot=uni(ps.map(p=>p.bb)),g=Math.max(3,Math.max(tot[2]-tot[0],tot[3]-tot[1])*.004);let C=[];for(const p of ps){let n={bb:p.bb,ps:[p]};const r=[];for(const c of C)if(c.bb[0]<=n.bb[2]+g&&c.bb[2]>=n.bb[0]-g&&c.bb[1]<=n.bb[3]+g&&c.bb[3]>=n.bb[1]-g)n={bb:uni([c.bb,n.bb]),ps:c.ps.concat(n.ps)};else r.push(c);r.push(n);C=r}
    for(let ch=true;ch;){ch=false;for(let i=0;i<C.length&&!ch;i++)for(let j=i+1;j<C.length;j++){const a=C[i].bb,b=C[j].bb;if(a[0]<=b[2]+g&&a[2]>=b[0]-g&&a[1]<=b[3]+g&&a[3]>=b[1]-g){C[i]={bb:uni([a,b]),ps:C[i].ps.concat(C[j].ps)};C.splice(j,1);ch=true;break}}}return C};
  let ps=all,C=cl(ps);
  for(let t=0;t<3&&C.length===1&&ps.length>8;t++){ // Zeichnungsrahmen entfernen
    const b=C[0].bb,e=Math.max(b[2]-b[0],b[3]-b[1])*.002+.1,on=p=>p.k==='p'&&p.pts.every(q=>Math.abs(q[0]-b[0])<e||Math.abs(q[0]-b[2])<e||Math.abs(q[1]-b[1])<e||Math.abs(q[1]-b[3])<e)&&(p.bb[2]-p.bb[0]>(b[2]-b[0])*.9||p.bb[3]-p.bb[1]>(b[3]-b[1])*.9);
    const q=ps.filter(p=>!on(p));if(q.length===ps.length||!q.length)break;const D=cl(q);if(D.length>1||t<2){if(D.length>1){C=D;break}ps=q;C=[{bb:C[0].bb,ps:C[0].ps}];const E=uni(q.map(p=>p.bb));C[0].bb=E}}
  if(C.length===1)C=cl(all);
  return C.map(c=>({...c,w:c.bb[2]-c.bb[0],h:c.bb[3]-c.bb[1]})).filter(c=>c.w>1&&c.h>1).sort((a,b)=>b.w*b.h-a.w*a.h).slice(0,12)}
function assign(V){let best=null;const near=(a,b)=>Math.abs(a-b)<=Math.max(3,Math.max(a,b)*.015);
  for(const F of V){const al=(a,b,i)=>near(a.bb[i],b.bb[i])&&near(a.bb[i+2],b.bb[i+2])||Math.abs(a.bb[i]-b.bb[i])<5&&Math.abs(a.bb[i+2]-b.bb[i+2])<5;let T=null,S=null,ts=0,ss=0;
    for(const v of V){if(v===F)continue;const above=v.bb[1]>=F.bb[3],below=v.bb[3]<=F.bb[1],right=v.bb[0]>=F.bb[2],left=v.bb[2]<=F.bb[0];
      if((above||below)&&near(v.w,F.w)){const s=1+(al(v,F,0)?1:0);if(s>ts){ts=s;T={...v,above}}}if((right||left)&&near(v.h,F.h)){const s=1+(al(v,F,1)?1:0);if(s>ss){ss=s;S={...v,right}}}}
    const sc=ts+ss+(T&&S?2:0)+(F.w*F.h)/(V[0].w*V[0].h)*.5;if((T||S)&&(!best||sc>best.sc))best={F,T,S,sc}}
  return best}
/* Rechtecke, Kreise und Konturen einer Ansicht in Ansichtskoordinaten */
function shapes(v,mu,mw){const H=[],W=[],out=[],E=.35;
  for(const p of v.ps){const q=p.pts?.map(a=>[mu(a),mw(a)]);if(p.k==='c'){const c=[mu(p.c),mw(p.c)];out.push({b:[c[0]-p.r,c[1]-p.r,c[0]+p.r,c[1]+p.r],round:true});continue}
    const n=q.length,m=p.closed?n:n-1;let ortho=true;for(let i=0;i<m;i++){const a=q[i],b=q[(i+1)%n];if(Math.abs(a[1]-b[1])<E)Math.abs(a[0]-b[0])>E&&H.push([(a[1]+b[1])/2,Math.min(a[0],b[0]),Math.max(a[0],b[0])]);else if(Math.abs(a[0]-b[0])<E)W.push([(a[0]+b[0])/2,Math.min(a[1],b[1]),Math.max(a[1],b[1])]);else ortho=false}
    if(p.closed&&(!ortho||n>4)&&n>4){const bb=bbox({pts:q});out.push({b:bb,pts:q})}}
  const merge=L=>{L.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const G=[];for(const s of L){let g=G[G.length-1];if(!g||s[0]-g.v>E)G.push(g={v:s[0],r:[]});g.r.push([s[1],s[2]])}for(const g of G){g.r.sort((a,b)=>a[0]-b[0]);const o=[];for(const r of g.r){const l=o[o.length-1];if(l&&r[0]<=l[1]+E)l[1]=Math.max(l[1],r[1]);else o.push(r.slice())}g.r=o}return G};
  const h=merge(H),w=merge(W),cov=(g,a,b)=>g.r.some(r=>r[0]<=a+E&&r[1]>=b-E);
  if(h.length<260&&w.length<260)for(let i=0;i<w.length;i++)for(let j=i+1;j<w.length;j++){const x0=w[i].v,x1=w[j].v,ys=h.filter(g=>cov(g,x0,x1));for(let a=0;a<ys.length;a++)for(let b=a+1;b<ys.length;b++){const y0=ys[a].v,y1=ys[b].v;if(cov(w[i],y0,y1)&&cov(w[j],y0,y1))out.push({b:[x0,y0,x1,y1]});if(out.length>30000)return out}}
  return out}
function solids(A){const{F,T,S}=A,fx=F.bb[0],fy=F.bb[1],third=T?.above;
  const f=shapes(F,a=>a[0]-fx,a=>a[1]-fy);
  const t=T&&shapes(T,a=>a[0]-T.bb[0],a=>T.bb[3]-a[1]);            // u=x, w=z (hinten oben, vorne unten)
  const back=S&&(S.right!==!!third),s=S&&shapes(S,a=>back?a[0]-S.bb[0]:S.bb[2]-a[0],a=>a[1]-S.bb[1]); // u=z, w=y
  const E=.8,eq=(a,b)=>Math.abs(a-b)<=E,key=(a,b)=>Math.round(a/2)+'|'+Math.round(b/2),idx=(L,i,j)=>{const m=new Map;for(const r of L||[]){const k=key(r.b[i],r.b[j]);(m.get(k)||m.set(k,[]).get(k)).push(r)}return(a,b)=>{const o=[];for(const p of[-1,0,1])for(const q of[-1,0,1])for(const r of m.get((Math.round(a/2)+p)+'|'+(Math.round(b/2)+q))||[])if(eq(r.b[i],a)&&eq(r.b[j],b))o.push(r);return o}};
  const Tx=idx(t,0,2),Sy=idx(s,1,3),C=[];
  const add=(b,fr,to,si)=>{const sz=[b[3]-b[0],b[4]-b[1],b[5]-b[2]],m=Math.min(...sz);if(m<3.5)return;const o={b,sz,v:sz[0]*sz[1]*sz[2]};const rn=[[fr,2],[to,1],[si,0]].find(x=>x[0]?.round),pl=[[fr,2],[to,1],[si,0]].find(x=>x[0]?.pts);if(rn)o.cyl=rn[1];else if(pl&&!o.cyl){o.ax=pl[1];o.pts=pl[0].pts}else if(m>62)return;C.push(o)};
  for(const r of f){const[x0,y0,x1,y1]=r.b,a=t?Tx(x0,x1):null,b=s?Sy(y0,y1):null;
    if(t&&s){for(const p of a)for(const q of b)if(eq(p.b[1],q.b[0])&&eq(p.b[3],q.b[2]))add([x0,y0,p.b[1],x1,y1,p.b[3]],r,p,q);if(C.length>60000)break}
    else{let best=null;for(const p of a||b){const z=t?[p.b[1],p.b[3]]:[p.b[0],p.b[2]],m=Math.min(x1-x0,y1-y0,z[1]-z[0]);if(m<=62&&(!best||z[1]-z[0]>best[0][1]-best[0][0]))best=[z,p]}if(best)add([x0,y0,best[0][0],x1,y1,best[0][1]],r,t?best[1]:null,s?best[1]:null)}}
  C.sort((a,b)=>(!!(b.cyl??b.pts)-!!(a.cyl??a.pts))||a.v-b.v);const K=[],ov=(a,b)=>[0,1,2].every(i=>Math.min(a[i+3],b[i+3])-Math.max(a[i],b[i])>1);
  for(const c of C)if(!K.some(k=>ov(k.b,c.b)))K.push(c);return K}
const ORD=['Korpus','Fachböden','Fronten','Beschläge','Beine'];
function label(K){const lo=[0,1,2].map(i=>Math.min(...K.map(k=>k.b[i]))),hi=[3,4,5].map(i=>Math.max(...K.map(k=>k.b[i]))),n={},nm=(g,s)=>{const k=g+s;n[k]=(n[k]||0)+1;return s+(n[k]>1?' '+n[k]:'')},cnt=[];
  const boards=K.filter(k=>k.cyl===undefined&&k.sz.indexOf(Math.min(...k.sz))===1&&k.sz[0]>(hi[0]-lo[0])*.7),by=boards.map(k=>k.b[1]),yb=Math.min(...by),yt=Math.max(...by),zs=K.filter(k=>k.cyl===undefined&&k.sz.indexOf(Math.min(...k.sz))===2).map(k=>k.b[5]),zf=Math.max(...zs);
  return K.map(k=>{const m=k.sz.indexOf(Math.min(...k.sz)),b=k.b,near=(a,c)=>Math.abs(a-c)<6;let g='Korpus',s;
    if(k.cyl!==undefined){if(near(b[1],lo[1])&&k.cyl===1)g='Beine',s='Bein';else g='Beschläge',s=Math.max(...k.sz)>60?'Griff':'Beschlag'}
    else if(m===0){const e=near(b[0],lo[0]),r=near(b[3],hi[0]);if(near(b[1],lo[1])&&k.sz[2]<90&&k.sz[0]>25)g='Beine',s='Bein';else s=e?'Seite links':r?'Seite rechts':'Mittelwand'}
    else if(m===1){if(near(b[1],yb)&&yb!==yt&&k.sz[0]>(hi[0]-lo[0])*.7)s='Boden';else if(near(b[1],yt)&&k.sz[0]>(hi[0]-lo[0])*.7)s='Deckel';else g='Fachböden',s='Fachboden'}
    else if(near(b[5],zf)&&zf>lo[2]+60)g='Fronten',s='Front';else if(b[2]<lo[2]+30)s='Rückwand';else s='Querteil';
    const met=g==='Beschläge',p={id:'t'+(cnt.push(1)),name:nm(g,s),group:g,shape:'box',size:k.sz.map(r1),pos:b.slice(0,3).map(r1),color:met?'#18191b':g==='Fronten'?'#f6f6f3':'#c79a63',material:met?'metall':g==='Fronten'?'lack':'holz'};
    if(k.cyl!==undefined){p.shape='cylinder';p.axis='xyz'[k.cyl]}else if(k.pts){p.shape='extrude';p.axis='xyz'[k.ax];const o=k.ax===2?[0,1]:k.ax===1?[0,2]:[2,1];p.outline=k.pts.map(q=>[r1(q[0]-b[o[0]]),r1(q[1]-b[o[1]])])}
    return p}).sort((a,b)=>ORD.indexOf(a.group)-ORD.indexOf(b.group))}
/* Jede geschlossene Kontur als liegende Platte */
function loops(ps){const L=[],open=[];for(const p of ps){if(p.k==='c')L.push({pts:Array.from({length:48},(_,i)=>[p.c[0]+p.r*Math.cos(i*Math.PI/24),p.c[1]+p.r*Math.sin(i*Math.PI/24)]),c:p.c,r:p.r,layer:p.layer});else{const a=p.pts[0],b=p.pts[p.pts.length-1];if(p.closed||p.pts.length>3&&Math.hypot(a[0]-b[0],a[1]-b[1])<.3){L.push({pts:p.closed?p.pts:p.pts.slice(0,-1),layer:p.layer})}else open.push(p)}}
  const N=new Map,k=q=>Math.round(q[0]*2)+','+Math.round(q[1]*2);for(const p of open)for(const q of[p.pts[0],p.pts[p.pts.length-1]])(N.get(k(q))||N.set(k(q),[]).get(k(q))).push(p);
  const used=new Set;for(const s of open){if(used.has(s))continue;let pts=s.pts.slice(),path=[s];const st=k(pts[0]);let ok=false;while(path.length<2000){const e=k(pts[pts.length-1]);if(e===st&&path.length>1){ok=true;break}const nx=(N.get(e)||[]).filter(p=>!path.includes(p)&&!used.has(p));if((N.get(e)||[]).length!==2||nx.length!==1)break;const p=nx[0];pts=pts.concat(k(p.pts[0])===e?p.pts.slice(1):p.pts.slice(0,-1).reverse());path.push(p)}if(ok){path.forEach(p=>used.add(p));L.push({pts:pts.slice(0,-1),layer:s.layer})}}
  return{L,rest:open.length-used.size}}
const inside=(p,o)=>{let r=false;for(let i=0,j=o.length-1;i<o.length;j=i++)if((o[i][1]>p[1])!==(o[j][1]>p[1])&&p[0]<(o[j][0]-o[i][0])*(p[1]-o[i][1])/(o[j][1]-o[i][1])+o[i][0])r=!r;return r};
const area=o=>Math.abs(o.reduce((s,p,i)=>{const q=o[(i+1)%o.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2);
function layerT(l){const m=/(\d{1,2}(?:[.,]\d)?)\s*mm/i.exec(l)||/(?:^|[_\s-])[dts]?(\d{1,2})$/i.exec(l),v=m&&parseFloat(m[1].replace(',','.'));return v>=3&&v<=80?v:0}
function plates(d,th){const{L,rest}=loops(d.prims.filter(p=>!p.anno&&(p.k==='p'||p.k==='c')));for(const l of L){l.a=area(l.pts);l.bb=bbox({pts:l.pts})}
  L.sort((a,b)=>b.a-a.a);let Q=L.filter(l=>l.a>25);
  const isIn=(a,b)=>a!==b&&a.a<b.a&&a.bb[0]>=b.bb[0]-.1&&a.bb[2]<=b.bb[2]+.1&&a.bb[1]>=b.bb[1]-.1&&a.bb[3]<=b.bb[3]+.1&&inside(a.pts[0],b.pts);
  for(const l of Q)l.d=Q.filter(o=>isIn(l,o)).length;
  // Blattrahmen: ein Rechteck, das fast alles enthält, dessen Inhalt selbst Löcher oder mehrere große Teile hat
  const f=Q[0];if(f&&f.pts.length===4&&Q.length>2&&Q.slice(1).every(l=>l.d>0)&&Q.some(l=>l.d>1)){Q=Q.slice(1);Q.forEach(l=>l.d--)}
  const O=Q.filter(l=>l.d%2===0).slice(0,400),tx=d.prims.filter(p=>p.k==='t'),b=uni(O.map(l=>l.bb)),nT=new Set;
  const parts=O.map((l,i)=>{const t=layerT(l.layer)||th;if(!layerT(l.layer))nT.add(l.layer);const[x0,y0,x1,y1]=l.bb,name=tx.find(p=>inside(p.p,l.pts)&&!/^[\d.,\sxØ×*]+$/.test(p.s))?.s;
    const h=Q.filter(o=>o.d===l.d+1&&isIn(o,l)).map(o=>o.r?{c:[r1(o.c[0]-x0),r1(y1-o.c[1])],r:r1(o.r)}:o.pts.map(q=>[r1(q[0]-x0),r1(y1-q[1])]));
    const rc=l.pts.length===4&&!h.length&&l.pts.every(q=>(Math.abs(q[0]-x0)<.1||Math.abs(q[0]-x1)<.1)&&(Math.abs(q[1]-y0)<.1||Math.abs(q[1]-y1)<.1));
    return{id:'p'+(i+1),name:(name||'Platte '+(i+1)).slice(0,60),group:l.layer==='0'?'Platten':l.layer,...(rc?{shape:'box'}:l.r?{shape:h.length?'extrude':'cylinder'}:{shape:'extrude'}),axis:'y',size:[r1(x1-x0),t,r1(y1-y0)],pos:[r1(x0-b[0]),0,r1(b[3]-y1)],outline:l.pts.map(q=>[r1(q[0]-x0),r1(y1-q[1])]),holes:h,color:'#c79a63',material:'holz'}});
  return{parts,rest,guess:nT.size>0,holes:parts.reduce((s,p)=>s+p.holes.length,0)}}
function build(d,mode,th){ // mode: 'auto' | 'views' | 'plates'
  if(mode!=='plates'){const V=views(d),A=assign(V);if(A){const K=solids(A);if(K.length)return{kind:'views',parts:label(K),views:[A.F&&'Vorderansicht',A.S&&'Seitenansicht',A.T&&'Draufsicht'].filter(Boolean),overall:[A.F.w,A.F.h,A.T?.h||A.S?.w].map(Math.round)}}
    if(mode==='views')return{kind:'views',parts:[],views:A?['zwei']:[]}}
  return{kind:'plates',...plates(d,th)}}
function dump(d,cap=70000){const V=views(d),A=assign(V)||{},o=[];V.forEach((v,i)=>{const n=v===A.F?'vermutlich Vorderansicht':v.bb===A.T?.bb?'vermutlich Draufsicht':v.bb===A.S?.bb?'vermutlich Seitenansicht':'Ansicht oder Detail',[x,y]=v.bb,q=a=>r1(a[0]-x)+','+r1(a[1]-y);o.push(`## Bereich ${i+1} (${n}), ${r1(v.w)} x ${r1(v.h)} mm, Lage im Blatt ${r1(x)},${r1(y)}, Koordinaten ab linker unterer Ecke`);
    const seen=new Set;for(const p of v.ps){const s=(p.k==='c'?`Kreis ${q(p.c)} r${r1(p.r)}`:p.pts.length===2?`L ${q(p.pts[0])} ${q(p.pts[1])}`:`${p.closed?'Kontur':'Zug'} ${(p.pts.length>40?p.pts.filter((_,i)=>i%3===0):p.pts).map(q).join(' ')}`)+(p.hid?' verdeckt':'')+(p.layer!=='0'?' @'+p.layer:'');if(!seen.has(s)){seen.add(s);o.push(s)}}});
  const D=d.prims.filter(p=>p.k==='d'&&p.s),X=d.prims.filter(p=>p.k==='t'&&!D.some(e=>Math.hypot(e.p[0]-p.p[0],e.p[1]-p.p[1])<p.h*4&&e.s===p.s));if(D.length)o.push('## Bemaßungen (Maßtext, wie gezeichnet; Lage im Blatt)',...D.slice(0,400).map(e=>`${e.s} @${r1(e.p[0])},${r1(e.p[1])}`));if(X.length)o.push('## Texte',...X.slice(0,300).map(e=>`${e.s.slice(0,120)} @${r1(e.p[0])},${r1(e.p[1])}`));
  const s=o.join('\n');return s.length>cap?s.slice(0,cap)+'\n(gekürzt)':s}
return{decode,parse,scaled,render,build,dump,views,assign}})();
if(typeof module!=='undefined')module.exports=DXF;
