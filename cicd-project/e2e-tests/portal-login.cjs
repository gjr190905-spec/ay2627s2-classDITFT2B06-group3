const { expect } = require('@playwright/test');
const BASE='http://localhost:3001';
const vendorEmails={1:'ahseng@makanliao.sg',2:'mdmlim@makanliao.sg',3:'kopi@makanliao.sg',4:'wong@makanliao.sg'};
async function signIn(page,email,password=process.env.ML_E2E_PORTAL_PASSWORD) {
  if(!password) throw new Error('Portal test credentials not initialized by global setup.');
  const response=await page.request.post(`${BASE}/api/auth/login`,{data:{email,password}});
  expect(response.status()).toBe(200);
  const data=await response.json();
  expect(data.accessToken).toEqual(expect.any(String));
  return data;
}
async function vendorSignIn(page,id){return signIn(page,vendorEmails[id]);}
module.exports={signIn,vendorSignIn};
