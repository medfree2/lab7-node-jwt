const jwt=require('jsonwebtoken'),{randomUUID}=require('node:crypto');
const repo=require('../repositories/userRepository');
const {hashPassword,verifyPassword}=require('../utils/password');
const fail=(status,message)=>Object.assign(new Error(message),{status});
function createAuthService(config){
 function issue(user){return jwt.sign({id:user.id,role:user.role},config.secret,{algorithm:'HS256',expiresIn:config.ttl,issuer:config.issuer,audience:config.audience,jwtid:randomUUID()});}
 return {
  issue,
  async register(data){return repo.create({username:data.username,email:data.email,password:await hashPassword(data.password)});},
  async login(email,password){
   const user=await repo.findByEmail(email);
   if(!user || !await verifyPassword(password,user.password))throw fail(401,'Identifiants invalides');
   return {token:issue(user),role:user.role};
  },
  async authenticate(token){
   let payload;
   try{payload=jwt.verify(token,config.secret,{algorithms:['HS256'],issuer:config.issuer,audience:config.audience});}
   catch{throw fail(403,'Token invalide ou expiré');}
   if(!Number.isSafeInteger(payload.id)||payload.id<1||!Number.isInteger(payload.exp))throw fail(403,'Token invalide');
   const user=await repo.findById(payload.id);
   if(!user)throw fail(401,'Compte introuvable');
   return user;
  },
  async remove(id){if(!await repo.remove(id))throw fail(404,'Compte introuvable');}
 };
}
module.exports={createAuthService};
