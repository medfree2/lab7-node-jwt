require('dotenv').config({quiet:true});
const pool=require('../src/config/db');
(async()=>{const username=process.argv[2];if(!username)throw new Error('Usage : node scripts/promote-user.cjs nom_utilisateur');
const [r]=await pool.execute("UPDATE users SET role='ADMIN' WHERE username=?",[username]);if(!r.affectedRows)throw new Error('Utilisateur introuvable');console.log('Compte de laboratoire promu ADMIN.');})().catch(e=>{console.error(e.code||e.message);process.exitCode=1;}).finally(()=>pool.end());
