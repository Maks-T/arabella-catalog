import fs from 'fs';import {contours} from './svg.mjs';const D='/mnt/project-files/catalog/';
const L=JSON.parse(fs.readFileSync(D+'shower-components.json')).items;
for(const id of process.argv.slice(2)){const dr=L.find(x=>x.id==id).images.drawing.svg;const txt=fs.readFileSync(D+dr,'utf8').replace(/<defs>[\s\S]*?<\/defs>/g,'');const tags=[...txt.matchAll(/<path ([^>]*?)\/>/g)].map(m=>m[1]);
const c=[];contours(D+dr,8,1).forEach((ss,i)=>{const t=tags[i],w=+(t.match(/stroke-width="([\d.]+)"/)?.[1]??0),m=t.match(/matrix\(([^,]+),([^,]+)/),k=m?Math.hypot(+m[1],+m[2]):1;if(!w)return;const h=/dasharray/.test(t)?1:0;for(const q of ss)c.push([+(w*k).toFixed(3),h,q.map(p=>p.map(x=>+x.toFixed(2)))])});
fs.writeFileSync(`/tmp/w/ov/${id}.json`,JSON.stringify({lines:c}))}
