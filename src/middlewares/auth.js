function authenticate(service){return async(req,res,next)=>{
 const header=req.headers.authorization;
 if(!header||!/^Bearer [^\s]+$/.test(header))return res.status(401).json({error:'Token Bearer manquant ou mal formé'});
 try{req.user=await service.authenticate(header.slice(7));next();}catch(error){next(error);}
};}
function authorize(...roles){return(req,res,next)=>{
 if(!req.user)return res.status(401).json({error:'Authentification requise'});
 if(!roles.includes(req.user.role))return res.status(403).json({error:'Permissions insuffisantes'});
 next();
};}
module.exports={authenticate,authorize};
