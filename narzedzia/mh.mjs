// Wczytuje pliki MakeHuman; mh/t to makehuman/data z github.com/makehumancommunity/makehuman, mh/z to rozpakowany makehuman_system_assets_cc0.zip
import {readFileSync,existsSync} from 'fs';
const D='mh/t/';export const obj=(p)=>{const v=[],vt=[],g={};let c='';for(const l of readFileSync(p,'utf8').split(/\r?\n/)){const s=l.trim().split(/\s+/);if(s[0]=='v')v.push(+s[1],+s[2],+s[3]);else if(s[0]=='vt')vt.push(+s[1],+s[2]);else if(s[0]=='g')c=s[1];else if(s[0]=='f')(g[c]??=[]).push(s.slice(1).map(q=>q.split('/').map(n=>+n-1)));}return{v,vt,g}};
export const B=obj(D+'3dobjs/base.obj');export const RIG=JSON.parse(readFileSync(D+'rigs/default.mhskel')),WAG=JSON.parse(readFileSync(D+'rigs/default_weights.mhw')).weights;
const pam=new Map();export function cel(v,n,w){if(!w)return;if(!pam.has(n))pam.set(n,readFileSync(D+'targets/'+n+'.target','utf8').split(/\r?\n/).filter(l=>l&&l[0]!='#').map(l=>l.trim().split(/\s+/).map(Number)));for(const[i,x,y,z]of pam.get(n)){v[i*3]+=x*w;v[i*3+1]+=y*w;v[i*3+2]+=z*w}}
export function staw(v,n){const l=RIG.joints[n],o=[0,0,0];for(const i of l)for(let k=0;k<3;k++)o[k]+=v[i*3+k]/l.length;return o}
// o: {wiek 0..1 (mlody..stary), mm (0..1 miesnie, .5 srednie), wg, prop, cechy:{target:waga}}
export function cialo(o){const v=Float64Array.from(B.v),w3=(x,a)=>x<.5?[[a[0],1-2*x],[a[1],2*x]]:[[a[1],2-2*x],[a[2],2*x-1]];
 for(const[wk,a]of[['young',1-o.wiek],['old',o.wiek]]){cel(v,`macrodetails/caucasian-male-${wk}`,a);for(const[m,b]of w3(o.mm,['minmuscle','averagemuscle','maxmuscle']))for(const[g,c]of w3(o.wg,['minweight','averageweight','maxweight']))cel(v,`macrodetails/universal-male-${wk}-${m}-${g}`,a*b*c)}
 for(const[m,b]of[['average',Math.min(1,2-2*o.mm)],['max',Math.max(0,2*o.mm-1)]])for(const[g,c]of[['average',Math.min(1,2-2*o.wg)],['max',Math.max(0,2*o.wg-1)]])cel(v,`macrodetails/proportions/male-young-${m}muscle-${g}weight-idealproportions`,(o.prop??.6)*b*c);
 for(const n in o.cechy??{}){if(existsSync(D+'targets/'+n+'.target'))cel(v,n,o.cechy[n]);else{console.log('brak',n)}}return v}
