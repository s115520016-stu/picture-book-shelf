const GOODBUY_STORE_URL='https://famistore.famiport.com.tw/users/6344539';
const CATEGORIES=['情緒與自我成長','生活與成長故事','自然生態與動物','飲食教育','地理文化與知識','兒童新詩','節慶與想像故事','親情與人際關係'];
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
const money=v=>`NT$${Number(v||0).toLocaleString('zh-TW')}`;
const PLACEHOLDER='assets/book-placeholder.svg';
const CART_KEY='xiaoshujia-selection-v1';
const DRAFT_KEY='xiaoshujia-seller-draft-v1';

let catalog=[];
let cart=new Set();
let activeCategory='';
let sellerMode=false;

function loadCatalog(){
  const base=Array.isArray(window.INITIAL_CATALOG)?window.INITIAL_CATALOG:[];
  try{
    const draft=JSON.parse(localStorage.getItem(DRAFT_KEY)||'null');
    if(Array.isArray(draft)&&draft.length)return draft;
  }catch(e){}
  return base.map(b=>({...b}));
}
function saveDraft(){try{localStorage.setItem(DRAFT_KEY,JSON.stringify(catalog));}catch(e){}}
function saveCart(){try{localStorage.setItem(CART_KEY,JSON.stringify([...cart]));}catch(e){}}

function dailyFeature(){
  if(!catalog.length)return null;
  const now=new Date();
  // 2026/12/12–12/25：五本聖誕書輪流登場
  if(now.getFullYear()===2026&&now.getMonth()===11&&now.getDate()>=12&&now.getDate()<=25){
    const xmas=['102','64','104','67','99'].map(id=>catalog.find(b=>String(b.id)===id)).filter(b=>b&&!b.sold);
    if(xmas.length)return xmas[(now.getDate()-12)%xmas.length];
  }
  const seed=now.getFullYear()*372+(now.getMonth()+1)*31+now.getDate();
  let idx=seed%catalog.length;
  // 有明顯瑕疵的書不擔任首頁精選，往後順延一本
  for(let n=0;n<catalog.length&&(catalog[idx].sold||String(catalog[idx].condition||'').includes('明顯瑕疵'));n++)idx=(idx+1)%catalog.length;
  return catalog[idx];
}
function renderFeature(){
  const b=dailyFeature();if(!b)return;
  $('heroFeature').innerHTML=`
    <div class="feature-frame"><img src="${esc(b.image||PLACEHOLDER)}" alt="${esc(b.title)}封面"></div>
    <figcaption>
      <p class="feature-label">今日精選・每日更換</p>
      <p class="feature-title">${esc(b.title)}</p>
      <p class="feature-sub">${esc(b.author||'')}　${esc(b.publisher||'')}　${esc(b.age||'')}</p>
      <p class="feature-quote">「${esc((b.summary||'').slice(0,42))}${(b.summary||'').length>42?'…':''}」</p>
      <button class="feature-link" type="button" data-detail="${esc(b.id)}">看看這本書</button>
    </figcaption>`;
}

function renderTabs(){
  const tabs=['',...CATEGORIES];
  $('categoryTabs').innerHTML=tabs.map(c=>
    `<button type="button" data-cat="${esc(c)}" class="${c===activeCategory?'active':''}">${c||'全部分類'}</button>`).join('');
}

function filtered(){
  const q=$('searchInput').value.trim().toLocaleLowerCase();
  return catalog.filter(b=>{
    const hay=`${b.title} ${b.author||''} ${b.publisher||''} ${b.id}`.toLocaleLowerCase();
    return (!q||hay.includes(q))&&(!activeCategory||b.category===activeCategory);
  });
}

function tagRow(b){
  const tags=[];
  if(b.age)tags.push(`<span class="tag">${esc(b.age)}</span>`);
  if(b.sold)tags.push(`<span class="tag sold-tag">已售出</span>`);
  if(b.condition)tags.push(`<span class="tag condition">書況｜${esc(b.condition)}</span>`);
  tags.push(`<span class="tag">${esc(b.category)}</span>`);
  return `<p class="tag-row">${tags.join('')}</p>`;
}

function render(){
  renderTabs();
  const items=filtered();
  $('resultCount').textContent=`${items.length} 本繪本`;
  $('emptyState').hidden=items.length>0;
  $('bookList').innerHTML=items.map(b=>`
    <article class="book-item ${b.sold?'is-sold':''}">
      <button class="cover-btn" type="button" data-detail="${esc(b.id)}" aria-label="查看 ${esc(b.title)} 詳情">
        <img src="${esc(b.image||PLACEHOLDER)}" alt="${esc(b.title)}封面" loading="lazy">
      </button>
      <div>
        <p class="book-no num">NO. ${esc(b.id)}</p>
        <button class="book-title" type="button" data-detail="${esc(b.id)}">${esc(b.title)}</button>
        <p class="book-byline">${esc(b.author||'')}${b.publisher?`　・　${esc(b.publisher)}`:''}</p>
        <p class="book-summary">${esc(b.summary||'')}</p>
        ${tagRow(b)}
        <div class="book-actions">
          <span class="price num">${money(b.price)}<small>參考價</small></span>
          ${b.sold?'<span class="sold-note">已售出</span>':`<button class="add-btn ${cart.has(String(b.id))?'is-added':''}" type="button" data-add="${esc(b.id)}">${cart.has(String(b.id))?'已加入清單':'加入選書清單'}</button>`}
          ${sellerMode?`<button class="edit-btn" type="button" data-edit="${esc(b.id)}">編輯</button>`:''}
        </div>
      </div>
    </article>`).join('');
  renderFeature();
  renderCart();
}

function openDetail(id,editing=false){
  const b=catalog.find(x=>String(x.id)===String(id));if(!b)return;
  const added=cart.has(String(b.id));
  $('detailBody').innerHTML=`
    <div class="detail-layout">
      <img src="${esc(b.image||PLACEHOLDER)}" alt="${esc(b.title)}封面">
      <div class="detail-copy">
        <p class="book-no num">NO. ${esc(b.id)}　${esc(b.category)}</p>
        <h2>${esc(b.title)}</h2>
        <p class="book-byline">${esc(b.author||'')}${b.publisher?`　・　${esc(b.publisher)}`:''}</p>
        ${tagRow(b)}
        <section class="detail-summary">
          <h3>共讀導讀</h3>
          <p>${esc(b.summary||'')}</p>
          ${b.summaryUrl?`<p class="source-line">書目資料來源｜<a href="${esc(b.summaryUrl)}" target="_blank" rel="noopener noreferrer">${esc(b.summarySource||'出版社書目頁')} ↗</a></p>`:''}
        </section>
        <p class="detail-price num">${money(b.price)} <small style="color:var(--muted);font-size:13px">頁面參考價，庫存以好賣+為準</small></p>
        <div class="detail-actions">
          ${b.sold?'<span class="sold-note">已售出，謝謝喜歡這本書</span>':`<button class="add-btn ${added?'is-added':''}" type="button" data-add="${esc(b.id)}">${added?'已加入清單':'加入選書清單'}</button>`}
          <a class="goodbuy-link" href="${esc(b.goodbuyUrl||GOODBUY_STORE_URL)}" target="_blank" rel="noopener noreferrer">開啟此書好賣+商品 ↗</a>
          ${sellerMode&&!editing?`<button class="edit-btn" type="button" data-edit="${esc(b.id)}">編輯這本</button>`:''}
        </div>
        ${sellerMode&&editing?editFormHtml(b):''}
      </div>
    </div>`;
  const dlg=$('detailDialog');
  if(!dlg.open)dlg.showModal();
  if(editing)bindEditForm(b);
}

function editFormHtml(b){
  const catOptions=CATEGORIES.map(c=>`<option value="${esc(c)}" ${c===b.category?'selected':''}>${esc(c)}</option>`).join('');
  return `
  <form class="edit-form" id="editForm">
    <label>書名<input name="title" value="${esc(b.title)}"></label>
    <label>分類<select name="category">${catOptions}</select></label>
    <label>作者／創作者<input name="author" value="${esc(b.author||'')}"></label>
    <label>出版社<input name="publisher" value="${esc(b.publisher||'')}"></label>
    <label>適讀年齡<input name="age" value="${esc(b.age||'')}" placeholder="如 3-6歲親子共讀"></label>
    <label>書況<input name="condition" value="${esc(b.condition||'')}"></label>
    <label>販售狀態<select name="sold"><option value="" ${b.sold?'':'selected'}>販售中</option><option value="1" ${b.sold?'selected':''}>已售出</option></select></label>
    <label>價格（NT$）<input name="price" type="number" min="0" value="${esc(b.price||150)}"></label>
    <label>好賣+商品連結<input name="goodbuyUrl" value="${esc(b.goodbuyUrl||'')}"></label>
    <label class="wide">書籍介紹／共讀導讀<textarea name="summary">${esc(b.summary||'')}</textarea></label>
    <div class="edit-actions">
      <button class="primary-btn" type="submit" style="margin:0">儲存修改</button>
      <span class="saved-note" id="savedNote"></span>
    </div>
  </form>`;
}

function bindEditForm(b){
  $('editForm').addEventListener('submit',e=>{
    e.preventDefault();
    const fd=new FormData(e.target);
    for(const k of ['title','category','author','publisher','age','condition','goodbuyUrl','summary'])b[k]=String(fd.get(k)||'').trim();
    b.price=Number(fd.get('price')||150);
    if(fd.get('sold'))b.sold=true;else delete b.sold;
    saveDraft();
    render();
    openDetail(b.id,true);
    const note=$('savedNote');if(note)note.textContent='已儲存到這台裝置，匯出檔案上傳 GitHub 後正式生效。';
  });
}

function toggleCart(id){
  id=String(id);
  cart.has(id)?cart.delete(id):cart.add(id);
  saveCart();render();
  if($('detailDialog').open)openDetail(id,sellerMode&&!!$('editForm'));
}

function renderCart(){
  const items=[...cart].map(id=>catalog.find(b=>String(b.id)===id)).filter(Boolean);
  $('cartCount').textContent=String(items.length);
  $('cartEmpty').hidden=items.length>0;
  $('cartItems').innerHTML=items.map(b=>`
    <article class="cart-item">
      <img src="${esc(b.image||PLACEHOLDER)}" alt="">
      <div><strong>${esc(b.title)}</strong><span class="num">NO. ${esc(b.id)}｜${money(b.price)}｜${esc(b.age||'')}</span></div>
      <div class="cart-item-actions">
        <a href="${esc(b.goodbuyUrl||GOODBUY_STORE_URL)}" target="_blank" rel="noopener noreferrer">開啟此書好賣+商品 ↗</a>
        <button type="button" data-remove="${esc(b.id)}">移除</button>
      </div>
    </article>`).join('');
}

function download(filename,content,type){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function exportCatalogJs(){
  download('catalog-data.js',`window.INITIAL_CATALOG = ${JSON.stringify(catalog)};\n`,'text/javascript');
}
function exportJson(){
  download('catalog.json',JSON.stringify(catalog,null,2),'application/json');
}


const TOKEN_KEY='xiaoshujia-github-token-v1';
async function publishToGitHub(){
  let token='';
  try{token=localStorage.getItem(TOKEN_KEY)||'';}catch(e){}
  if(!token){
    token=prompt('第一次發佈需要 GitHub 存取權杖。\n\n建立方式：GitHub → Settings → Developer settings → Fine-grained tokens → 只選 picture-book-shelf repo、Contents 權限設 Read and write。\n\n把權杖貼在這裡（只會存在這台裝置）：');
    if(!token)return;
    try{localStorage.setItem(TOKEN_KEY,token.trim());}catch(e){}
    token=token.trim();
  }
  const btn=$('publishBtn');const old=btn.textContent;btn.disabled=true;btn.textContent='發佈中…';
  try{
    const api='https://api.github.com/repos/s115520016-stu/picture-book-shelf/contents/catalog-data.js';
    const headers={Authorization:`Bearer ${token}`,Accept:'application/vnd.github+json'};
    const cur=await fetch(api,{headers});
    if(!cur.ok)throw new Error(cur.status===401||cur.status===403?'權杖無效或權限不足，請確認權杖只授權 picture-book-shelf 且 Contents 為 Read and write。':`讀取失敗（${cur.status}）`);
    const {sha}=await cur.json();
    const content=btoa(unescape(encodeURIComponent(`window.INITIAL_CATALOG = ${JSON.stringify(catalog)};\n`)));
    const res=await fetch(api,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},
      body:JSON.stringify({message:'Update catalog from seller mode',content,sha})});
    if(!res.ok)throw new Error(`發佈失敗（${res.status}），修改仍存在這台裝置，可改用匯出檔案手動上傳。`);
    try{localStorage.removeItem(DRAFT_KEY);}catch(e){}
    alert('發佈成功！網站約 1-2 分鐘後更新，重新整理頁面即可看到。');
  }catch(err){
    if(/權杖/.test(err.message)){try{localStorage.removeItem(TOKEN_KEY);}catch(e){}}
    alert(err.message||'發佈失敗，修改仍存在這台裝置。');
  }finally{btn.disabled=false;btn.textContent=old;}
}

function setSellerMode(on){
  sellerMode=on;
  $('sellerBar').hidden=!on;
  $('sellerBtn').textContent=on?'賣家管理中':'賣家登入';
  render();
}

function init(){
  if(!new URLSearchParams(location.search).has('seller'))$('sellerBtn').hidden=true;
  catalog=loadCatalog();
  try{cart=new Set(JSON.parse(localStorage.getItem(CART_KEY)||'[]').map(String));}catch(e){cart=new Set();}
  $('searchInput').addEventListener('input',render);
  $('categoryTabs').addEventListener('click',e=>{
    const btn=e.target.closest('[data-cat]');if(!btn)return;
    activeCategory=btn.dataset.cat;render();
  });
  document.body.addEventListener('click',e=>{
    const detail=e.target.closest('[data-detail]');
    if(detail&&!e.target.closest('[data-add],[data-edit]'))openDetail(detail.dataset.detail);
    const add=e.target.closest('[data-add]');
    if(add)toggleCart(add.dataset.add);
    const edit=e.target.closest('[data-edit]');
    if(edit)openDetail(edit.dataset.edit,true);
    const remove=e.target.closest('[data-remove]');
    if(remove)toggleCart(remove.dataset.remove);
  });
  $('detailClose').addEventListener('click',()=>$('detailDialog').close());
  $('cartOpen').addEventListener('click',()=>{renderCart();$('cartDialog').showModal();});
  $('cartClose').addEventListener('click',()=>$('cartDialog').close());
  $('sellerBtn').addEventListener('click',()=>{
    if(sellerMode){window.scrollTo({top:0,behavior:'smooth'});return;}
    $('sellerDialog').showModal();
  });
  $('sellerClose').addEventListener('click',()=>$('sellerDialog').close());
  $('sellerEnterBtn').addEventListener('click',()=>{$('sellerDialog').close();setSellerMode(true);});
  $('sellerExitBtn').addEventListener('click',()=>setSellerMode(false));
  $('publishBtn').addEventListener('click',publishToGitHub);
  $('exportBtn').addEventListener('click',exportCatalogJs);
  $('exportJsonBtn').addEventListener('click',exportJson);
  $('resetDraftBtn').addEventListener('click',()=>{
    if(!confirm('確定捨棄這台裝置上的所有編輯，回到網站目前版本？'))return;
    try{localStorage.removeItem(DRAFT_KEY);}catch(e){}
    catalog=loadCatalog();render();
  });
  for(const id of ['detailDialog','cartDialog','sellerDialog']){
    $(id).addEventListener('click',e=>{if(e.target===$(id))$(id).close();});
  }
  render();
}
init();
