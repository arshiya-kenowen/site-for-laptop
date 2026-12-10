'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const PRODUCTS_FILE = path.join(__dirname, 'data', 'products.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const json = (res, status, value) => { res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); res.end(JSON.stringify(value)); };
async function readProducts(){return JSON.parse(await fs.readFile(PRODUCTS_FILE,'utf8'));}
async function readOrders(){try{return JSON.parse(await fs.readFile(ORDERS_FILE,'utf8'));}catch(e){if(e.code==='ENOENT')return [];throw e;}}
async function writeOrder(order){await fs.mkdir(DATA_DIR,{recursive:true});const orders=await readOrders();orders.push(order);await fs.writeFile(ORDERS_FILE,JSON.stringify(orders,null,2),'utf8');}
function readBody(req){return new Promise((resolve,reject)=>{let raw='';req.on('data',chunk=>{raw+=chunk;if(raw.length>20000){reject(new Error('Payload too large'));req.destroy();}});req.on('end',()=>{try{resolve(JSON.parse(raw||'{}'));}catch{reject(new Error('Invalid JSON'));}});req.on('error',reject);});}
const server=http.createServer(async(req,res)=>{
  const origin=req.headers.origin||'';
  res.setHeader('Access-Control-Allow-Origin',ORIGIN==='*'?'*':(origin===ORIGIN?ORIGIN:'null'));
  res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  const url=new URL(req.url,'http://localhost');
  try{
    if(req.method==='GET'&&url.pathname==='/api/health')return json(res,200,{status:'ok',service:'ARSH LAPTOP API'});
    if(req.method==='GET'&&url.pathname==='/api/products')return json(res,200,await readProducts());
    if(req.method==='POST'&&url.pathname==='/api/orders'){
      const body=await readBody(req);const name=String(body.customerName||'').trim();const phone=String(body.phone||'').trim();const address=String(body.address||'').trim();const notes=String(body.notes||'').trim();
      if(name.length<3||name.length>80||phone.length<8||phone.length>20||address.length<8||address.length>500||notes.length>500)return json(res,400,{error:'اطلاعات مشتری معتبر نیست.'});
      if(!Array.isArray(body.items)||body.items.length<1||body.items.length>30)return json(res,400,{error:'سبد خرید معتبر نیست.'});
      const products=await readProducts();const items=[];let total=0;
      for(const row of body.items){const product=products.find(p=>p.id===Number(row.productId));const quantity=Number(row.quantity);if(!product||!Number.isInteger(quantity)||quantity<1||quantity>10)return json(res,400,{error:'یکی از محصولات یا تعداد آن معتبر نیست.'});items.push({productId:product.id,name:product.name,unitPrice:product.price,quantity});total+=product.price*quantity;}
      const order={id:crypto.randomUUID(),createdAt:new Date().toISOString(),status:'pending',customer:{name,phone,address,notes},items,total};
      await writeOrder(order);return json(res,201,{ok:true,orderId:order.id,total});
    }
    return json(res,404,{error:'مسیر موردنظر پیدا نشد.'});
  }catch(error){console.error(error);return json(res,error.message==='Payload too large'?413:500,{error:error.message==='Payload too large'?'درخواست بیش از حد بزرگ است.':'خطای داخلی سرور.'});}
});
server.listen(PORT,()=>console.log(`ARSH API listening on ${PORT}`));
