const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {parseEnv}=require('node:util');
const {ensureDevJwt}=require('../../scripts/ensure-dev-jwt.cjs');
let dir,file;
beforeEach(()=>{dir=fs.mkdtempSync(path.join(os.tmpdir(),'ml-jwt-'));file=path.join(dir,'.env.dev');});afterEach(()=>fs.rmSync(dir,{recursive:true,force:true}));
test('missing and inherited empty secret produces persistent secure secret with CRLF',()=>{fs.writeFileSync(file,'DATABASE_URL=postgres://localhost/demo\r\n');const key=ensureDevJwt(file,{JWT_SECRET:''});expect(key).toMatch(/^[a-f0-9]{64}$/);expect(parseEnv(fs.readFileSync(file,'utf8')).JWT_SECRET).toBe(key);expect(ensureDevJwt(file,{})).toBe(key);});
test('preserves valid file secret even if inherited value is blank',()=>{const key='x'.repeat(64);const content=`JWT_SECRET=${key}\n`;fs.writeFileSync(file,content);expect(ensureDevJwt(file,{JWT_SECRET:''})).toBe(key);expect(fs.readFileSync(file,'utf8')).toBe(content);});
test('handles blank line in file without losing other variables',()=>{fs.writeFileSync(file,'JWT_SECRET=\nPORT=3000\n');const key=ensureDevJwt(file,{});expect(parseEnv(fs.readFileSync(file,'utf8'))).toEqual({JWT_SECRET:key,PORT:'3000'});});
test('does not generate production secret or silently replace a short nonblank key',()=>{fs.writeFileSync(file,'JWT_SECRET=short\n');expect(()=>ensureDevJwt(file,{})).toThrow(/shorter/);expect(()=>ensureDevJwt(file,{NODE_ENV:'production'})).toThrow(/production/);});
