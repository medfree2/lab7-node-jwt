const pool=require('../config/db');
module.exports={
 async create({username,email,password}){
  const [r]=await pool.execute("INSERT INTO users(username,email,password,role) VALUES(?,?,?,'USER')",[username,email,password]);
  return this.findById(r.insertId);
 },
 async findByEmail(email){const [rows]=await pool.execute('SELECT * FROM users WHERE email = ?',[email]);return rows[0]||null;},
 async findById(id){const [rows]=await pool.execute('SELECT id,username,email,role,created_at FROM users WHERE id = ?',[id]);return rows[0]||null;},
 async remove(id){const [r]=await pool.execute('DELETE FROM users WHERE id = ?',[id]);return r.affectedRows>0;}
};
