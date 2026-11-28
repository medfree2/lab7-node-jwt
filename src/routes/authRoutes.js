const {Router}=require('express');
const {registerRules,loginRules,validateAuth}=require('../middlewares/authValidation');
const {authenticate}=require('../middlewares/auth');
function authRoutes(service){
 const router=Router();
 router.post('/register',registerRules,validateAuth,async(req,res,next)=>{
  try{const user=await service.register(req.body);res.status(201).json({message:'Compte créé',id:user.id,role:user.role});}catch(e){next(e);}
 });
 router.post('/login',loginRules,validateAuth,async(req,res,next)=>{
  try{res.json(await service.login(req.body.email,req.body.password));}
  catch(e){if(e.status===401)console.warn(JSON.stringify({event:'login_failed',at:new Date().toISOString()}));next(e);}
 });
 router.get('/me',authenticate(service),(req,res)=>res.json(req.user));
 router.post('/refresh',authenticate(service),(req,res)=>res.json({token:service.issue(req.user),role:req.user.role}));
 router.delete('/me',authenticate(service),async(req,res,next)=>{try{await service.remove(req.user.id);res.status(204).send();}catch(e){next(e);}});
 return router;
}
module.exports={authRoutes};
