function securityConfig(env=process.env){
 const secret=env.JWT_SECRET;
 if(!secret || Buffer.byteLength(secret)<32) throw new Error('JWT_SECRET doit contenir au moins 32 octets');
 const ttl=env.JWT_EXPIRES_IN||'1h';
 if(!/^\d+(s|m|h|d)$/.test(ttl))throw new Error('JWT_EXPIRES_IN : durée attendue, par exemple 1h');
 const rate=Number(env.AUTH_RATE_LIMIT||30);
 if(!Number.isInteger(rate)||rate<1||rate>1000)throw new Error('AUTH_RATE_LIMIT invalide');
 return {secret,ttl,rate,issuer:'lab7-api',audience:'lab7-client'};
}
module.exports={securityConfig};
