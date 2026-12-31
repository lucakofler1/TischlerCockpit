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
function views(d,all_){const all=d.prims.filter(p=>!p.anno&&(p.k==='p'||p.k==='c')).map(p=>({...p,bb:bbox(p)}));
  const cl=ps=>{const tot=uni(ps.map(p=>p.bb)),g=Math.max(3,Math.max(tot[2]-tot[0],tot[3]-tot[1])*.004);let C=[];for(const p of ps){let n={bb:p.bb,ps:[p]};const r=[];for(const c of C)if(c.bb[0]<=n.bb[2]+g&&c.bb[2]>=n.bb[0]-g&&c.bb[1]<=n.bb[3]+g&&c.bb[3]>=n.bb[1]-g)n={bb:uni([c.bb,n.bb]),ps:c.ps.concat(n.ps)};else r.push(c);r.push(n);C=r}
    for(let ch=true;ch;){ch=false;for(let i=0;i<C.length&&!ch;i++)for(let j=i+1;j<C.length;j++){const a=C[i].bb,b=C[j].bb;if(a[0]<=b[2]+g&&a[2]>=b[0]-g&&a[1]<=b[3]+g&&a[3]>=b[1]-g){C[i]={bb:uni([a,b]),ps:C[i].ps.concat(C[j].ps)};C.splice(j,1);ch=true;break}}}return C};
  let ps=all,C=cl(ps);
  for(let t=0;t<3&&C.length===1&&ps.length>8;t++){ // Zeichnungsrahmen entfernen
    const b=C[0].bb,e=Math.max(b[2]-b[0],b[3]-b[1])*.002+.1,on=p=>p.k==='p'&&p.pts.every(q=>Math.abs(q[0]-b[0])<e||Math.abs(q[0]-b[2])<e||Math.abs(q[1]-b[1])<e||Math.abs(q[1]-b[3])<e)&&(p.bb[2]-p.bb[0]>(b[2]-b[0])*.9||p.bb[3]-p.bb[1]>(b[3]-b[1])*.9);
    const q=ps.filter(p=>!on(p));if(q.length===ps.length||!q.length)break;const D=cl(q);if(D.length>1||t<2){if(D.length>1){C=D;break}ps=q;C=[{bb:C[0].bb,ps:C[0].ps}];const E=uni(q.map(p=>p.bb));C[0].bb=E}}
  if(C.length===1)C=cl(all);
  return C.map(c=>({...c,w:c.bb[2]-c.bb[0],h:c.bb[3]-c.bb[1]})).filter(c=>c.w>1&&c.h>1).sort((a,b)=>b.w*b.h-a.w*a.h).slice(0,all_?9999:12)}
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
function loops(ps){const L=[];let open=[];const sig=new Set;for(const p of ps){if(p.k==='c')L.push({pts:Array.from({length:48},(_,i)=>[p.c[0]+p.r*Math.cos(i*Math.PI/24),p.c[1]+p.r*Math.sin(i*Math.PI/24)]),c:p.c,r:p.r,layer:p.layer});else{const a=p.pts[0],b=p.pts[p.pts.length-1],len=p.pts.reduce((s,q,i)=>i?s+Math.hypot(q[0]-p.pts[i-1][0],q[1]-p.pts[i-1][1]):0,0);if(p.closed||p.pts.length>3&&len>1&&Math.hypot(a[0]-b[0],a[1]-b[1])<.3)L.push({pts:p.closed?p.pts:p.pts.slice(0,-1),layer:p.layer});
      else{if(len<.02)continue;const m=p.pts[p.pts.length>>1],k=[a,b].map(q=>q.map(v=>v.toFixed(1)).join()).sort().join('|')+'|'+(p.pts.length>2?m.map(v=>v.toFixed(1)).join():'');if(sig.has(k))continue;sig.add(k);open.push(p)}}}
  // Linienenden mit kleiner Toleranz verbinden, danach großzügiger für kleine Lücken
  for(const tol of[.02,.12,.6,2.5]){if(!open.length)break;const nd=[],grid=new Map,id=q=>{const x=Math.floor(q[0]/tol),y=Math.floor(q[1]/tol);let b=-1,m=tol;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const n of grid.get((x+i)+','+(y+j))||[]){const d=Math.hypot(nd[n][0]-q[0],nd[n][1]-q[1]);if(d<=m){m=d;b=n}}if(b<0){b=nd.length;nd.push(q);const k=x+','+y;(grid.get(k)||grid.set(k,[]).get(k)).push(b)}return b};
    const E=open.map(p=>({p,a:id(p.pts[0]),b:id(p.pts[p.pts.length-1])})),at=new Map;for(const e of E)if(e.a!==e.b||e.p.pts.length>2)for(const n of[e.a,e.b])(at.get(n)||at.set(n,[]).get(n)).push(e);
    const used=new Set,ang=(p,q)=>Math.atan2(q[1]-p[1],q[0]-p[0]);
    for(const s of E){if(used.has(s)||s.a===s.b)continue;let pts=s.p.pts.slice(),cur=s.b;const path=[s],seen=new Set([s]);let ok=false;while(path.length<5000){if(cur===s.a){ok=true;break}const c=(at.get(cur)||[]).filter(e=>!seen.has(e)&&!used.has(e)&&e.a!==e.b);if(!c.length)break;const n=pts.length,h=ang(pts[n-2],pts[n-1]);let b=null,bd=9;for(const e of c){const q=e.a===cur?e.p.pts:e.p.pts.slice().reverse();let d=Math.abs(ang(q[0],q[1])-h)%(Math.PI*2);if(d>Math.PI)d=Math.PI*2-d;if(d<bd){bd=d;b=[e,q]}}seen.add(b[0]);path.push(b[0]);pts=pts.concat(b[1].slice(1));cur=b[0].a===cur?b[0].b:b[0].a}
      if(ok&&path.length>1){path.forEach(e=>used.add(e));L.push({pts:pts.slice(0,-1),layer:s.p.layer})}}
    open=E.filter(e=>!used.has(e)).map(e=>e.p)}
  return{L,rest:open.length}}
/* Perspektiven und Schaubilder aussortieren: viele Linien, die keine geschlossenen Teile ergeben */
function flat(d){const C=views(d,true);if(C.length<2)return{ps:null,skip:0};let ps=[],skip=0;for(const c of C){const r=loops(c.ps);if(c.ps.length>60&&r.rest/c.ps.length>.35)skip++;else ps=ps.concat(c.ps)}return ps.length?{ps,skip}:{ps:null,skip:0}}
/* Steckmöbel: Seitenwangen mit Schlitzen, Querrippen mit Zapfen, Latten mit Kerben automatisch zusammensetzen */
const V={sub:(a,b)=>a.map((x,i)=>x-b[i]),add:(a,b)=>a.map((x,i)=>x+b[i]),mul:(a,k)=>a.map(x=>x*k),dot:(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len:a=>Math.hypot(...a),nrm:a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},x:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]};
const med=a=>{const s=a.slice().sort((x,y)=>x-y);return s.length?s[s.length>>1]:0};
function rdp(p,e){if(p.length<3)return p;const a=p[0],b=p[p.length-1],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);let m=0,k=0;for(let i=1;i<p.length-1;i++){const d=L<1e-6?Math.hypot(p[i][0]-a[0],p[i][1]-a[1]):Math.abs(dx*(a[1]-p[i][1])-(a[0]-p[i][0])*dy)/L;if(d>m){m=d;k=i}}return m<=e?[a,b]:rdp(p.slice(0,k+1),e).slice(0,-1).concat(rdp(p.slice(k),e))}
function ring(p,e){let k=0,m=0;p.forEach((q,i)=>{const d=Math.hypot(q[0]-p[0][0],q[1]-p[0][1]);if(d>m){m=d;k=i}});let r=rdp(p.slice(0,k+1),e).slice(0,-1).concat(rdp(p.slice(k).concat([p[0]]),e).slice(0,-1));
  // Startpunkt mitten auf einer Geraden entfernen
  const n=r.length,a=r[n-1],b=r[0],c=r[1],L=Math.hypot(c[0]-a[0],c[1]-a[1]);if(n>3&&Math.abs((c[0]-a[0])*(a[1]-b[1])-(a[0]-b[0])*(c[1]-a[1]))/(L||1)<e)r=r.slice(1);return r}
const sarea=o=>o.reduce((s,p,i)=>{const q=o[(i+1)%o.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
function obb(P){let b=null;for(let i=0;i<P.length;i++){const q=P[(i+1)%P.length],d=V.sub(q,P[i]),l=V.len(d);if(l<1)continue;const u=V.mul(d,1/l),n=[-u[1],u[0]],a=P.map(p=>V.dot(p,u)),c=P.map(p=>V.dot(p,n)),a0=Math.min(...a),a1=Math.max(...a),c0=Math.min(...c),c1=Math.max(...c),A=(a1-a0)*(c1-c0);if(!b||A<b.A)b={A,L:a1-a0,w:c1-c0,ax:u,c:V.add(V.mul(u,(a0+a1)/2),V.mul(n,(c0+c1)/2))}}if(b&&b.w>b.L){[b.L,b.w]=[b.w,b.L];b.ax=[-b.ax[1],b.ax[0]]}return b}
function slotsOf(p){return p.holes.filter(h=>!h.r).map(h=>obb(ring(h,.15))).filter(o=>o&&o.w>3&&o.w<45&&o.L/o.w>1.25&&o.L/o.w<9)}
function edges(p){let P=ring(p.outline,.2);if(sarea(P)<0)P=P.slice().reverse();const n=P.length;return{P,E:P.map((a,i)=>{const b=P[(i+1)%n],d=V.sub(b,a),l=V.len(d);return{i,a,b,l,u:V.mul(d,1/(l||1)),m:V.mul(V.add(a,b),.5)}})}}
function notches(p,t,g){const{P,E}=g,W=E.filter(e=>e.l>t*.45&&e.l<t*8),cum=[0];E.forEach((e,i)=>cum.push(cum[i]+e.l));const tot=cum[E.length],out=[],used=new Set;const C=[];
  for(const a of W)for(const b of W){if(a===b||V.dot(a.u,b.u)>-.996)continue; // a endet am Kerbgrund, b beginnt dort
    const d=V.sub(b.a,a.b),w=Math.abs(d[0]*a.u[1]-d[1]*a.u[0]),al=Math.abs(V.dot(d,a.u));if(Math.abs(w-t)>2.2||al>t*.5)continue;
    const path=(cum[b.i]-cum[a.i+1]+tot)%tot;if(path>t*4)continue;
    const m=V.mul(V.add(a.b,b.a),.5),op=V.nrm(V.sub(b.u,a.u)),pr=V.add(m,V.mul(op,Math.min(a.l,b.l)*.5));if(inside(pr,P))continue;if(!inside(V.add(m,V.mul(op,-t*.5)),P))continue;C.push({a,b,path,c:m,op,dep:Math.min(a.l,b.l)})}
  C.sort((x,y)=>x.path-y.path);for(const c of C){if(used.has(c.a.i)||used.has(c.b.i))continue;used.add(c.a.i);used.add(c.b.i);out.push(c)}return out}
function tabs(p,g,L,row,lo,hi){const{E}=g,n=E.length,cr=(a,b)=>a[0]*b[1]-a[1]*b[0],o={l:[],r:[]};for(const e of E){if(Math.abs(e.l-L)>L*.16||Math.abs(V.dot(e.u,row))>.4)continue;const a=E[(e.i+n-1)%n],b=E[(e.i+1)%n];if(a.l<4||b.l<4||cr(a.u,e.u)<.75||cr(e.u,b.u)<.75)continue;const x=V.dot(e.m,row);if(x<lo)o.l.push(e.m);else if(x>hi)o.r.push(e.m)}return o}
/* starre Lage: Punkte (x,0,z) -> Welt, nach Horn */
function kabsch(S,T){const n=S.length,cs=V.mul(S.reduce(V.add),1/n),ct=V.mul(T.reduce(V.add),1/n),M=[0,1,2].map(i=>[0,1,2].map(j=>S.reduce((s,p,k)=>s+(p[i]-cs[i])*(T[k][j]-ct[j]),0))),[a,b,c]=M;
  const N=[[a[0]+b[1]+c[2],b[2]-c[1],c[0]-a[2],a[1]-b[0]],[b[2]-c[1],a[0]-b[1]-c[2],a[1]+b[0],c[0]+a[2]],[c[0]-a[2],a[1]+b[0],b[1]-a[0]-c[2],b[2]+c[1]],[a[1]-b[0],c[0]+a[2],b[2]+c[1],c[2]-a[0]-b[1]]];
  // größter Eigenwert mit Jacobi-Drehungen
  const A=N.map(r=>r.slice()),Q=[0,1,2,3].map(i=>[0,1,2,3].map(j=>+(i===j)));for(let s=0;s<30;s++){let off=0;for(let p=0;p<3;p++)for(let q=p+1;q<4;q++){off+=A[p][q]**2;if(Math.abs(A[p][q])<1e-12)continue;const th=(A[q][q]-A[p][p])/(2*A[p][q]),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),co=1/Math.sqrt(t*t+1),si=t*co;for(let k=0;k<4;k++){const x=A[k][p],y=A[k][q];A[k][p]=co*x-si*y;A[k][q]=si*x+co*y}for(let k=0;k<4;k++){const x=A[p][k],y=A[q][k];A[p][k]=co*x-si*y;A[q][k]=si*x+co*y}for(let k=0;k<4;k++){const x=Q[k][p],y=Q[k][q];Q[k][p]=co*x-si*y;Q[k][q]=si*x+co*y}}if(off<1e-14)break}
  let k=0;for(let i=1;i<4;i++)if(A[i][i]>A[k][k])k=i;const[w,x,y,z]=Q.map(r=>r[k]),R=[[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],[2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)]];
  const ap=p=>V.add(R.map(r=>V.dot(r,V.sub(p,cs))),ct);let e=0;S.forEach((p,i)=>e+=V.len(V.sub(ap(p),T[i]))**2);return{R,ap,rms:Math.sqrt(e/n)}}
const src=q=>[q[0],0,q[1]];
function perms(n,ok){const o=[],r=(a,u)=>{if(o.length>800)return;if(a.length===n)return void o.push(a.slice());for(let i=0;i<n;i++)if(!u.has(i)&&ok(a.length,i)){u.add(i);a.push(i);r(a,u);a.pop();u.delete(i)}};r([],new Set);return o}
function assemble(parts){
  const P=parts.filter(p=>p.outline&&p.shape!=='cylinder').map(p=>({p,slots:slotsOf(p),ar:Math.abs(sarea(p.outline))}));if(P.length<5)return null;
  // Seitenwangen: zwei gleiche Teile mit den meisten Schlitzen
  let sd=null;for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const a=P[i],b=P[j];if(a.slots.length<2||a.slots.length!==b.slots.length||Math.abs(a.p.size[0]-b.p.size[0])>2||Math.abs(a.p.size[2]-b.p.size[2])>2)continue;if(!sd||a.slots.length>sd[0].slots.length||a.slots.length===sd[0].slots.length&&a.ar>sd[0].ar)sd=[a,b]}
  if(!sd)return null;const t=med(sd[0].slots.map(s=>s.w)),Ls=med(sd[0].slots.map(s=>s.L));
  const station=S=>{const L=[];for(const s of S.slots.slice().sort((a,b)=>b.L-a.L)){const g=L.find(g=>{const d=V.sub(s.c,g[0].c);return Math.abs(V.dot(s.ax,g[0].ax))>.985&&Math.abs(d[0]*g[0].ax[1]-d[1]*g[0].ax[0])<4&&V.len(d)<Ls*9});g?g.push(s):L.push([s])}return L.map(g=>({g,x:med(g.map(s=>s.c[0]))})).sort((a,b)=>a.x-b.x)};
  const st=sd.map(station),m=st[0].length;if(m<2||m>9||st[1].length!==m)return null;
  const rest=P.filter(q=>!sd.includes(q));for(const q of rest){q.g=edges(q.p);q.n=notches(q.p,t,q.g);if(q.n.length>1){const far=(a,b)=>V.len(V.sub(a.c,b.c));let A=q.n[0],B=q.n[1];for(const a of q.n)for(const b of q.n)if(far(a,b)>far(A,B)){A=a;B=b}let row=V.nrm(V.sub(B.c,A.c));if(Math.abs(row[0])>Math.abs(row[1])?row[0]<0:row[1]<0)row=V.mul(row,-1);q.row=row;q.n.sort((a,b)=>V.dot(a.c,row)-V.dot(b.c,row));
    let up=[-row[1],row[0]];if(V.dot(up,q.n[q.n.length>>1].op)<0)up=V.mul(up,-1);q.up=up;const k=tabs(q.p,q.g,Ls-t*.26,row,V.dot(q.n[0].c,row),V.dot(q.n[q.n.length-1].c,row));for(const s of['l','r'])k[s].sort((a,b)=>V.dot(b,up)-V.dot(a,up));q.t=k}}
  // Rippen: Zapfen auf beiden Seiten. Latten: eine Kerbe je Rippe.
  const ribs=rest.filter(q=>q.t&&q.t.l.length&&q.t.l.length===q.t.r.length);if(ribs.length!==m)return{fail:'Rippen',m,ribs:ribs.length,t,Ls};
  const N=ribs[0].n.length;if(ribs.some(r=>r.n.length!==N))return{fail:'Kerben',N:ribs.map(r=>r.n.length),s:rest.map(r=>r.n.length)};
  const slats=rest.filter(q=>!ribs.includes(q)&&q.n.length===m&&q.row);for(const s of slats)s.n.sort((a,b)=>a.c[0]-b.c[0]);if(!slats.length||slats.length>N||N%2===0)return{fail:'Latten',n:slats.length,N};
  const c0=N>>1,W=q=>[q[0],-q[1],0],pm=perms(m,(j,i)=>ribs[i].t.l.length===st[0][j].g.length);let best=null;
  const mids=slats.filter((s,i)=>!slats.some((q,j)=>j!==i&&Math.abs(q.p.size[0]-s.p.size[0])<.4&&Math.abs(q.p.size[2]-s.p.size[2])<.4));
  for(const M of mids.length?mids:slats)for(const pr of pm){
    const rib=pr.map((ri,j)=>{const r=ribs[ri],n=M.n[j],d=V.nrm(W(V.mul(n.op,-1))),o=W(n.c),c=r.n[c0].c,at=q=>{const v=V.sub(q,c);return V.add(V.add(o,V.mul(d,V.dot(v,r.up))),[0,0,V.dot(v,r.row)])};return{r,at,d,T:r.n.map(x=>at(x.c))}});
    // jede Latte an jeder Kerbe probieren
    const cost=[];slats.forEach((s,a)=>{for(let i=0;i<N;i++){const k=kabsch(s.n.map(x=>src(x.c)),rib.map(r=>r.T[i]));cost.push([k.rms,a,i,k])}});cost.sort((a,b)=>a[0]-b[0]);const ua=new Set,ui=new Set,pl=[];for(const c of cost){if(ua.has(c[1])||ui.has(c[2]))continue;ua.add(c[1]);ui.add(c[2]);pl.push(c)}
    const e=Math.sqrt(pl.reduce((s,c)=>s+c[0]**2,0)/pl.length);if(!best||e<best.e)best={e,rib,pl}}
  if(!best||best.e>4)return{fail:'Passung',e:best?.e};
  const out=[],used=new Set,pose=(q,k,name,group,off=0)=>{const w=q.p.size[0],h=q.p.size[2],nv=k.R.map(r=>r[1]),c=V.add(k.ap([w/2,0,h/2]),V.mul(nv,off)),R=k.R,D=180/Math.PI,rot=[Math.atan2(-R[1][2],R[2][2])*D,Math.asin(Math.max(-1,Math.min(1,R[0][2])))*D,Math.atan2(-R[0][1],R[0][0])*D];used.add(q.p);const T=Math.round(t*2)/2;out.push({...q.p,name,group,shape:'extrude',axis:'y',size:[w,T,h],rot:rot.map(v=>Math.round(v*100)/100),_c:c,_k:k,_q:q})};
  best.pl.sort((a,b)=>a[2]-b[2]).forEach(c=>pose(slats[c[1]],c[3],'Latte '+(c[2]+1),'Latten'));
  best.rib.forEach((r,j)=>{const S=r.r.n.map(x=>src(x.c)),far=[S[0],S[N-1],src(V.add(r.r.n[c0].c,V.mul(r.r.up,-100)))],k=kabsch(far,[r.T[0],r.T[N-1],r.at(V.add(r.r.n[c0].c,V.mul(r.r.up,-100)))]);pose(r.r,k,'Querrippe '+(j+1),'Rippen')});
  const fit=(q,s,side)=>{const A=[],B=[];st[s].forEach((g,j)=>{const r=best.rib[j],d=[r.d[0],-r.d[1]],sl=g.g.slice().sort((a,b)=>V.dot(b.c,d)-V.dot(a.c,d));sl.forEach((x,i)=>{const e=r.r.t[side][i],inw=V.mul(r.r.row,(side==='l'?1:-1)*t/2);A.push(src(x.c));B.push(r.at(V.add(e,inw)))})});return kabsch(A,B)};
  const a=[fit(sd[0],0,'l'),fit(sd[1],1,'r')],b=[fit(sd[1],1,'l'),fit(sd[0],0,'r')],sw=b[0].rms+b[1].rms<a[0].rms+a[1].rms,F=sw?b:a,Q=sw?[sd[1],sd[0]]:sd;if(Math.max(F[0].rms,F[1].rms)>8)return{fail:'Seiten',e:F.map(f=>f.rms)};
  pose(Q[0],F[0],'Seitenwange links','Seiten');pose(Q[1],F[1],'Seitenwange rechts','Seiten');
  // Aufdoppelungen: Teile, deren Kante der Wangenkontur folgt
  const done=[],so=ring(Q[0].p.outline,.3),dense=o=>{const r=[];o.forEach((p,i)=>{const q=o[(i+1)%o.length],l=V.len(V.sub(q,p)),k=Math.max(1,Math.round(l/12));for(let j=0;j<k;j++)r.push(V.add(p,V.mul(V.sub(q,p),j/k)))});return r},SO=dense(so);let dbl=0;
  const near=q=>{let m=1/0,b;for(const s of SO){const d=(s[0]-q[0])**2+(s[1]-q[1])**2;if(d<m){m=d;b=s}}return[Math.sqrt(m),b]};
  for(const q of rest){if(used.has(q.p)||dbl>3||Math.max(q.p.size[0],q.p.size[2])<Q[0].p.size[0]*.5)continue;const R=dense(ring(q.p.outline,.3));let bt=null;
    for(const f of[1,-1]){const ext=(L)=>L.reduce((m,p)=>p[1]*f>m[1]*f?p:m);const tw=done.find(x=>Math.abs(x.w-q.p.size[0])<1&&Math.abs(x.h-q.p.size[2])<1);let T=tw?tw.T.slice():V.sub(ext(so),ext(ring(q.p.outline,.3)));for(let it=tw?99:0;it<60;it++){const pr=R.map(p=>{const z=V.add(p,T),n=near(z);return[n[0],V.sub(n[1],z)]}).filter(x=>x[0]<Math.max(3,40-it*3));if(pr.length<8)break;T=V.add(T,V.mul(pr.reduce((s,x)=>V.add(s,x[1]),[0,0]),1/pr.length))}
      const hit=R.filter(p=>near(V.add(p,T))[0]<6.5).length/R.length;if(!bt||hit>bt[0])bt=[hit,T]}
    if(bt[0]<.38)continue;done.push({w:q.p.size[0],h:q.p.size[2],T:bt[1]});const s=dbl%2,k=F[s],T=bt[1],nz=k.R[2][1]*(s?1:-1)>0?1:-1;dbl++;pose(q,{R:k.R,ap:v=>k.ap([v[0]+T[0],v[1],v[2]+T[1]])},'Aufdoppelung '+(s?'rechts':'links'),'Aufdoppelungen',nz*(Math.round(t*2)/2))}
  // auf den Boden stellen, Übriges daneben legen
  let mn=[1/0,1/0,1/0],mx=[-1/0,-1/0,-1/0];for(const o of out)for(const q of o.outline){const w=V.add(o._k.ap(src(q)),V.sub(o._c,o._k.ap([o.size[0]/2,0,o.size[2]/2])));mn=mn.map((v,i)=>Math.min(v,w[i]));mx=mx.map((v,i)=>Math.max(v,w[i]))}
  const res=out.map(({_c,_k,_q,...o})=>({...o,pos:V.sub(V.sub(_c,mn),V.mul(o.size,.5)).map(v=>Math.round(v*100)/100)}));
  const left=parts.filter(p=>!used.has(p));let z=mx[2]-mn[2]+150;for(const p of left){res.push({...p,group:'Nicht zugeordnet',pos:[0,0,z]});z+=p.size[2]+60}
  return{parts:res,t,err:best.e,side:F.map(f=>f.rms),left:left.length,dbl,missing:N-slats.length}}
const inside=(p,o)=>{let r=false;for(let i=0,j=o.length-1;i<o.length;j=i++)if((o[i][1]>p[1])!==(o[j][1]>p[1])&&p[0]<(o[j][0]-o[i][0])*(p[1]-o[i][1])/(o[j][1]-o[i][1])+o[i][0])r=!r;return r};
const area=o=>Math.abs(o.reduce((s,p,i)=>{const q=o[(i+1)%o.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2);
function layerT(l){const m=/(\d{1,2}(?:[.,]\d)?)\s*mm/i.exec(l)||/(?:^|[_\s-])[dts]?(\d{1,2})$/i.exec(l),v=m&&parseFloat(m[1].replace(',','.'));return v>=3&&v<=80?v:0}
function plates(d,th){const fl=flat(d),{L,rest}=loops(fl.ps||d.prims.filter(p=>!p.anno&&(p.k==='p'||p.k==='c')));for(const l of L){if(!l.r&&l.pts.length>8)l.pts=ring(l.pts,.05);l.a=area(l.pts);l.bb=bbox({pts:l.pts})}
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
  return{parts,rest,skipViews:fl.skip,guess:nT.size>0,holes:parts.reduce((s,p)=>s+p.holes.length,0)}}
/* Küchenplan: Grundriss und Wandansichten mit Ebenen wie Korpus, Türl, Platte werden zu einzelnen Schränken */
function kitchens(d){
  const KO=l=>/korp/i.test(l)&&!/verd/i.test(l),KV=l=>/korp/i.test(l)&&/verd/i.test(l),FR=l=>/t(ü|ue|u)rl|front/i.test(l),PL=l=>/platte/i.test(l)&&!/verd/i.test(l),PV=l=>/platte/i.test(l)&&/verd/i.test(l),BE=l=>/beschl/i.test(l),GE=l=>/sonst|ger[äa]t/i.test(l);
  const V=views(d),seen=new Set,RR=[];V.forEach((v,vi)=>{for(const p of v.ps){if(p.k!=='p'||!p.pts||p.pts.length<4||p.pts.length>6)continue;const b=p.bb,w=b[2]-b[0],h=b[3]-b[1];if(!p.closed&&Math.hypot(p.pts[0][0]-p.pts[p.pts.length-1][0],p.pts[0][1]-p.pts[p.pts.length-1][1])>1)continue;if(w<8||h<8||p.pts.some(q=>Math.min(Math.abs(q[0]-b[0]),Math.abs(q[0]-b[2]))>1||Math.min(Math.abs(q[1]-b[1]),Math.abs(q[1]-b[3]))>1))continue;const k=p.layer+b.map(Math.round);if(seen.has(k))continue;seen.add(k);RR.push({v:vi,l:p.layer,b})}});
  if(RR.filter(r=>KO(r.l)).length<3||RR.filter(r=>FR(r.l)).length<2)return null;
  const T=d.prims.filter(p=>p.k==='t').map(p=>({s:p.s.trim(),p:p.p})),near=(a,b,e=6)=>Math.abs(a-b)<=e,ov=(a0,a1,b0,b1)=>Math.min(a1,b1)-Math.max(a0,b0),out=[],usedEl=new Set;
  const W=r=>r.b[2]-r.b[0],H=r=>r.b[3]-r.b[1],plans=[],elevs=[];
  V.forEach((v,i)=>{const F=RR.filter(r=>r.v===i&&FR(r.l)),thin=F.filter(r=>Math.min(W(r),H(r))<=26&&Math.max(W(r),H(r))>=150),big=F.filter(r=>Math.min(W(r),H(r))>100);if(thin.length>=2&&thin.length>=big.length)plans.push({i,F:thin});else if(big.length>=2)elevs.push({i,F:big})});
  if(!plans.length)return null;
  let std=null;const col=s=>/eiche|oak/i.test(s)?['#c79a63','holz']:/nuss/i.test(s)?['#6e472c','holz']:/wei(ß|ss)/i.test(s)?['#f6f6f3','lack']:/schwarz/i.test(s)?['#18191b','lack']:/anthr/i.test(s)?['#383e42','lack']:/grau/i.test(s)?['#c6c9ca','lack']:/fenix/i.test(s)?['#cbbfac','lack']:null;
  const mats=new Set;
  for(const P of plans){const K=RR.filter(r=>r.v===P.i&&KO(r.l)&&Math.min(W(r),H(r))>150);
    // Fronten im Grundriss: Richtung und Tiefe über den angrenzenden Korpus
    const Fs=P.F.map(r=>{const hz=W(r)>H(r),A=hz?0:1,B=1-A,a0=r.b[A],a1=r.b[A+2],p0=r.b[B],p1=r.b[B+2];let best=null;for(const k of K){if(ov(a0,a1,k.b[A],k.b[A+2])<(a1-a0)*.7)continue;if(near(k.b[B],p1))best={sg:-1,qf:-p1,D:k.b[B+2]-k.b[B]+20,k};else if(near(k.b[B+2],p0))best={sg:1,qf:p0,D:k.b[B+2]-k.b[B]+20,k}}return{A,B,a0,a1,p0,p1,...(best||{})}});
    for(const f of Fs)if(!f.k){const m=Fs.find(g=>g.k&&g.A===f.A&&near(g.p0,f.p0,3));if(m)Object.assign(f,{sg:m.sg,qf:m.qf,D:m.D})}
    const units=[],info={el:0,std:false};
    // Zeile = Fronten in einer Flucht mit gleicher Richtung
    const rows=[];for(const f of Fs.filter(f=>f.sg)){const r=rows.find(r=>r.A===f.A&&r.sg===f.sg&&near(r.qf,f.qf,8));r?r.f.push(f):rows.push({A:f.A,B:f.B,sg:f.sg,qf:f.qf,f:[f]})}
    // ein Schrank: Bereich a0..a1 entlang der Zeile, Höhe y0..y1, Vorderkante q, Tiefe D
    const mk=(r,name,a0,a1,y0,y1,q,D)=>{const n=r.A===0?[0,r.sg]:[r.sg,0],th=Math.atan2(n[0],-n[1]),aw=r.A===0?[1,0]:[0,-1],s=aw[0]*Math.cos(th)-aw[1]*Math.sin(th)>0?1:-1,u={name,r:Math.round(th*180/Math.PI+360)%360,y:y0,w:a1-a0,h:y1-y0,d:D,parts:[]},am=(a0+a1)/2,qm=(q-D/2)*r.sg;u.px=r.A===0?am:qm;u.py=r.A===0?qm:am;
      u.lx=(b0,b1)=>s>0?b0-a0:a1-b1;u.add=(nm,g,x,y,z,w,h,dd,c='#f1efea',m='lack')=>u.parts.push({id:nm,name:nm,group:g,shape:'box',size:[w,h,dd].map(r1),pos:[x,y,z].map(r1),color:c,material:m});units.push(u);return u};
    const body=(u,y,w,h,D)=>{u.add('Seite links','Korpus',0,y,0,19,h,D);u.add('Seite rechts','Korpus',w-19,y,0,19,h,D);u.add('Boden','Korpus',19,y,0,w-38,19,D);u.add('Deckel','Korpus',19,y+h-19,0,w-38,19,D);u.add('Rückwand','Korpus',19,y+19,0,w-38,h-38,8)};
    const txt=(b,m=0)=>T.filter(t=>t.p[0]>b[0]-m&&t.p[0]<b[2]+m&&t.p[1]>b[1]-m&&t.p[1]<b[3]+m).map(t=>t.s),what=L=>/back|ofen/i.test(L)?'Backofenschrank':/kühl/i.test(L)?'Kühlschrank':/gs|geschirr/i.test(L)?'Geschirrspüler':/spüle/i.test(L)?'Spülenschrank':/lade/i.test(L)?'Ladenschrank':/müll/i.test(L)?'Müllschrank':/offen/i.test(L)?'Offenes Regal':'',cm=w=>String(Math.round(w/10));
    const wall=[],flat=[];
    for(const r of rows){let E=null;for(const e of elevs)for(const A of[0,1]){if(A!==r.A)continue;const hit=r.f.filter(f=>e.F.some(q=>near(q.b[A],f.a0,8)&&near(q.b[A+2],f.a1,8))).length;if(hit>=Math.max(2,r.f.length*.5)&&(!E||hit>E.hit))E={e,hit}}
      r.D=med(r.f.map(f=>f.D));if(!E)continue;r.el=E.e;info.el++;usedEl.add(E.e.i);const A=r.A,B=r.B,ev=V[E.e.i].bb,up=(ev[B]+ev[B+2])/2>(V[P.i].bb[B]+V[P.i].bb[B+2])/2?1:-1; // Ansicht ist vom Grundriss weggeklappt
      const Q=RR.filter(q=>q.v===E.e.i).map(q=>({...q,a0:q.b[A],a1:q.b[A+2],y0:up>0?q.b[B]:-q.b[B+2],y1:up>0?q.b[B+2]:-q.b[B]})),ko=Q.filter(q=>KO(q.l)&&q.a1-q.a0>=40&&q.y1-q.y0>=40),fl=Math.min(...ko.map(q=>q.y0)),ro=q=>[q.y0-fl,q.y1-fl],qb=Math.min(...r.f.map(f=>r.qf-f.D));
      const fr=Q.filter(q=>FR(q.l)&&q.a1-q.a0>100&&q.y1-q.y0>60),cabs=ko.filter(q=>q.a1-q.a0>=150&&q.y1-q.y0>=250),used=new Set,dep=(a0,a1,y0)=>{if(y0>1000)return{q:qb+350,D:350,hi:1};const f=r.f.find(f=>ov(a0,a1,f.a0,f.a1)>(f.a1-f.a0)*.7);return{q:r.qf,D:f?f.D:r.D}};
      const lab=b=>txt(b).map(t=>{const c=col(t);c&&mats.add(t);return c}).find(Boolean),front=(u,q,f,D)=>{const s=lab(f.b)||lab(q.b);u.add('Front','Fronten',u.lx(f.a0,f.a1),f.y0-q.y0,D,f.a1-f.a0,f.y1-f.y0,19,...(s||['?','lack']));used.add(f)};
      for(const q of cabs){const[y0,y1]=ro(q),g=dep(q.a0,q.a1,y0),w=q.a1-q.a0,my=fr.filter(f=>ov(q.a0,q.a1,f.a0,f.a1)>(f.a1-f.a0)*.7&&ov(q.y0,q.y1,f.y0,f.y1)>(f.y1-f.y0)*.7&&!used.has(f)),pf=r.f.find(f=>near(f.a0,q.a0,8)),L=txt(q.b).join(' ')+' '+(!g.hi&&pf?.k?txt(pf.k.b).join(' '):''),t=what(L),u=mk(r,(t||(g.hi?'Oberschrank':y1>1500?'Hochschrank':'Unterschrank'))+' '+cm(w),q.a0,q.a1,y0,y1,g.q,g.D);
        body(u,0,w,y1-y0,g.D);for(const s of Q.filter(s=>KV(s.l)&&s.y1-s.y0<30&&s.a0>=q.a0-2&&s.a1<=q.a1+2&&s.y0>=q.y0&&s.y1<=q.y1))u.add('Fachboden','Fachböden',u.lx(s.a0,s.a1),s.y0-q.y0,10,s.a1-s.a0,s.y1-s.y0,g.D-40);for(const f of my)front(u,q,f,g.D);
        const ge=Q.filter(s=>GE(s.l)&&s.a1-s.a0>450&&s.y1-s.y0>300&&s.a0>=q.a0-5&&s.a1<=q.a1+5&&s.y0>=q.y0-5&&s.y1<=q.y1+5).sort((a,b)=>(b.a1-b.a0)*(b.y1-b.y0)-(a.a1-a.a0)*(a.y1-a.y0))[0];if(!ge&&/Backofen/.test(t)&&my.length){const e=my.map(f=>[f.y0,f.y1]).sort((a,b)=>a[0]-b[0]);let g=[0,0];for(let i=0;i+1<e.length;i++)if(e[i+1][0]-e[i][1]>g[1]-g[0])g=[e[i][1],e[i+1][0]];if(g[1]-g[0]>330)u.add('Backrohr','Geräte',2,g[0]-q.y0+2,g.D||dep(q.a0,q.a1,y0).D,w-4,g[1]-g[0]-4,20,'#18191b','lack')}
        if(ge)u.add('Gerät','Geräte',u.lx(ge.a0,ge.a1),ge.y0-q.y0,g.D,ge.a1-ge.a0,ge.y1-ge.y0,20,'#18191b','lack')}
      for(const f of fr)if(!used.has(f)){const pf=r.f.find(p=>near(p.a0,f.a0,8)),[y0,y1]=ro(f);if(!pf)continue;const L=T.filter(t=>t.p[A]>f.a0&&t.p[A]<f.a1&&t.p[B]*r.sg<r.qf&&t.p[B]*r.sg>r.qf-r.D).map(t=>t.s).join(' ')+' '+txt(f.b).join(' '),t=what(L),D=r.D,w=f.a1-f.a0,u=mk(r,(t||'Front')+' '+cm(w),f.a0,f.a1,y0,y1,r.qf,D);u.add('Gerät','Korpus',5,0,20,w-10,y1-y0-5,D-22,'#c3c6c9','metall');front(u,f,f,D)}
      for(const q of ko.filter(q=>!cabs.includes(q))){const[y0,y1]=ro(q),w=q.a1-q.a0,h=y1-y0,so=y0<20&&h<220,hi=y0>1000;if(w<150&&h<150)continue;const c=!so&&!cabs.some(k=>ov(k.a0,k.a1,q.a0,q.a1)>20&&y0<k.y0-fl&&0),u=mk(r,so?'Sockel':'Blende',q.a0,q.a1,y0,y1,so?r.qf-45:r.qf,19);u.add(so?'Sockel':'Blende',so?'Sockel':'Blenden',0,0,0,w,h,19,so?'#2b2c2e':'?','lack')}
      const base=cabs.map(ro).filter(y=>y[0]<250&&y[1]<1100)[0];
      for(const q of Q.filter(q=>PL(q.l)&&q.a1-q.a0>300&&q.y1-q.y0<=90)){const[y0,y1]=ro(q),pp=RR.find(p=>p.v===P.i&&(PV(p.l)||PL(p.l))&&near(p.b[A],q.a0,40)&&near(p.b[A+2],q.a1,40)&&p.b[B+2]-p.b[B]>300),q0=pp?Math.min(pp.b[B]*r.sg,pp.b[B+2]*r.sg):qb,q1=pp?Math.max(pp.b[B]*r.sg,pp.b[B+2]*r.sg):r.qf+40,u=mk(r,'Arbeitsplatte '+cm(q.a1-q.a0),q.a0,q.a1,y0,y1,q1,q1-q0);u.add('Arbeitsplatte','Arbeitsplatte',0,0,0,q.a1-q.a0,y1-y0,q1-q0,'#8b8a86','stein');flat.push({a0:q.a0,a1:q.a1,q0,q1,y:y1,r});if(base)std??={s:base[0],k:base[1]-base[0],t:y1-y0}}
      if(base)std??={s:base[0],k:base[1]-base[0],t:20};P.std??=base&&{s:base[0],k:base[1]-base[0],t:20};if(P.std&&flat.length)P.std.t=std?.t||20}
    // Zeilen ohne Ansicht, z. B. die Kochinsel: Höhen von der Wandzeile übernehmen
    const S=P.std||std||{s:120,k:795,t:20},usedK=new Set(rows.flatMap(r=>r.f.map(f=>f.k)));
    const low=(r,f,name,L,noF)=>{const a0=f.a0-2,a1=f.a1+2,w=a1-a0,u=mk(r,name,a0,a1,0,S.s+S.k,r.qf,f.D);info.std=true;u.add('Sockel','Sockel',0,0,f.D-64,w,S.s,19,'#2b2c2e');body(u,S.s,w,S.k,f.D);if(noF)u.add('Fachboden','Fachböden',19,S.s+S.k/2,10,w-38,19,f.D-20);else{const n=/lade/i.test(L)?(+(/(\d)\s*x/i.exec(L)||[])[1]||3):1,hh=S.k-4;let y=S.s+2;const pr=n===3?[.41,.335,.255]:Array(n).fill(1/n);for(const p of pr){u.add(n>1?'Ladenfront':'Front','Fronten',2,y,f.D,w-4,hh*p-(n>1?4:0),19,'?','lack');y+=hh*p}}};
    for(const r of rows)if(!r.el)for(const f of r.f){const L=f.k?txt(f.k.b).join(' '):'',t=what(L);low(r,f,(t||'Unterschrank')+' '+cm(f.a1-f.a0+4),L)}
    for(const k of K){if(usedK.has(k)||W(k)<250||H(k)<250)continue;if(K.some(o=>o!==k&&usedK.has(o)&&ov(o.b[0],o.b[2],k.b[0],k.b[2])>30&&ov(o.b[1],o.b[3],k.b[1],k.b[3])>30))continue;const r=rows.filter(r=>!r.el).find(r=>{const q=[k.b[r.B]*r.sg,k.b[r.B+2]*r.sg];return near(Math.max(...q),r.qf,30)});if(r)low(r,{a0:k.b[r.A]+2-19,a1:k.b[r.A+2]-2+(0),D:k.b[r.B+2]-k.b[r.B]+20},'Offenes Regal '+cm(k.b[r.A+2]-k.b[r.A]),'',true)}
    for(const f of Fs)if(!f.sg){if(rows.some(r=>r.el&&ov(f.a0,f.a1,Math.min(...r.f.map(x=>x.a0)),Math.max(...r.f.map(x=>x.a1)))>100&&f.A===r.A&&Math.abs(f.p0*r.sg-r.qf)<60))continue;const r={A:f.A,B:f.B,sg:1},u=mk(r,'Wange '+cm(f.a1-f.a0),f.a0,f.a1,0,S.s+S.k,f.p1,f.p1-f.p0);u.add('Wange','Fronten',0,0,0,f.a1-f.a0,S.s+S.k,f.p1-f.p0,'?','lack')}
    const pr={A:0,B:1,sg:-1};for(const q of RR.filter(q=>q.v===P.i&&PL(q.l)&&W(q)>600&&H(q)>400)){if(flat.some(f=>ov(f.a0,f.a1,q.b[f.r.A],q.b[f.r.A+2])>200&&ov(f.q0,f.q1,...[q.b[f.r.B]*f.r.sg,q.b[f.r.B+2]*f.r.sg].sort((a,b)=>a-b))>200))continue;if(RR.some(o=>o!==q&&o.v===P.i&&PL(o.l)&&o.b[0]<=q.b[0]&&o.b[1]<=q.b[1]&&o.b[2]>=q.b[2]&&o.b[3]>=q.b[3]))continue;if(!units.some(u=>u.px>q.b[0]&&u.px<q.b[2]&&u.py>q.b[1]&&u.py<q.b[3]))continue;const u=mk(pr,'Arbeitsplatte '+cm(Math.max(W(q),H(q))),q.b[0],q.b[2],S.s+S.k,S.s+S.k+S.t,-q.b[1],H(q));u.add('Arbeitsplatte','Arbeitsplatte',0,0,0,W(q),S.t,H(q),'#8b8a86','stein');flat.push({a0:q.b[0],a1:q.b[2],q0:-q.b[3],q1:-q.b[1],y:S.s+S.k+S.t,r:pr})}
    // Kochfeld und Spüle liegen auf der Platte
    const top=[];for(const q of RR.filter(q=>q.v===P.i&&(BE(q.l)||PL(q.l))&&Math.min(W(q),H(q))>330&&Math.max(W(q),H(q))<1000).sort((a,b)=>W(b)*H(b)-W(a)*H(a))){const f=flat.find(f=>ov(f.a0,f.a1,q.b[f.r.A],q.b[f.r.A+2])>300&&ov(f.q0,f.q1,...[q.b[f.r.B]*f.r.sg,q.b[f.r.B+2]*f.r.sg].sort((a,b)=>a-b))>300);if(!f||f.a1-f.a0-(q.b[f.r.A+2]-q.b[f.r.A])<60||top.some(o=>ov(o[0],o[2],q.b[0],q.b[2])>50&&ov(o[1],o[3],q.b[1],q.b[3])>50))continue;top.push(q.b);const sp=/spüle|müll/i.test(txt(q.b,120).join(' ')),u=mk(pr,sp?'Spüle':'Kochfeld',q.b[0],q.b[2],f.y,f.y+5,-q.b[1],H(q));u.add(sp?'Spüle':'Kochfeld','Geräte',0,0,0,W(q),5,H(q),sp?'#c3c6c9':'#18191b',sp?'metall':'lack')}
    if(units.length<3)continue;const main=mats.size&&[...mats].map(col).find(c=>c[1]==='lack')||['#d8d2c6','lack'];for(const u of units)for(const p of u.parts)if(p.color==='?'){p.color=main[0];p.material=main[1]}
    const X=[1/0,-1/0],Z=[1/0,-1/0];for(const u of units){const s=u.r%180?[u.d,u.w]:[u.w,u.d];X[0]=Math.min(X[0],u.px-s[0]/2);X[1]=Math.max(X[1],u.px+s[0]/2);Z[0]=Math.min(Z[0],-u.py-s[1]/2);Z[1]=Math.max(Z[1],-u.py+s[1]/2)}
    const back=a=>units.some(u=>u.r===a&&u.h>1500),L=back(90)?0:900,B0=back(0)?0:900,Rm=back(270)?0:900,ox=X[0]-L,oz=Z[0]-B0;
    out.push({units:units.map(u=>({name:u.name,x:r1(u.px-ox),z:r1(-u.py-oz),y:r1(u.y),r:u.r,w:u.w,d:u.d,parts:u.parts})),room:{w:Math.ceil((X[1]-X[0]+L+Rm)/10)*10,d:Math.ceil((Z[1]-Z[0]+B0+1000)/10)*10},...info})}
  if(!out.length)return null;return{list:out,mats:[...mats]}}
/* Schränke als ein Gesamtmodell in Weltlage */
function flatten(k){const n={};return k.units.flatMap(u=>{n[u.name]=(n[u.name]||0)+1;const g=u.name+(k.units.filter(o=>o.name===u.name).length>1?` (${n[u.name]})`:''),c=Math.round(Math.cos(u.r*Math.PI/180)),s=Math.round(Math.sin(u.r*Math.PI/180));return u.parts.map(p=>{const lx=p.pos[0]+p.size[0]/2-u.w/2,lz=p.pos[2]+p.size[2]/2-u.d/2,x=u.x+lx*c+lz*s,z=u.z-lx*s+lz*c,z90=u.r%180!==0,S=z90?[p.size[2],p.size[1],p.size[0]]:p.size;return{...p,group:g,size:S,pos:[r1(x-S[0]/2),r1(u.y+p.pos[1]),r1(z-S[2]/2)]}})})}
function build(d,mode,th){ // mode: 'auto' | 'views' | 'plates' (flach) | 'join' (Steckmöbel)
  if(mode==='auto'){let k=null;try{k=kitchens(d)}catch(e){}if(k)return{kind:'kitchen',...k,parts:flatten(k.list[0])}}
  let v=null;if(mode==='auto'||mode==='views'){const V=views(d),A=assign(V);if(A){const K=solids(A);if(K.length)v={kind:'views',parts:label(K),views:[A.F&&'Vorderansicht',A.S&&'Seitenansicht',A.T&&'Draufsicht'].filter(Boolean),overall:[A.F.w,A.F.h,A.T?.h||A.S?.w].map(Math.round)}}
    if(mode==='views')return v||{kind:'views',parts:[],views:[]}}
  const p=plates(d,th);
  if(mode!=='plates'){let j=null;try{j=assemble(p.parts)}catch(e){j={fail:String(e)}}if(j?.parts)return{kind:'join',...p,...j,flatParts:p.parts};if(mode==='join')return{kind:'plates',...p,joinFail:j||{fail:'keine'}};p.joinFail=j}
  if(v&&(v.parts.length>=4||!p.parts.length))return v;return{kind:'plates',...p}}
function dump(d,cap=70000){const V=views(d),A=assign(V)||{},o=[];V.forEach((v,i)=>{const n=v===A.F?'vermutlich Vorderansicht':v.bb===A.T?.bb?'vermutlich Draufsicht':v.bb===A.S?.bb?'vermutlich Seitenansicht':'Ansicht oder Detail',[x,y]=v.bb,q=a=>r1(a[0]-x)+','+r1(a[1]-y);o.push(`## Bereich ${i+1} (${n}), ${r1(v.w)} x ${r1(v.h)} mm, Lage im Blatt ${r1(x)},${r1(y)}, Koordinaten ab linker unterer Ecke`);
    const seen=new Set;for(const p of v.ps){const s=(p.k==='c'?`Kreis ${q(p.c)} r${r1(p.r)}`:p.pts.length===2?`L ${q(p.pts[0])} ${q(p.pts[1])}`:`${p.closed?'Kontur':'Zug'} ${(p.pts.length>40?p.pts.filter((_,i)=>i%3===0):p.pts).map(q).join(' ')}`)+(p.hid?' verdeckt':'')+(p.layer!=='0'?' @'+p.layer:'');if(!seen.has(s)){seen.add(s);o.push(s)}}});
  const D=d.prims.filter(p=>p.k==='d'&&p.s),X=d.prims.filter(p=>p.k==='t'&&!D.some(e=>Math.hypot(e.p[0]-p.p[0],e.p[1]-p.p[1])<p.h*4&&e.s===p.s));if(D.length)o.push('## Bemaßungen (Maßtext, wie gezeichnet; Lage im Blatt)',...D.slice(0,400).map(e=>`${e.s} @${r1(e.p[0])},${r1(e.p[1])}`));if(X.length)o.push('## Texte',...X.slice(0,300).map(e=>`${e.s.slice(0,120)} @${r1(e.p[0])},${r1(e.p[1])}`));
  const s=o.join('\n');return s.length>cap?s.slice(0,cap)+'\n(gekürzt)':s}
return{kitchens,flatten,decode,parse,assemble,plates,scaled,render,build,dump,views,assign}})();
if(typeof module!=='undefined')module.exports=DXF;
