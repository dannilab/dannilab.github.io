let cloudClient;
function cloud(){
 if(cloudClient)return cloudClient;
 const c=window.LAB_CONFIG;
 if(!c?.supabaseUrl||!c.publishableKey)throw Error('网站尚未连接内容服务，请由管理员完成初始化。');
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(c.supabaseUrl))throw Error('内容服务地址格式不正确');
 if(c.publishableKey.startsWith('sb_secret_'))throw Error('不能在网页使用服务端密钥');
 if(c.publishableKey.startsWith('eyJ')){try{const payload=JSON.parse(atob(c.publishableKey.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(payload.role!=='anon')throw Error('not anon')}catch{throw Error('只能使用 publishable key 或 anon key，不能使用 service_role key')}}
 if(!window.supabase)throw Error('登录组件加载失败，请检查网络并刷新');
 cloudClient=window.supabase.createClient(c.supabaseUrl,c.publishableKey);
 return cloudClient;
}
async function result(promise){const {data,error}=await promise;if(error)throw Error(error.message);return data}
const unpack=x=>({...x.body,id:x.id,kind:x.kind,version:x.version});
async function cloudApi(url,method='GET',data){
 const c=cloud();
 if(url==='public')return (await result(c.from('lab_items').select('*').order('created_at'))).map(unpack);
 if(url==='me'){
  const {data:{session},error}=await c.auth.getSession();if(error)throw error;if(!session)return null;
  const access=await result(c.from('lab_access').select('role,member_id').eq('user_id',session.user.id).maybeSingle());
  return {id:session.user.id,username:session.user.email,role:access?.role||'pending',member:access?.member_id};
 }
 if(url==='login')return result(c.auth.signInWithPassword({email:data.username,password:data.password}));
 if(url==='logout')return result(c.auth.signOut());
 if(url==='password'){
  const {data:{user}}=await c.auth.getUser();if(!user)throw Error('请先登录');
  await result(c.auth.signInWithPassword({email:user.email,password:data.old}));
  await result(c.auth.updateUser({password:data.password}));return result(c.auth.signOut());
 }
 if(url==='upload'){
  const {data:{user}}=await c.auth.getUser();if(!user)throw Error('请先登录');
  const bytes=Uint8Array.from(atob(data.data),c=>c.charCodeAt(0));if(bytes.length>5*1024*1024)throw Error('图片不能超过 5 MB');
  const hex=Array.from(bytes.slice(0,8),n=>n.toString(16).padStart(2,'0')).join('');
  const ascii=(a,b)=>new TextDecoder().decode(bytes.slice(a,b));
  const ext=hex==='89504e470d0a1a0a'?'png':hex.startsWith('ffd8ff')?'jpg':/^GIF8[79]a$/.test(ascii(0,6))?'gif':ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP'?'webp':null;
  if(!ext)throw Error('请选择 PNG、JPEG、GIF 或 WebP 图片');
  const key=user.id+'/'+crypto.randomUUID()+'.'+ext;
  await result(c.storage.from('lab-images').upload(key,bytes,{contentType:'image/'+(ext==='jpg'?'jpeg':ext),upsert:false}));
  return {src:c.storage.from('lab-images').getPublicUrl(key).data.publicUrl};
 }
 if(url==='users'&&method==='GET')return result(c.rpc('lab_list_accounts'));
 if(url==='users'&&method==='POST')return result(c.rpc('lab_bind_account',{target_user:data.user_id,target_member:data.member}));
 if(url.startsWith('users/')&&method==='DELETE')return result(c.rpc('lab_revoke_account',{target_user:url.split('/').pop()}));
 if(url.startsWith('items')){
  const key=url.split('/')[1]||null;
  if(method==='DELETE')return result(c.rpc('lab_delete_item',{item_id:key}));
  if(method==='PUT'||method==='POST')return result(c.rpc('lab_save_item',{item_id:key,item_kind:data.kind,item_body:data,expected_version:data.version||null}));
 }
 throw Error('不支持的操作');
}
function safeLink(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
function cloudLogin(){
 app.innerHTML='<form class="login"><div class="eyebrow">DANNI LAB / WORKSPACE</div><h1>成员登录</h1><p class="muted">使用你自己的邮箱和网站密码。</p><label for="username">邮箱</label><input id="username" name="username" type="email" required autocomplete="username"><label for="password">密码</label><input id="password" name="password" type="password" minlength="12" maxlength="128" required autocomplete="current-password"><p class="error" role="alert"></p><button type="submit">登录</button><div id="signup"></div><p class="hint">首次使用请注册并验证邮箱，然后由管理员绑定你的成员页面。这里不使用管理员的 GitHub 密码。</p><a href="./">← 返回主页</a></form>';
 const f=app.querySelector('form');
 f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{await cloudApi('login','POST',Object.fromEntries(new FormData(f)));await refresh();dashboard()}catch(e){f.querySelector('.error').textContent=e.message}finally{b.disabled=false}};
 f.querySelector('#signup').append(button('首次注册',async()=>{
  if(!f.reportValidity())return;const values=Object.fromEntries(new FormData(f));
  await result(cloud().auth.signUp({email:values.username,password:values.password,options:{emailRedirectTo:new URL('?view=manage',location.href).href}}));
  toast('注册请求已提交，请检查邮箱验证邮件；验证后联系管理员绑定页面。');
 },'secondary'));
}
async function cloudUsersPanel(){
 const accounts=await api('users'),panel=document.querySelector('#panel');
 panel.innerHTML='<h2>学生页面权限</h2><p class="notice">学生先注册并验证邮箱，再在这里绑定成员页面。撤销权限后立即失去编辑和上传权限，个人页面仍保留。</p><div id="account-list"></div><h3>绑定学生页面</h3><form><label>已验证邮箱<select name="user_id" required><option value="">请选择</option>'+accounts.filter(u=>!u.role).map(u=>`<option value="${esc(u.id)}">${esc(u.username)}</option>`).join('')+'</select></label><label>成员页面<select name="member" required><option value="">请选择</option>'+list('members').filter(m=>!accounts.some(a=>a.member===m.id)).map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')+'</select></label><p class="error" role="alert"></p><button>保存绑定</button></form>';
 for(const u of accounts.filter(u=>u.role==='student')){const r=document.createElement('div');r.className='row';r.innerHTML=`<div>${esc(u.username)}<br><small>${esc(items.find(m=>m.id===u.member)?.name)}</small></div>`;r.append(button('撤销编辑权限',async()=>{if(!confirm('撤销此人的编辑和上传权限？'))return;await api('users/'+u.id,'DELETE',{});await cloudUsersPanel()},'danger'));panel.querySelector('#account-list').append(r)}
 panel.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target;try{await api('users','POST',Object.fromEntries(new FormData(f)));toast('已绑定');await cloudUsersPanel()}catch(e){f.querySelector('.error').textContent=e.message}};
}
