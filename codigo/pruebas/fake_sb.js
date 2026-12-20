(()=>{
const DB={recursos:(window.__REC||[]),registros:[],admins:[{user_id:'u1'}],permisos:[{user_id:'u2',centro:'HIPPOBOX'}],usuarios:[{user_id:'u1',email:'olga@x.es',nombre:''},{user_id:'u2',email:'emp@x.es',nombre:''}]};
const OPS=[]; const cl=x=>JSON.parse(JSON.stringify(x));
class Q{constructor(t){this.t=t;this.f=[];this.op='select';this.ord=[];this.rng=null}
 select(){return this} eq(k,v){this.f.push(r=>r[k]===v);return this} in(k,a){this.f.push(r=>a.includes(r[k]));return this}
 order(k){this.ord.push(k);return this} range(a,b){this.rng=[a,b];return this}
 update(v){this.op='update';this.vals=v;return this} insert(v){this.op='insert';this.vals=v;return this} upsert(v){this.op='upsert';this.vals=v;return this} delete(){this.op='delete';return this}
 then(res,rej){ try{ const r=this.run(); OPS.push([this.op,this.t,Array.isArray(this.vals)?this.vals.length:1]); setTimeout(()=>res(r),5);}catch(e){rej(e)} }
 run(){ const T=DB[this.t]; const m=T.filter(r=>this.f.every(f=>f(r)));
  if(this.op==='select'){let o=m.slice(); o.sort((a,b)=>{for(const k of this.ord){if(a[k]<b[k])return -1;if(a[k]>b[k])return 1}return 0}); if(this.rng) o=o.slice(this.rng[0],this.rng[1]+1); return {data:cl(o),error:null}}
  if(this.op==='update'){ m.forEach(r=>{Object.assign(r,cl(this.vals)); if(this.t==='registros') r.version++;}); return {data:m.map(r=>({version:r.version})),error:null}}
  if(this.op==='insert'){ const arr=[].concat(this.vals); for(const v of arr){ if(this.t==='registros'&&T.some(r=>r.centro===v.centro&&r.tipo===v.tipo&&r.id===v.id)) return {data:null,error:{code:'23505',message:'dup'}}; T.push(Object.assign({version:1},cl(v)))} return {data:arr.map(()=>({version:1})),error:null}}
  if(this.op==='upsert'){ for(const v of [].concat(this.vals)){const r=T.find(r=>v.clave!==undefined?r.clave===v.clave:(r.centro===v.centro&&r.tipo===v.tipo&&r.id===v.id)); if(r){Object.assign(r,cl(v)); r.version++} else T.push(Object.assign({version:1},cl(v)))} return {data:null,error:null}}
  if(this.op==='delete'){ DB[this.t]=T.filter(r=>!m.includes(r)); return {data:null,error:null}}
 }}
window.__DB=DB; window.__OPS=OPS; window.__ses=null; window.__uid='u1';
const FAKE={createClient(){return {auth:{getSession:async()=>({data:{session:window.__ses}}),
  signInWithPassword:async({email,password})=>password==='ok'?(window.__ses={user:{id:window.__uid,email}},{data:{user:window.__ses.user},error:null}):{data:null,error:{message:'Invalid login credentials'}},
  signOut:async()=>{window.__ses=null}}, from:t=>new Q(t), channel:()=>({on(){return this},subscribe(){return this}}), removeChannel(){}}}};
Object.defineProperty(window,'supabase',{get(){return FAKE},set(v){},configurable:true});
})();
