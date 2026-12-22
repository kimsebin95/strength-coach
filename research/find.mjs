// Every week: ask PubMed for new papers on each topic in core/knowledge.json and list them in core/inbox.json.
// It never changes a rule. A person (or Claude, asked by a person) reads the paper first, then edits knowledge.json.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const root=new URL('../core/',import.meta.url),K=JSON.parse(readFileSync(new URL('knowledge.json',root))),out=new URL('inbox.json',root);
const api=process.env.PUBMED||'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/',days=+process.env.DAYS||35,wait=ms=>new Promise(r=>setTimeout(r,ms));
const get=async(p,q)=>{for(let i=0;i<4;i++){const r=await fetch(api+p+'?'+new URLSearchParams({db:'pubmed',retmode:'json',tool:'strength-coach',...q}));if(r.ok)return r.json();await wait(1500*(i+1))}throw new Error('PubMed did not answer')};
const old=existsSync(out)?JSON.parse(readFileSync(out)):{items:[],seen:[]},seen=new Set([...(old.seen||[]),...K.rules.flatMap(r=>r.src.map(s=>(s.u.match(/pubmed\D+(\d+)/)||[])[1]).filter(Boolean))]),add=[];
for(const w of K.watch){const s=await get('esearch.fcgi',{term:w.q,reldate:days,datetype:'edat',retmax:8,sort:'relevance'}),ids=(s.esearchresult?.idlist||[]).filter(i=>!seen.has(i));await wait(400);if(!ids.length)continue;const d=await get('esummary.fcgi',{id:ids.join(',')});await wait(400);
for(const id of ids){const x=d.result?.[id];if(!x?.title)continue;seen.add(id);const type=(x.pubtype||[]).join(', ');add.push({id,title:x.title.replace(/\.$/,''),journal:x.source||'',date:x.pubdate||'',type,topic:w.topic,rules:w.rules,big:/Meta-Analysis|Systematic Review/.test(type)})}}
const items=[...add,...(old.items||[])].sort((a,b)=>b.big-a.big).slice(0,40);
if(add.length||!existsSync(out))writeFileSync(out,JSON.stringify({at:new Date().toISOString().slice(0,10),items,seen:[...seen].slice(-800)},null,1));
console.log(add.length,'new papers');for(const a of add)console.log('-',a.topic,'|',a.title);
