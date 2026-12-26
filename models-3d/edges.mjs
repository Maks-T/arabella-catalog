// Рёбра моделей и линии чертежей для сверки
import fs from 'fs';import {contours} from './svg.mjs';import {NodeIO} from '@gltf-transform/core';import {KHRMeshQuantization} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions([KHRMeshQuantization]);const D='/mnt/project-files/catalog/';
const L=JSON.parse(fs.readFileSync(D+'shower-components.json')).items,M=JSON.parse(fs.readFileSync('/tmp/w/ac/public/m3d/models.json'));
fs.mkdirSync('/tmp/w/ov',{recursive:true});
const ids=process.argv.slice(2);
for(const id of ids.length?ids:Object.keys(M)){const q=L.find(x=>x.id==id);const dr=q?.images?.drawing?.svg;if(!dr)continue;
 const doc=await io.read(`/tmp/w/out3/view/${M[id].file}.glb`);const seg=[],tri=[];
 for(const n of doc.getRoot().listNodes()){const m=n.getMesh();if(!m)continue;const W=n.getWorldMatrix();
  for(const p of m.listPrimitives()){const P=p.getAttribute('POSITION'),I=p.getIndices();const v=[];const a=[];for(let i=0;i<P.getCount();i++){P.getElement(i,a);v.push([0,1,2].map(k=>1000*(W[k]*a[0]+W[4+k]*a[1]+W[8+k]*a[2]+W[12+k])))}
   const key=v.map(c=>c.map(x=>Math.round(x*50)).join());const E=new Map();const N=I?I.getCount():P.getCount();
   for(let i=0;i<N;i+=3){const t=[0,1,2].map(k=>I?I.getScalar(i+k):i+k),[A,B,C]=t.map(j=>v[j]);const u=B.map((x,k)=>x-A[k]),w=C.map((x,k)=>x-A[k]);let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n)||1;tri.push([...A,...B,...C].map(x=>+x.toFixed(3)));n=n.map(x=>x/l);if(l<1e-9)continue;
    for(let k=0;k<3;k++){const x=key[t[k]],y=key[t[(k+1)%3]];if(x==y)continue;const e=x<y?x+'|'+y:y+'|'+x;if(!E.has(e))E.set(e,[v[t[k]],v[t[(k+1)%3]],[]]);E.get(e)[2].push(n)}}
   for(const [A,B,ns] of E.values())seg.push([...A,...B,ns.flat()].flat().map(x=>+x.toFixed(3)))}}
 const txt=fs.readFileSync(D+dr,'utf8').replace(/<defs>[\s\S]*?<\/defs>/g,'');const tags=[...txt.matchAll(/<path ([^>]*?)\/>/g)].map(m=>m[1]);
 const c=[];contours(D+dr,8,1).forEach((ss,i)=>{const t=tags[i],w=+(t.match(/stroke-width="([\d.]+)"/)?.[1]??0),m=t.match(/matrix\(([^,]+),([^,]+)/),k=m?Math.hypot(+m[1],+m[2]):1;if(!w)return;const h=/dasharray/.test(t)?1:0;for(const q of ss)c.push([+(w*k).toFixed(3),h,q.map(p=>p.map(x=>+x.toFixed(2)))])});
 const vb=fs.readFileSync(D+dr,'utf8').match(/viewBox="([^"]+)"/)[1].split(/[ ,]+/).map(Number);
 fs.writeFileSync(`/tmp/w/ov/${id}.json`,JSON.stringify({cuts:[M[id],M[id].pane2,M[id].pane3].filter(Boolean).map(p=>({p:p.cutp??(p.cut?[[p.pane[1],p.cut[1]],[p.cut[0],p.cut[1]],[p.cut[0],p.cut[2]],[p.pane[1],p.cut[2]]]:null),h:p.holes??(p.hole?[p.hole]:[]),e:p.pane?.length==4?p.pane[1]:0})),file:D+dr,seg,tri,lines:c,vb}))}
