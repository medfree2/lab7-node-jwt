const {test}=require('node:test'),assert=require('node:assert/strict');
const {securityConfig}=require('../src/config/security'),{hashPassword,verifyPassword}=require('../src/utils/password');
test('Configuration sans secret ou secret court refusée',()=>{assert.throws(()=>securityConfig({}));assert.throws(()=>securityConfig({JWT_SECRET:'court'}));assert.throws(()=>securityConfig({JWT_SECRET:'a'.repeat(64),JWT_EXPIRES_IN:'3600'}));});
test('Bcrypt : sels distincts et vérification du mot de passe',async()=>{const a=await hashPassword('MotDePasse!2026'),b=await hashPassword('MotDePasse!2026');assert.notEqual(a,b);assert.equal(await verifyPassword('MotDePasse!2026',a),true);assert.equal(await verifyPassword('Incorrect',a),false);});
