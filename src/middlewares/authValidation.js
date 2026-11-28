const {body,validationResult}=require('express-validator');
const passwordRule=()=>body('password').isString().bail().isLength({min:8}).bail().custom(v=>Buffer.byteLength(v,'utf8')<=72).withMessage('Mot de passe : 8 caractères minimum et 72 octets maximum');
const emailRule=()=>body('email').isString().bail().trim().isEmail().bail().isLength({max:254}).customSanitizer(v=>v.toLowerCase());
const registerRules=[body('username').isString().bail().trim().isLength({min:3,max:50}).matches(/^[A-Za-z0-9_.-]+$/),emailRule(),passwordRule(),body('role').not().exists().withMessage('Le rôle est attribué par le serveur')];
const loginRules=[emailRule(),passwordRule()];
function validateAuth(req,res,next){
 const result=validationResult(req);
 if(!result.isEmpty())return res.status(400).json({errors:result.array().map(({path,msg})=>({field:path,message:msg}))});
 next();
}
module.exports={registerRules,loginRules,validateAuth};
