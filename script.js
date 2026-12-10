(() => {
  'use strict';
  const API = (window.ARSH_CONFIG?.API_BASE_URL || '').replace(/\/$/, '');
  const $ = id => document.getElementById(id);
  const formatPrice = n => new Intl.NumberFormat('fa-IR').format(n);
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let products = [], selectedBrand = 'all', toastTimer;
  let cart = new Map(JSON.parse(localStorage.getItem('arsh-cart') || '[]'));
  const productGrid = $('productGrid'), searchInput = $('searchInput'), sortSelect = $('sortSelect');

  async function loadProducts() {
    // اولویت با کاتالوگ همراه خود سایت است؛ در GitHub Pages نیازی به API یا fetch نیست.
    const localCatalog = Array.isArray(window.ARSH_PRODUCTS) ? window.ARSH_PRODUCTS : [];
    if (localCatalog.length) {
      products = localCatalog;
    } else {
      // پشتیبان برای حالتی که catalog.js به هر دلیل بارگذاری نشود.
      const candidates = [
        new URL('./data/products.json', document.baseURI).toString(),
        new URL('/data/products.json', location.origin).toString()
      ];
      let lastError;
      for (const url of candidates) {
        try {
          const response = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
          if (!response.ok) throw new Error(`HTTP ${response.status} at ${url}`);
          const payload = await response.json();
          const list = Array.isArray(payload) ? payload : payload.products;
          if (!Array.isArray(list) || !list.length) throw new Error('فهرست محصولات خالی است');
          products = list;
          break;
        } catch (error) { lastError = error; }
      }
      if (!products.length) throw lastError || new Error('کاتالوگ محصولات در دسترس نیست');
    }
    // داده‌های ناقص باعث از کار افتادن کل فروشگاه نمی‌شوند.
    products = products.filter(p => p && p.id != null && p.name && p.brand);
    if (!products.length) throw new Error('هیچ محصول معتبر در کاتالوگ وجود ندارد');
    renderProducts();
    renderCart();
    console.info(`ARSH: ${products.length} products loaded`);
  }
  function renderProducts() {
    const query = searchInput.value.trim().toLocaleLowerCase('fa');
    const normalizedBrand = value => String(value || '').trim().toLocaleLowerCase('fa');
    let visible = products.filter(p => (selectedBrand === 'all' || normalizedBrand(p.brand) === normalizedBrand(selectedBrand)) && `${p.brand} ${p.name} ${p.cpu} ${p.ram} ${p.gpu}`.toLocaleLowerCase('fa').includes(query));
    if (sortSelect.value === 'low') visible.sort((a,b) => a.price-b.price);
    else if (sortSelect.value === 'high') visible.sort((a,b) => b.price-a.price);
    else visible.sort((a,b) => a.featured-b.featured);
    productGrid.innerHTML = visible.map(p => `<article class="product-card" style="--card-index:${visible.indexOf(p)}"><div class="product-image"><span class="product-badge">${escapeHTML(p.badge)}</span><button class="favorite" data-favorite="${p.id}" aria-label="افزودن به علاقه‌مندی‌ها">♡</button><img src="assets/products/${encodeURIComponent(p.image)}" alt="${escapeHTML(p.name)}" width="640" height="420" loading="lazy" decoding="async"></div><div class="product-info"><span class="product-brand">${escapeHTML(p.brand)}</span><h3>${escapeHTML(p.name)}</h3><div class="product-specs"><span>${escapeHTML(p.cpu)}</span><span>${escapeHTML(p.ram)}</span><span>${escapeHTML(p.gpu)}</span></div><div class="product-bottom"><div class="price"><strong>${formatPrice(p.price)} تومان</strong><small>قیمت نمونه؛ قابل ویرایش</small></div><button class="add-cart" data-add="${p.id}" aria-label="افزودن به سبد خرید">+</button></div></div></article>`).join('');
    $('emptyState').hidden = visible.length > 0;
    $('filterStatus').textContent = `${formatPrice(visible.length)} محصول نمایش داده می‌شود`;
  }
  function persistCart(){ localStorage.setItem('arsh-cart', JSON.stringify([...cart])); }
  function addToCart(id){cart.set(id,(cart.get(id)||0)+1);persistCart();renderCart();showToast('محصول به سبد خرید اضافه شد');}
  function changeQuantity(id,delta){const n=(cart.get(id)||0)+delta;if(n<=0)cart.delete(id);else cart.set(id,n);persistCart();renderCart();}
  function renderCart(){
    const count=[...cart.values()].reduce((a,b)=>a+b,0);$('cartCount').textContent=formatPrice(count);
    const entries=[...cart.entries()].filter(([id])=>products.some(p=>p.id===id));
    if(!entries.length){$('cartItems').innerHTML='<div class="cart-empty">سبد خریدت هنوز خالی است.<br>یک لپ‌تاپ انتخاب کن.</div>';}
    else $('cartItems').innerHTML=entries.map(([id,q])=>{const p=products.find(x=>x.id===id);return `<div class="cart-item"><img class="cart-thumb" src="assets/products/${encodeURIComponent(p.image)}" alt="" width="100" height="90"><div class="cart-item-main"><b>${escapeHTML(p.name)}</b><small>${formatPrice(p.price)} تومان</small><div class="quantity"><button data-qty="${id}" data-delta="-1" aria-label="کم کردن">−</button><span>${formatPrice(q)}</span><button data-qty="${id}" data-delta="1" aria-label="زیاد کردن">+</button></div></div></div>`;}).join('');
    const total=entries.reduce((sum,[id,q])=>sum+products.find(p=>p.id===id).price*q,0);$('cartTotal').textContent=`${formatPrice(total)} تومان`;
  }
  function showToast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300);}
  function openCart(){$('cartDrawer').classList.add('open');$('drawerBackdrop').classList.add('show');}
  function closeCart(){$('cartDrawer').classList.remove('open');$('drawerBackdrop').classList.remove('show');}

  $('brandFilters').addEventListener('click',e=>{const btn=e.target.closest('[data-brand]');if(!btn)return;selectedBrand=btn.dataset.brand;document.querySelectorAll('.brand-chip').forEach(x=>x.classList.toggle('active',x===btn));renderProducts();$('products').scrollIntoView({behavior:'smooth'});});
  $('featuredBrands').addEventListener('click',e=>{const btn=e.target.closest('[data-brand]');if(!btn)return;selectedBrand=btn.dataset.brand;document.querySelectorAll('.brand-chip').forEach(x=>x.classList.toggle('active',x.dataset.brand===selectedBrand));renderProducts();$('products').scrollIntoView({behavior:'smooth',block:'start'});});
  productGrid.addEventListener('pointermove',e=>{const card=e.target.closest('.product-card');if(!card)return;const r=card.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5;const y=(e.clientY-r.top)/r.height-.5;card.style.setProperty('--rx',`${-y*5}deg`);card.style.setProperty('--ry',`${x*6}deg`);});
  productGrid.addEventListener('pointerleave',e=>{const card=e.target.closest('.product-card');if(card){card.style.setProperty('--rx','0deg');card.style.setProperty('--ry','0deg');}},true);
  productGrid.addEventListener('click',e=>{const add=e.target.closest('[data-add]');if(add)addToCart(Number(add.dataset.add));const fav=e.target.closest('[data-favorite]');if(fav){fav.classList.toggle('liked');fav.textContent=fav.classList.contains('liked')?'♥':'♡';showToast('وضعیت علاقه‌مندی تغییر کرد');}});
  $('cartItems').addEventListener('click',e=>{const b=e.target.closest('[data-qty]');if(b)changeQuantity(Number(b.dataset.qty),Number(b.dataset.delta));});
  searchInput.addEventListener('input',renderProducts);sortSelect.addEventListener('change',renderProducts);
  $('cartOpen').addEventListener('click',openCart);$('cartClose').addEventListener('click',closeCart);$('drawerBackdrop').addEventListener('click',closeCart);
  $('menuToggle').addEventListener('click',()=>$('mainNav').classList.toggle('open'));
  document.querySelectorAll('#mainNav a').forEach(a=>a.addEventListener('click',()=>$('mainNav').classList.remove('open')));
  $('checkoutBtn').addEventListener('click',()=>{if(!cart.size){showToast('سبد خرید خالی است');return;}closeCart();$('checkoutDialog').showModal();});
  $('checkoutClose').addEventListener('click',()=>$('checkoutDialog').close());
  $('checkoutForm').addEventListener('submit',async e=>{
    e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]');const msg=$('formMessage');
    const items=[...cart.entries()].map(([id,quantity])=>({productId:id,quantity}));
    if(!items.length){msg.textContent='سبد خرید خالی است.';return;}
    const payload={customerName:form.customerName.value.trim(),phone:form.phone.value.trim(),address:form.address.value.trim(),notes:form.notes.value.trim(),items};
    button.disabled=true;button.textContent='در حال ارسال...';msg.textContent='';
    try{const res=await fetch(API+'/api/orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const data=await res.json();if(!res.ok)throw new Error(data.error||'ثبت سفارش انجام نشد');cart.clear();persistCart();renderCart();form.reset();msg.textContent=`درخواست شما با کد ${data.orderId} ثبت شد. برای هماهنگی با شما تماس گرفته می‌شود.`;showToast('درخواست سفارش ثبت شد');}
    catch(err){msg.textContent=API?'ارتباط با سرور برقرار نشد. آدرس API را بررسی کن.':'برای ثبت سفارش، ابتدا آدرس بک‌اند را در فایل config.js تنظیم کن.';}
    finally{button.disabled=false;button.textContent='ارسال درخواست سفارش';}
  });
  loadProducts().catch(error=>{$('filterStatus').textContent='خطا در خواندن فهرست محصولات';$('productGrid').innerHTML='';$('emptyState').hidden=false;$('emptyState').textContent='فهرست محصولات بارگذاری نشد. مطمئن شو فایل catalog.js کنار index.html آپلود شده باشد.';console.error('ARSH product catalog error:',error);});
})();
