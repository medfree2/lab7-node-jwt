const express=require('express'),swaggerUi=require('swagger-ui-express');
const helmet=require('helmet'),cors=require('cors'),{rateLimit}=require('express-rate-limit');
const {securityConfig}=require('./config/security'),{createAuthService}=require('./services/authService');
const {authenticate,authorize}=require('./middlewares/auth');
const spec=require('../docs/openapi.json');
function createApp(){
 const config=securityConfig(),service=createAuthService(config);
 const app=express();app.disable('x-powered-by');
 app.use(helmet());
 const origins=(process.env.CORS_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
 app.use(cors({origin:origins,methods:['GET','POST','PUT','DELETE','OPTIONS'],allowedHeaders:['Content-Type','Authorization']}));
 app.use(express.json({limit:'100kb'}));
 app.get('/',(req,res)=>res.json({lab:7,message:'API MySQL sécurisée par JWT et rôles'}));
 app.use('/api/auth',rateLimit({windowMs:15*60*1000,limit:config.rate,standardHeaders:'draft-8',legacyHeaders:false,message:{error:'Trop de tentatives, réessayez plus tard'}}),require('./routes/authRoutes').authRoutes(service));
 function protectWrite(req,res,next){return ['POST','PUT','DELETE','PATCH'].includes(req.method)?authorize('ADMIN')(req,res,next):next();}
 app.use('/api/products',authenticate(service),protectWrite,require('./routes/productRoutes'));
 app.use('/api/categories',authenticate(service),protectWrite,require('./routes/categoryRoutes'));
 app.use(express.static(require('node:path').join(__dirname,'../public')));
 app.get('/demo',(req,res)=>res.sendFile(require('node:path').join(__dirname,'../public/demo.html')));
 app.get('/api-docs.json',(req,res)=>res.json(spec));
 app.use('/api-docs',swaggerUi.serve,swaggerUi.setup(spec));
 app.use((req,res)=>res.status(404).json({error:'Route non trouvée'}));
 app.use(require('./middlewares/errorHandler'));return app;
}
module.exports={createApp};
