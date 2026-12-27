// Website-Version: speichert Projekte im Browser (IndexedDB) und lädt Dateien direkt herunter. Keine Daten verlassen das Gerät.
{
const open=new Promise((r,j)=>{const q=indexedDB.open('tischler-cockpit',1);q.onupgradeneeded=()=>q.result.createObjectStore('docs');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const tx=async(m,f)=>{const d=await open;return new Promise((r,j)=>{const t=d.transaction('docs',m),q=f(t.objectStore('docs'));t.oncomplete=()=>r(q.result);t.onerror=t.onabort=()=>j(t.error)})};
const snap=(p,v)=>({id:p.split('/').pop(),exists:v!==undefined,data:()=>v});
const all=async(c,o,n)=>{const[k,v]=await Promise.all([tx('readonly',s=>s.getAllKeys()),tx('readonly',s=>s.getAll())]);let d=k.map((x,i)=>[x,v[i]]).filter(x=>x[0].startsWith(c+'/'));if(o)d.sort((a,b)=>(b[1][o]||0)-(a[1][o]||0));if(n)d=d.slice(0,n);return{docs:d.map(x=>snap(...x))}};
const col=(c,o,n)=>({get:()=>all(c,o,n),orderBy:f=>col(c,f,n),limit:k=>col(c,o,k)});
const db={doc:p=>({get:async()=>snap(p,await tx('readonly',s=>s.get(p))),set:v=>tx('readwrite',s=>s.put(v,p)),delete:()=>tx('readwrite',s=>s.delete(p))}),collection:c=>col(c)};
const downloads={save:async({filename,data})=>{const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data])),a=document.createElement('a');a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
window.claude={use:async n=>{if(n==='downloads')return downloads;if(n==='db'&&!window.TC_DATA)try{await open;return db}catch(e){return null}return null}};
}
