let token='';
const el=id=>document.getElementById(id);
async function request(method,path,body){
 const headers={};if(token)headers.Authorization='Bearer '+token;if(body)headers['Content-Type']='application/json';
 try{
  const r=await fetch(path,{method,headers,body:body?JSON.stringify(body):undefined});const text=await r.text();const data=text?JSON.parse(text):null;
  el('status').textContent=method+' '+path+' — HTTP '+r.status;
  if(r.ok&&data?.token){token=data.token;el('result').textContent=JSON.stringify({token:'[JWT reçu — masqué dans cette démonstration]',role:data.role},null,2);}
  else el('result').textContent=data?JSON.stringify(data,null,2):'(corps vide)';
  if(r.ok&&method==='DELETE')token='';
 }catch{el('status').textContent='Erreur de connexion à l’API';}
}
el('register').onclick=()=>request('POST','/api/auth/register',{username:el('username').value,email:el('email').value,password:el('password').value});
el('login').onclick=()=>request('POST','/api/auth/login',{email:el('email').value,password:el('password').value});
el('me').onclick=()=>request('GET','/api/auth/me');el('products').onclick=()=>request('GET','/api/products');
el('create').onclick=()=>request('POST','/api/products',{name:'Casque démonstration LAB 7',price:59.99,category_id:null});
el('refresh').onclick=()=>request('POST','/api/auth/refresh');el('remove').onclick=()=>{if(confirm('Supprimer uniquement votre compte de démonstration ?'))request('DELETE','/api/auth/me');};
el('logout').onclick=()=>{token='';el('status').textContent='Token local effacé';el('result').textContent='Les prochaines requêtes seront envoyées sans authentification. Cette action ne révoque pas le JWT côté serveur.';};
