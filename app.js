const GOODBUY_STORE_URL='https://famistore.famiport.com.tw/famistore/users/6344539/malls/6b13b05ef56952ae6c7c43f7';
const categories=['生活與成長故事','飲食與食育','情緒與自我成長','親情與人際關係','自然生態與動物','地理文化與知識','兒童新詩','節慶與想像故事'];
const $=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>`NT$${Number(value||0).toLocaleString('zh-TW')}`;
const placeholder='assets/book-placeholder.svg';
let catalog=[];
const CART_KEY='xiaoshujia-selection-v1';
let cart=new Set();

function init(){
  catalog=Array.isArray(window.INITIAL_CATALOG)?window.INITIAL_CATALOG:[];
  try{cart=new Set(JSON.parse(localStorage.getItem(CART_KEY)||'[]').map(String));}catch{cart=new Set();}
  $('categoryFilter').innerHTML=`<option value="">全部分類</option>${categories.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')}`;
  $('searchInput').addEventListener('input',render);
  $('categoryFilter').addEventListener('change',render);
  $('productGrid').addEventListener('click',e=>{
    const button=e.target.closest('[data-detail]');
    if(button)openDetail(button.dataset.detail);
    const add=e.target.closest('[data-add-cart]');
    if(add){e.preventDefault();toggleCart(add.dataset.addCart);}
  });
  $('detailClose').addEventListener('click',()=>$('productDialog').close());
  $('cartOpen').addEventListener('click',openCart);
  $('cartClose').addEventListener('click',()=>$('cartDialog').close());
  document.querySelector('[data-open-cart]').addEventListener('click',openCart);
  $('cartItems').addEventListener('click',e=>{
    const remove=e.target.closest('[data-remove-cart]');
    if(remove)toggleCart(remove.dataset.removeCart);
  });
  $('productDetail').addEventListener('click',e=>{
    const add=e.target.closest('[data-add-cart]');
    if(add){e.preventDefault();toggleCart(add.dataset.addCart);}
  });
  $('cartDialog').addEventListener('click',e=>{if(e.target===$('cartDialog'))$('cartDialog').close();});
  render();
  renderCart();
}

function filteredCatalog(){
  const query=$('searchInput').value.trim().toLocaleLowerCase();
  const category=$('categoryFilter').value;
  return catalog.filter(p=>`${p.title} ${p.author||''} ${p.id}`.toLocaleLowerCase().includes(query)&&(!category||p.category===category));
}

function render(){
  const items=filteredCatalog();
  $('resultCount').textContent=`${items.length} 本繪本`;
  $('emptyState').hidden=items.length>0;
  $('productGrid').innerHTML=items.map(p=>`<article class="product-card">
    <button class="cover-button" data-detail="${esc(p.id)}" type="button" aria-label="查看 ${esc(p.title)} 詳情"><div class="cover-wrap"><img src="${esc(p.image||placeholder)}" alt="${esc(p.title)}封面" loading="lazy"><span class="book-id">NO. ${esc(p.id)}</span></div></button>
    <div class="product-meta"><span class="category-label">${esc(p.category)}</span><button class="title-button" data-detail="${esc(p.id)}" type="button">${esc(p.title)}</button><p class="author-line">作者｜${esc(p.author||'待確認')}</p><p class="summary-line">${esc(p.summary||'故事摘要待核對')}</p><p class="condition-line">書況｜${esc(p.condition||'待確認')}</p><div class="product-buy"><span class="price">${money(p.price)} <small>參考價</small></span><button class="add-button ${cart.has(String(p.id))?'is-added':''}" data-add-cart="${esc(p.id)}" type="button">${cart.has(String(p.id))?'已加入 ✓':'加入選書清單 +'}</button></div></div>
  </article>`).join('');
}

function openDetail(id){
  const p=catalog.find(item=>String(item.id)===String(id));
  if(!p)return;
  const sourceLink=p.summaryUrl?`<a href="${esc(p.summaryUrl)}" target="_blank" rel="noopener noreferrer">${esc(p.summarySource||'書目摘要來源')} ↗</a>`:esc(p.summarySource||'摘要待核對');
  const goodbuyUrl=p.goodbuyUrl||GOODBUY_STORE_URL;
  const added=cart.has(String(p.id));
  $('productDetail').innerHTML=`<div class="detail-layout"><div class="detail-image"><img src="${esc(p.image||placeholder)}" alt="${esc(p.title)}封面"></div><div class="detail-copy"><p class="eyebrow">書目編號 ${esc(p.id)}</p><p class="category-label">${esc(p.category)}</p><h2>${esc(p.title)}</h2><p>作者｜${esc(p.author||'待確認')}</p><section class="bibliography-summary"><h3>書目大綱</h3><p>${esc(p.summary||'故事摘要待核對')}</p><p class="summary-source">摘要依據｜${sourceLink}${p.summaryNeedsReview?'　（初步整理，內容待核對）':''}</p></section><p>書況｜${esc(p.condition||'待確認')}</p>${p.conditionNote?`<p>瑕疵說明｜${esc(p.conditionNote)}</p>`:''}<strong class="detail-price">${money(p.price)} <small>頁面參考價</small></strong><p class="field-note">先將繪本加入本網站選書清單；之後逐本開啟好賣+確認最新價格與庫存。</p><button class="button button-dark" data-add-cart="${esc(p.id)}" type="button">${added?'已加入選書清單 ✓':'加入選書清單 +'}</button></div></div>`;
  $('productDialog').showModal();
}

function toggleCart(id){
  id=String(id);
  const detailWasOpen=$('productDialog').open;
  cart.has(id)?cart.delete(id):cart.add(id);
  try{localStorage.setItem(CART_KEY,JSON.stringify([...cart]));}catch{}
  render();renderCart();
  if(detailWasOpen)openDetail(id);
}

function openCart(){renderCart();$('cartDialog').showModal();}

function renderCart(){
  const items=[...cart].map(id=>catalog.find(p=>String(p.id)===id)).filter(Boolean);
  $('cartCount').textContent=String(items.length);
  $('cartEmpty').hidden=items.length>0;
  $('cartItems').innerHTML=items.map(p=>`<article class="cart-item"><img src="${esc(p.image||placeholder)}" alt=""><div class="cart-item-copy"><strong>${esc(p.title)}</strong><span>書目編號 ${esc(p.id)}｜頁面參考價 ${money(p.price)}</span><div class="cart-item-actions"><a class="button button-dark" href="${esc(p.goodbuyUrl||GOODBUY_STORE_URL)}" target="_blank" rel="noopener noreferrer">${p.goodbuyUrl?'開啟此書好賣+商品 ↗':'前往好賣+賣場找此書 ↗'}</a><button class="text-button" type="button" data-remove-cart="${esc(p.id)}">移除</button></div></div></article>`).join('');
}

init();
