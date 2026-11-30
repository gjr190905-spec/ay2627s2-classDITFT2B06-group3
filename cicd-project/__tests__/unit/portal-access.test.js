const { portalAccess }=require('../../src/middleware/portal-access');
const run=(path,user,method='GET')=>{
 const req={path,user,method};const res={set:jest.fn(),redirect:jest.fn(),status:jest.fn().mockReturnThis(),end:jest.fn()};const next=jest.fn();portalAccess(req,res,next);return {res,next};
};
test.each(['vendor','admin','staff'])('%s is redirected from customer orders',(role)=>{
 const {res,next}=run('/customer/orders.html',{role,stallId:1});expect(next).not.toHaveBeenCalled();expect(res.redirect).toHaveBeenCalledWith(302,`/index.html#${role==='staff'?'profile':role}`);
});
test('guest can browse, not access protected pages',()=>{
 expect(run('/customer/menu.html',null).next).toHaveBeenCalled();expect(run('/customer/orders.html',null).res.redirect).toHaveBeenCalledWith(302,'/index.html#login');expect(run('/vendor/home.html',null).res.redirect).toHaveBeenCalledWith(302,'/index.html#login');
});
test('customer cannot enter vendor portal, while assigned vendor can',()=>{
 expect(run('/vendor/home.html',{role:'customer'}).res.redirect).toHaveBeenCalledWith(302,'/index.html');expect(run('/vendor/home.html',{role:'vendor',stallId:4}).next).toHaveBeenCalled();expect(run('/vendor/home.html',{role:'vendor',stallId:null}).next).not.toHaveBeenCalled();
});
test('normalizes encoded paths and directory traversal before page authorization',()=>{
 expect(run('/customer/%6frders.html',null).res.redirect).toHaveBeenCalledWith(302,'/index.html#login');expect(run('/customer/../vendor/home.html',null).res.redirect).toHaveBeenCalledWith(302,'/index.html#login');
});
