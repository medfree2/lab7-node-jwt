require('dotenv').config({quiet:true});
const {test,after}=require('node:test'),assert=require('node:assert/strict'),jwt=require('jsonwebtoken');
const {randomBytes}=require('node:crypto');
process.env.JWT_SECRET ||= randomBytes(48).toString('hex');
process.env.AUTH_RATE_LIMIT='200';
const pool=require('../src/config/db'),{createApp}=require('../src/app');
const prefix='lab7test'+Date.now(),password='Examen-Lab7!2026';
let server,base,userId,adminId,userToken,adminToken,productId;
async function call(method,path,body,token){
 const headers={};if(body!==undefined)headers['Content-Type']='application/json';if(token)headers.Authorization='Bearer '+token;
 const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
 const raw=await r.text();return {status:r.status,data:raw?JSON.parse(raw):null,headers:r.headers};
}
after(async()=>{
 if(productId)await pool.execute('DELETE FROM products WHERE id = ?',[productId]);
 for(const id of [userId,adminId].filter(Boolean))await pool.execute('DELETE FROM users WHERE id = ?',[id]);
 if(server)await new Promise(r=>server.close(r));await pool.end();
});
test('LAB 7 — intégration HTTP sur MySQL réel',async t=>{
 const [[version]]=await pool.execute('SELECT VERSION() AS version');console.log('MySQL réel :',version.version);
 server=createApp().listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port;
 await t.test('Sans token : profil et produits retournent 401',async()=>{
  assert.equal((await call('GET','/api/auth/me')).status,401);assert.equal((await call('GET','/api/products')).status,401);
 });
 await t.test('Inscription 201, rôle USER, hash bcrypt en base',async()=>{
  const r=await call('POST','/api/auth/register',{username:prefix,email:prefix+'@example.test',password});
  assert.equal(r.status,201);assert.equal(r.data.role,'USER');userId=r.data.id;
  const [[u]]=await pool.execute('SELECT password FROM users WHERE id = ?',[userId]);assert.match(u.password,/^\$2[ab]\$10\$/);assert.notEqual(u.password,password);
  assert.ok(!JSON.stringify(r.data).includes('password'));
 });
 await t.test('Doublon 409 et élévation de privilèges refusée 400',async()=>{
  assert.equal((await call('POST','/api/auth/register',{username:prefix,email:prefix+'@example.test',password})).status,409);
  const r=await call('POST','/api/auth/register',{username:prefix+'x',email:prefix+'x@example.test',password,role:'ADMIN'});assert.equal(r.status,400);assert.ok(!JSON.stringify(r.data).includes(password));
 });
 await t.test('Mot de passe invalide : 401 et journal sans secret',async()=>{
  const old=console.warn,logs=[];console.warn=x=>logs.push(x);
  try{assert.equal((await call('POST','/api/auth/login',{email:prefix+'@example.test',password:'Incorrect!2026'})).status,401);}finally{console.warn=old;}
  assert.ok(logs.some(x=>x.includes('login_failed')));assert.ok(logs.every(x=>!x.includes(password)&&!x.includes('Incorrect')));
 });
 await t.test('Connexion 200 : JWT signé contenant id et rôle, sans mot de passe',async()=>{
  const r=await call('POST','/api/auth/login',{email:prefix+'@example.test',password});assert.equal(r.status,200);userToken=r.data.token;
  const payload=jwt.verify(userToken,process.env.JWT_SECRET,{algorithms:['HS256'],issuer:'lab7-api',audience:'lab7-client'});
  assert.equal(payload.id,userId);assert.equal(payload.role,'USER');assert.ok(payload.exp>payload.iat);assert.equal(payload.password,undefined);
 });
 await t.test('Profil sûr et lecture des produits autorisée au USER',async()=>{
  const r=await call('GET','/api/auth/me',undefined,userToken);assert.equal(r.status,200);assert.equal(r.data.id,userId);assert.equal(r.data.password,undefined);
  assert.equal((await call('GET','/api/products',undefined,userToken)).status,200);
 });
 await t.test('USER : POST/PUT/DELETE produits et catégories refusés 403',async()=>{
  for(const [m,p,b] of [['POST','/api/products',{name:'Produit test',price:10}],['PUT','/api/products/1',{name:'Produit test',price:10}],['DELETE','/api/products/1'],['POST','/api/categories',{name:'Test'}]])assert.equal((await call(m,p,b,userToken)).status,403);
 });
 await t.test('Token modifié, expiré et mauvais algorithme refusés 403',async()=>{
  const exp=jwt.sign({id:userId,role:'USER'},process.env.JWT_SECRET,{expiresIn:-1,issuer:'lab7-api',audience:'lab7-client'});
  const alg=jwt.sign({id:userId},process.env.JWT_SECRET,{algorithm:'HS384',expiresIn:'1h',issuer:'lab7-api',audience:'lab7-client'});
  for(const token of [userToken+'x',exp,alg])assert.equal((await call('GET','/api/auth/me',undefined,token)).status,403);
 });
 await t.test('ADMIN créé par SQL : création 201, modification 200, suppression 204',async()=>{
  let r=await call('POST','/api/auth/register',{username:prefix+'admin',email:prefix+'admin@example.test',password});assert.equal(r.status,201);adminId=r.data.id;
  await pool.execute("UPDATE users SET role='ADMIN' WHERE id=?",[adminId]);
  r=await call('POST','/api/auth/login',{email:prefix+'admin@example.test',password});adminToken=r.data.token;
  r=await call('POST','/api/products',{name:'LAB7TEST produit',price:20,category_id:null},adminToken);assert.equal(r.status,201);productId=r.data.id;
  assert.equal((await call('PUT','/api/products/'+productId,{name:'LAB7TEST modifié',price:25,category_id:null},adminToken)).status,200);
  assert.equal((await call('DELETE','/api/products/'+productId,undefined,adminToken)).status,204);productId=null;
 });
 await t.test('Changement de rôle SQL pris en compte malgré un ancien token ADMIN',async()=>{
  await pool.execute("UPDATE users SET role='USER' WHERE id=?",[adminId]);
  assert.equal((await call('POST','/api/products',{name:'Interdit',price:10},adminToken)).status,403);
 });
 await t.test('Refresh : nouveau JWT distinct, identité conservée',async()=>{
  const r=await call('POST','/api/auth/refresh',undefined,userToken);assert.equal(r.status,200);assert.notEqual(r.data.token,userToken);
  assert.equal((await call('GET','/api/auth/me',undefined,r.data.token)).data.id,userId);
 });
 await t.test('Validation email et longueur bcrypt, absence de fuite des mots de passe',async()=>{
  for(const body of [{username:'ab',email:'invalide',password:'abc'},{username:'valide',email:'ok@example.test',password:'é'.repeat(40)}]){
   const r=await call('POST','/api/auth/register',body);assert.equal(r.status,400);assert.ok(!JSON.stringify(r.data).includes(body.password));
  }
 });
 await t.test('Suppression de compte 204 puis anciens tokens refusés 401',async()=>{
  assert.equal((await call('DELETE','/api/auth/me',undefined,userToken)).status,204);
  assert.equal((await call('GET','/api/auth/me',undefined,userToken)).status,401);
 });
 await t.test('Limitation des tentatives : 429 après le seuil configuré',async()=>{
  const old=process.env.AUTH_RATE_LIMIT;process.env.AUTH_RATE_LIMIT='2';const app=createApp(),s=app.listen(0,'127.0.0.1');await new Promise(r=>s.once('listening',r));process.env.AUTH_RATE_LIMIT=old;
  try{const url='http://127.0.0.1:'+s.address().port+'/api/auth/me';assert.equal((await fetch(url)).status,401);assert.equal((await fetch(url)).status,401);assert.equal((await fetch(url)).status,429);}finally{await new Promise(r=>s.close(r));}
 });
});
