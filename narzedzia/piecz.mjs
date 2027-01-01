// Przygotowuje modele ludzi dla gry z plików MakeHuman (CC0): node piecz.mjs <wynik.bin> <wynik.json>
import {readFileSync,writeFileSync} from 'fs';import {B,RIG,WAG,cialo,staw,obj} from './mh.mjs';
const {hypot,sin,cos,acos,min,max,abs,PI}=Math;
// szkielet gry (m, wzrost 1,85); te same liczby są w postac.js
export const S={biodra:.95,bark:[.2,.546],lok:.286,reka:.274,noga:[.108,-.005],udo:.4,goleń:.475,kostka:.076,szyja:.68,katBark:.736,katLok:.77,katNoga:.122,katUdo:-.04,katKol:.075};
const sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nr=(a)=>mul(a,1/hypot(...a));
const os=(k,t)=>{const[x,y,z]=nr(k),c=cos(t),s=sin(t),C=1-c;return[[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]]},mv=(M,v)=>M.map(r=>dot(r,v)),mm=(A,C)=>A.map(r=>[0,1,2].map(j=>r[0]*C[0][j]+r[1]*C[1][j]+r[2]*C[2][j])),I=[[1,0,0],[0,1,0],[0,0,1]];
const zDo=(a,b)=>{a=nr(a);b=nr(b);const k=cr(a,b),s=hypot(...k);return s<1e-7?I:os(k,Math.atan2(s,dot(a,b)))};
const X=(t)=>os([1,0,0],t),Z=(t)=>os([0,0,1],t);
const KOSCI=['cialo','tulow','glowa','ramieP','lokiecP','nogaP','kolanoP','stopaP','ramieL','lokiecL','nogaL','kolanoL','stopaL'],nrK=Object.fromEntries(KOSCI.map((k,i)=>[k,i]));
const dokad=(b)=>{const s=b.endsWith('.R')?'P':'L',n=b.replace(/\.[LR]$/,'');if(/^(root|pelvis|spine05)/.test(n))return[['cialo',1]];if(/^(spine|breast|clavicle)/.test(n))return[['tulow',1]];if(n==='shoulder01')return[['tulow',.6],['ramie'+s,.4]];if(/^upperarm/.test(n))return[['ramie'+s,1]];if(/^(lowerarm|wrist|metacarpal|finger)/.test(n))return[['lokiec'+s,1]];if(/^upperleg/.test(n))return[['noga'+s,1]];if(/^lowerleg/.test(n))return[['kolano'+s,1]];if(/^(foot|toe)/.test(n))return[['stopa'+s,1]];if(n==='neck01')return[['tulow',.75],['glowa',.25]];if(n==='neck02')return[['tulow',.4],['glowa',.6]];return[['glowa',1]]};
const N=B.v.length/3,wagi=Array.from({length:N},()=>new Float64Array(KOSCI.length));
for(const b in WAG)for(const[i,w]of WAG[b])for(const[k,u]of dokad(b))wagi[i][nrK[k]]+=w*u;
const wagiMH=Array.from({length:N},()=>[]);for(const b in WAG)for(const[i,w]of WAG[b])wagiMH[i].push([b,w]);
for(const w of wagi){const c=w.reduce((a,b)=>a+b,0);if(c)for(let k=0;k<w.length;k++)w[k]/=c}
const KSZ=JSON.parse(readFileSync('ksztalty.json'));
function ksztalt(o){
  const v=cialo(o);let a=1e9,b=-1e9;for(let i=0;i<13380;i++){a=min(a,v[i*3+1]);b=max(b,v[i*3+1])}const s=1.85/(b-a);for(let i=0;i<N;i++){v[i*3]*=s;v[i*3+1]=(v[i*3+1]-a)*s;v[i*3+2]=v[i*3+2]*s-.015}
  const J=(n,h='head')=>staw(v,RIG.bones[n][h]),P=(i)=>[v[i*3],v[i*3+1],v[i*3+2]],info={};
  // 1. pięść: palce zginają się wokół osi równoległej do rękojeści
  for(const q of['L','R']){const zn=J('wrist.'+q),p2=J('finger2-1.'+q),p5=J('finger5-1.'+q),osP=nr(sub(p2,p5)),dl=nr(sub(mul(add(J('finger3-1.'+q),J('finger4-1.'+q)),.5),zn)),zgiecie=sub(J('finger3-3.'+q,'tail'),J('finger3-1.'+q)),dlon=nr(cr(osP,dl)),w=mul(dlon,Math.sign(dot(dlon,zgiecie))); // w: w stronę wnętrza dłoni
    const M={};const zegnij=(n,katy,osie)=>{let R=I,t=[0,0,0];katy.forEach((k,j)=>{const b=`finger${n}-${j+1}.${q}`,c=J(b),osz=osie(j,R,b),Q=os(osz,k),c2=add(mv(R,c),t);t=add(mv(Q,sub(t,c2)),c2);R=mm(Q,R);M[b]=[R,t]})};
    const znak=dot(cr(osP,dl),w)>0?1:-1;
    for(const[n,k]of[[2,[1.0,1.55,.85]],[3,[1.1,1.6,.9]],[4,[1.15,1.6,.9]],[5,[1.2,1.55,.85]]])zegnij(n,k,()=>mul(osP,znak));
    // kciuk: najpierw w stronę wnętrza dłoni, potem zgięcie na palce
    const d1=nr(sub(J(`finger1-2.${q}`),J(`finger1-1.${q}`)));zegnij(1,[.75,.5,.75],(j)=>j===0?nr(cr(d1,nr(add(mul(w,1),mul(osP,-.25))))):nr(cr(d1,nr(add(mul(w,.35),add(mul(dl,.15),mul(osP,-.75)))))));
    const st=Float64Array.from(v),prz=(i)=>{let r=[0,0,0],c=0;for(const[b,u]of wagiMH[i])if(M[b]){const[R,t]=M[b];r=add(r,mul(add(mv(R,[st[i*3],st[i*3+1],st[i*3+2]]),t),u));c+=u}if(c){r=add(r,mul([st[i*3],st[i*3+1],st[i*3+2]],1-c));v[i*3]=r[0];v[i*3+1]=r[1];v[i*3+2]=r[2]}};for(let i=0;i<13380;i++)prz(i);
    info[q]={osP,dl,w};
  }
  // 2. dopasowanie do stawów gry: każda kość dostaje przesunięcie, obrót i wydłużenie
  const T=KOSCI.map(()=>null),afin=(z,na,R,sk=[1,1,1])=>(p)=>add(na,mv(R,sub(p,z).map((x,i)=>x*sk[i]))),wzdluz=(k,f)=>{k=nr(k);return(p)=>add(p,mul(k,dot(p,k)*(f-1)))};
  const seg=(z1,z2,n1,n2)=>{const R=zDo(sub(z2,z1),sub(n2,n1)),W=wzdluz(sub(z2,z1),hypot(...sub(n2,n1))/hypot(...sub(z2,z1)));const f=(p)=>add(n1,mv(R,W(sub(p,z1))));f.R=R;return f};
  const sr=(a,b,k=.5)=>add(mul(a,1-k),mul(b,k)),yB=S.biodra;
  const hip=sr(J('upperleg01.L'),J('upperleg02.L')),bar=sr(J('shoulder01.L'),J('upperarm01.L'),.85),ky=(S.bark[1]+.005)/(bar[1]-hip[1]);
  T[0]=T[1]=(p)=>[p[0],yB+S.noga[1]+(p[1]-hip[1])*ky,p[2]];const szy=J('neck02.L'in RIG.bones?'neck02.L':'neck02'),sz2=T[1](szy);info.szyja=sz2;T[2]=(p)=>add(sz2,sub(p,szy));
  for(const[q,s,z]of[['L','L',1],['P','R',-1]]){
    const n1=[z*S.noga[0],yB+S.noga[1],0],Ru=mm(X(S.katUdo),Z(z*S.katNoga)),n2=add(n1,mv(Ru,[0,-S.udo,0])),Rg=mm(Ru,X(S.katKol)),n3=add(n2,mv(Rg,[0,-S.goleń,0]));
    const h=sr(J('upperleg01.'+s),J('upperleg02.'+s)),k=J('lowerleg01.'+s),f=J('foot.'+s);T[nrK['noga'+q]]=seg(h,k,n1,n2);T[nrK['kolano'+q]]=seg(k,f,n2,n3);const kF=S.kostka/f[1];T[nrK['stopa'+q]]=(p)=>[n3[0]+p[0]-f[0],n3[1]-S.kostka+p[1]*kF,n3[2]+p[2]-f[2]];
    const b1=[z*S.bark[0],yB+S.bark[1],0],Rr=Z(z*S.katBark),b2=add(b1,mv(Rr,[0,-S.lok,0])),Rl=mm(Rr,X(-S.katLok)),b3=add(b2,mv(Rl,[0,-S.reka,0])),bs=sr(J('shoulder01.'+s),J('upperarm01.'+s),.85),e=J('lowerarm01.'+s),w=J('wrist.'+s);
    T[nrK['ramie'+q]]=seg(bs,e,b1,b2);const g=seg(e,w,b2,b3),oP=mv(g.R,info[s].osP),cel=mv(Rl,[0,0,1]),d=nr(sub(b3,b2)),rzut=(x)=>nr(sub(x,mul(d,dot(x,d)))),skr=Math.atan2(dot(cr(rzut(oP),rzut(cel)),d),dot(rzut(oP),rzut(cel)));
    // skręt przedramienia narasta od łokcia do nadgarstka, potem pięść ustawia się osią na rękojeść
    const zg=zDo(mv(os(d,skr),oP),cel);info['skret'+s]=skr;
    T[nrK['lokiec'+q]]=(p)=>{const r=g(p),t=dot(sub(r,b2),d)/S.reka,u=max(0,min(1,t)),c=add(b2,mul(d,dot(sub(r,b2),d)));let x=add(c,mv(os(d,skr*u),sub(r,c)));const u2=max(0,min(1,(t-.9)/.25));if(u2>0){const y=add(b3,mv(zg,sub(x,b3)));x=add(mul(x,1-u2),mul(y,u2))}return x};
    info['Rl'+q]=Rl;info['b2'+q]=b2;
  }
  const w2=new Float64Array(N*3);for(let i=0;i<N;i++){const p=P(i);let r=[0,0,0];for(let k=0;k<KOSCI.length;k++)if(wagi[i][k])r=add(r,mul(T[k](p),wagi[i][k]));w2.set(r,i*3)}
  // środek chwytu względem łokcia: środek zwiniętych palców 2-4
  for(const q of['L','P']){const s=q==='L'?'L':'R',l=[0,0,0];let n=0;for(const f of[2,3,4])for(const c of[1,2,3])for(const[i,w]of WAG[`finger${f}-${c}.${s}`])if(w>.5){n++;for(let k=0;k<3;k++)l[k]+=w2[i*3+k]}const c=sub(mul(l,1/n),info['b2'+q]),Rt=info['Rl'+q];info['chwyt'+q]=[0,1,2].map(j=>+(c[0]*Rt[0][j]+c[1]*Rt[1][j]+c[2]*Rt[2][j]).toFixed(4))}
  return{v:w2,surowe:v,glowa:T[2],info}}
// ---------- siatki ----------
const gest=(f)=>f.slice(); // czworokąty [v,vt]
function podziel(cz){ // jeden krok Catmulla-Clarka: wzory nowych punktów
  const wz=[],stary=new Map,kraw=new Map,wsp=(l)=>{const m=new Map;for(const[s,w]of l)for(const[i,u]of s)m.set(i,(m.get(i)??0)+u*w);return[...m]},doW=new Map,doK=new Map;
  const F=cz.map(f=>wsp(f.map(([i])=>[[[i,1]],1/f.length])));cz.forEach((f,n)=>f.forEach(([a],j)=>{const b=f[(j+1)%f.length][0],k=min(a,b)+'_'+max(a,b);(kraw.get(k)??kraw.set(k,{a,b,f:[]}).get(k)).f.push(n);(doW.get(a)??doW.set(a,[]).get(a)).push(n)}));
  for(const[k,e]of kraw){for(const q of[e.a,e.b])(doK.get(q)??doK.set(q,[]).get(q)).push(e);const sr=[[[[e.a,1]],.5],[[[e.b,1]],.5]];e.nr=wz.length;wz.push(e.f.length<2?wsp(sr):wsp([[[[e.a,1]],.25],[[[e.b,1]],.25],[F[e.f[0]],.25],[F[e.f[1]],.25]]))}
  for(const[i,fl]of doW){const ek=doK.get(i),br=ek.filter(e=>e.f.length<2);stary.set(i,wz.length);if(br.length){wz.push(wsp([[[[i,1]],.75],...br.map(e=>[[[e.a===i?e.b:e.a,1]],.125])]))}else{const n=fl.length;wz.push(wsp([[[[i,1]],(n-3)/n+ 1/n],...fl.map(f=>[F[f],1/(n*n)]),...ek.map(e=>[[[e.a===i?e.b:e.a,1]],1/(n*n)])]))}}
  const sF=F.map(w=>{wz.push(w);return wz.length-1}),nowe=[];cz.forEach((f,n)=>f.forEach(([a],j)=>{const E=(x,y)=>kraw.get(min(x,y)+'_'+max(x,y)).nr,p=f[(j+f.length-1)%f.length][0],d=f[(j+1)%f.length][0];nowe.push([stary.get(a),E(a,d),sF[n],E(p,a)])}));return{wz,cz:nowe}}
const tr=(cz)=>cz.flatMap(f=>f.length===4?[f[0],f[1],f[2],f[0],f[2],f[3]]:[f[0],f[1],f[2]]);
const bloki=[];let gdzie=0;const wpisz=(t)=>{const b=Buffer.from(t.buffer,t.byteOffset,t.byteLength),o=gdzie;bloki.push(b);gdzie+=b.length;const r=(4-gdzie%4)%4;if(r){bloki.push(Buffer.alloc(r));gdzie+=r}return[o,t.length]};
const doSkali=(w)=>Int16Array.from(w,x=>Math.round(x*1e4));
const OPIS={kosci:KOSCI,ksztalty:{},siatki:{}};
function narozniki(cz,vt){const m=new Map,v=[],uv=[];const t=tr(cz.map(f=>f.map(([a,b])=>{const k=a+'_'+b;if(!m.has(k)){m.set(k,v.length);v.push(a);uv.push(vt[b*2]*65535,vt[b*2+1]*65535)}return m.get(k)})));return{v,uv,t}}
function wagi4(l){const ix=new Uint8Array(l.length*4),w=new Uint8Array(l.length*4);l.forEach((q,i)=>{const s=[...q].map((x,k)=>[x,k]).sort((a,b)=>b[0]-a[0]).slice(0,4),c=s.reduce((a,b)=>a+b[0],0);let r=255;s.forEach(([x,k],j)=>{ix[i*4+j]=k;w[i*4+j]=Math.round(x/c*255)});for(let j=0;j<4;j++)r-=w[i*4+j];w[i*4]+=r});return{ix:wpisz(ix),w:wpisz(w)}}
const nadpisz=(w,y)=>{const s=w[0]+w[1];if(s>0){const t=max(0,min(1,(y-.98)/.24)),f=t*t*(3-2*t);w[0]=s*(1-f);w[1]=s*f}};
const wyn={};for(const k in KSZ)wyn[k]=ksztalt(KSZ[k]);const wzor=wyn[Object.keys(KSZ)[0]];for(let i=0;i<N;i++)nadpisz(wagi[i],wzor.v[i*3+1]);
for(const k in wyn)console.log(k,JSON.stringify(wyn[k].info,(n,x)=>/^(osP|dl|w|Rl|b2|L|R)/.test(n)?undefined:typeof x==='number'?+x.toFixed(3):x));
// ciało
const cB=narozniki(B.g.body,B.vt);OPIS.siatki.cialo={v:wpisz(Uint16Array.from(cB.v)),uv:wpisz(Uint16Array.from(cB.uv)),t:wpisz(Uint16Array.from(cB.t)),...wagi4(wagi.slice(0,13380))};
const cT=podziel(B.g['helper-tights']),wT=cT.wz.map(l=>{const r=new Float64Array(KOSCI.length);for(const[i,u]of l)wagi[i].forEach((x,k)=>r[k]+=x*u);return r});OPIS.siatki.ubranie={t:wpisz(Uint16Array.from(tr(cT.cz))),...wagi4(wT)};
const czesci={oczy:'eyes/low-poly/low-poly',rzesy:'eyelashes/eyelashes01/eyelashes01',brwi1:'eyebrows/eyebrow001/eyebrow001',brwi2:'eyebrows/eyebrow010/eyebrow010',brwi3:'eyebrows/eyebrow006/eyebrow006',short02:'hair/short02/short02',short04:'hair/short04/short04',long01:'hair/long01/long01',bob02:'hair/bob02/bob02'},cz={};
for(const n in czesci){const o=obj('mh/z/'+czesci[n]+'.obj'),l=readFileSync('mh/z/'+czesci[n]+'.mhclo','utf8').split(/\r?\n/),sk={};let vv=null;for(const q of l){const s=q.trim().split(/\s+/);if(/^[xyz]_scale$/.test(s[0]))sk[s[0][0]]=s.slice(1).map(Number);if(s[0]==='verts'){vv=[];continue}if(vv){if(s[0]===''||!/^[\d-]/.test(s[0])){if(vv.length&&s[0]!=='')break;continue}vv.push(s.map(Number))}}if(vv.length!==o.v.length/3)console.log('!',n,vv.length,o.v.length/3);const c=narozniki(Object.values(o.g).flat(),o.vt);OPIS.siatki[n]={v:wpisz(Uint16Array.from(c.v)),uv:wpisz(Uint16Array.from(c.uv)),t:wpisz(Uint16Array.from(c.t)),ile:vv.length};cz[n]={vv,sk}}
for(const k in KSZ){const{v,surowe:u,glowa}=wyn[k],o=(OPIS.ksztalty[k]={p:wpisz(doSkali(v.subarray(0,13380*3))),u:null});const w=new Float64Array(cT.wz.length*3);cT.wz.forEach((l,i)=>{for(const[j,c]of l)for(let q=0;q<3;q++)w[i*3+q]+=v[j*3+q]*c});o.u=wpisz(doSkali(w));
 for(const n of['oczy','rzesy',KSZ[k].brwi,KSZ[k].wlosy].filter(Boolean)){const{vv,sk}=cz[n],p=[],roz=(q,i)=>sk[q]?abs(u[sk[q][0]*3+i]-u[sk[q][1]*3+i])/sk[q][2]:1,s=[roz('x',0),roz('y',1),roz('z',2)];for(const q of vv)p.push(...glowa(q.length===1?[0,1,2].map(i=>u[q[0]*3+i]):[0,1,2].map(i=>u[q[0]*3+i]*q[3]+u[q[1]*3+i]*q[4]+u[q[2]*3+i]*q[5]+q[6+i]*s[i])));o[n]=wpisz(doSkali(p))}
 o.brwi_=KSZ[k].brwi;o.wlosy_=KSZ[k].wlosy}
writeFileSync(process.argv[2],Buffer.concat(bloki));writeFileSync(process.argv[3],JSON.stringify(OPIS));console.log('B',gdzie,'ubranie',cT.wz.length,cT.cz.length,'cialo',cB.v.length);
