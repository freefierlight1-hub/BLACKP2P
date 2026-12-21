import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut, reauthenticateWithPopup} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getDatabase,ref,get,set,update,push,onValue,runTransaction,remove,query,orderByChild,equalTo,limitToLast} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

const app=initializeApp({apiKey:"AIzaSyAR9wR9J8Qh1Git78zIT4pc6VVWIKemN40",authDomain:"blackp2p.firebaseapp.com",databaseURL:"https://blackp2p-default-rtdb.firebaseio.com",projectId:"blackp2p",storageBucket:"blackp2p.firebasestorage.app",messagingSenderId:"875717005059",appId:"1:875717005059:web:4e91211f751dddf7a2e336"});
const auth=getAuth(app),db=getDatabase(app),R=p=>ref(db,p);

const WORKER_URL = "https://late-haze-3fe4.freefierlight1.workers.dev";

const $=id=>document.getElementById(id);
window.$ = $; 

const Security = {
  amount(v,min=1,max=100000000){const n=Math.round(Number(v));if(!Number.isFinite(n)||n<min||n>max)throw new Error(`المبلغ غير صالح`);return n},
  text(v,min=1,max=500){v=String(v||'').trim();if(v.length<min||v.length>max)throw new Error(`النص يجب أن يكون بين ${min} و ${max} حرفاً`);return v},
  file(f){if(!f||!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>8e6)throw new Error('الملف يجب أن يكون صورة JPG/PNG/WebP بحجم أقصى 8MB');return f},
  chat(t){if(/(whats|telegram|واتس|تيليجرام|تلجرام|\d{10,}|\S+@\S+\.\S+)/i.test(t))throw new Error('ممنوع مشاركة وسائل تواصل خارج المنصة');return t},
  hits:{},
  limit(k,max,ms){const n=Date.now(),a=(this.hits[k]||[]).filter(t=>n-t<ms);if(a.length>=max)throw new Error('تجاوزت الحد المسموح، حاول لاحقاً');a.push(n);this.hits[k]=a},
  esc:s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  img: a => { if (!a) return []; let arr = typeof a === 'string' ? [a] : Object.values(a); return arr.filter(x => typeof x === 'string' && (x.startsWith('http') || /^data:image\/(jpeg|png|webp);base64,/.test(x))); }
};
Security.safeUrl = u => typeof u === 'string' && /^https:\/\/([a-z0-9-]+\.)?ibb\.co\/[A-Za-z0-9_\-\/.]+$/i.test(u);
Security.img = a => { if (!a) return []; const arr = typeof a === 'string' ? [a] : Object.values(a); return arr.filter(Security.safeUrl); };
const E=Security.esc;
const APP_VERSION='1.6.3';
window.APP_VERSION=APP_VERSION;

const ok=t=>Swal.fire({icon:'success',title:t,timer:1400,showConfirmButton:false});
const bad=e=>e && e.message==='CANCEL' ? 0 : Swal.fire({icon:'error',title:'تعذر التنفيذ',text:e.message||String(e)});
const ask=t=>Swal.fire({icon:'question',title:t,showCancelButton:true,confirmButtonText:'نعم، متأكد',cancelButtonText:'إلغاء'}).then(r=>r.isConfirmed);

const requireAuth = () => {
    if (!me) {
        bad(new Error('انتهت الجلسة أو أنك غير مسجل. يرجى تحديث الصفحة وتسجيل الدخول.'));
        return false;
    }
    return true;
};

const form=(title,html,fn,btn='إرسال')=>Swal.fire({
  title,html,
  showCancelButton:true,
  confirmButtonText:btn,
  cancelButtonText:'إلغاء',
  preConfirm:async()=>{
    try{
      const cbtn = Swal.getConfirmButton();
      cbtn.disabled = true;
      cbtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري المعالجة...';
      await fn();
      return true;
    }catch(e){
      const cbtn = Swal.getConfirmButton();
      cbtn.disabled = false;
      cbtn.innerHTML = btn;
      Swal.showValidationMessage(e.message);
      return false;
    }
  }
});

const inp=(id,ph,t='text')=>`<input id="${id}" type="${t}" placeholder="${ph}">`;

const compressToBlob = (f, text = 'DAMAN P2P') => new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => {
        const s = Math.min(1, 800 / Math.max(i.width, i.height));
        const c = document.createElement('canvas');
        c.width = i.width * s; c.height = i.height * s;
        const ctx = c.getContext('2d');
        ctx.drawImage(i, 0, 0, c.width, c.height);
        ctx.font = 'bold 20px Cairo, sans-serif';
        ctx.fillStyle = 'rgba(24, 24, 27, 0.2)';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, c.width / 2, c.height / 2);
        const type = c.toDataURL('image/webp').indexOf('data:image/webp') === 5 ? 'image/webp' : 'image/jpeg';
        c.toBlob((blob) => res(blob), type, 0.7); 
    };
    i.onerror = () => rej(new Error('تعذر قراءة الصورة'));
    i.src = URL.createObjectURL(f);
});

const img = async f => {
    const file = Security.file(f);
    const blob = await compressToBlob(file);
    const formData = new FormData();
    formData.append('image', blob, 'image.jpg');
    const idToken = await auth.currentUser.getIdToken();
    const res = await fetch(WORKER_URL + "/upload", { method: 'POST', headers: { 'Authorization': 'Bearer ' + idToken }, body: formData });
    const data = await res.json();
    if (data.success) return data.url;
    throw new Error(data.error || 'فشل رفع الصورة، حاول مرة أخرى.');
};

const ago=t=>{const m=(Date.now()-t)/6e4;return m<1?'الآن':m<60?`${m|0}د`:m<1440?`${m/60|0}س`:`${m/1440|0}ي`};
const timeOnly=t=>new Date(t).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});
const notify=(uid,title,body,type='info',extra={})=>{if(uid)set(push(R('notifications/'+uid)),{title,body,type,popup:false,read:false,createdAt:Date.now(),...extra})};
const initials=n=>{n=String(n||'?').trim();const a=n.split(' ');return (a[0]?.[0]||'?')+(a[1]?.[0]||'')};

let me=null,isAdmin=false,S={},P={},N={},T={},S_PRO={},view='feed',VS='',OT='run',OD=[],MP=[],U=[],GU=[],shown=new Set(),F={q:'',game:'',sort:'new'};
let maintenanceActive=false, settingsLoaded=false, userLoaded=false, initialized=false;
let pendingPostId = new URLSearchParams(window.location.search).get('post');
let refCode = new URLSearchParams(window.location.search).get('ref');
let feedLimit = 20;

// ✅ متغير لحفظ مكان التمرير
const scrollPositions = {};

const clearU = () => { U.forEach(f => f()); U = []; };
const CHW = new Map(), CHD = new Map(), CHWsub = new Set(), shownDeal = new Set(); const clearGU = () => { GU.forEach(f => f()); GU = []; CHW.clear(); CHD.clear(); CHWsub.clear(); shownDeal.clear(); };

document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
});

// =========================================
// المعرض العمودي ونظام التكبير
// =========================================
window.openCustomGallery = (ph) => {
    if(ph.length === 0) return;
    const overlay = document.createElement('div');
    overlay.className = 'custom-gallery-overlay';
    overlay.innerHTML = `
        <div class="custom-gallery-header">
            <div class="custom-gallery-close" onclick="this.parentElement.parentElement.remove()"><i class="fa-solid fa-xmark"></i></div>
        </div>
        ${ph.map(img => `<img src="${img}" class="custom-gallery-img" onclick="openCustomZoom('${img}')" loading="lazy">`).join('')}
    `;
    document.body.appendChild(overlay);
};

window.openCustomZoom = (url) => {
    let scale = 1;
    let isDragging = false;
    let startX, startY;
    let translateX = 0, translateY = 0;
    let initialDist = 0;

    const overlay = document.createElement('div');
    overlay.className = 'custom-zoom-overlay';
    overlay.innerHTML = `
        <div style="position:absolute; top:20px; right:20px; color:white; font-size:24px; cursor:pointer; z-index:10; background:rgba(0,0,0,0.5); width:40px; height:40px; display:flex; align-items:center; justify-content:center; border-radius:50%;" onclick="event.stopPropagation(); this.parentElement.remove()"><i class="fa-solid fa-xmark"></i></div>
        <img src="${url}" class="custom-zoom-img">
    `;
    document.body.appendChild(overlay);
    const imgEl = overlay.querySelector('img');
    
    const updateTransform = () => {
        imgEl.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
    };

    imgEl.addEventListener('mousedown', (e) => {
        isDragging = true; startX = e.clientX - translateX; startY = e.clientY - translateY;
        imgEl.style.cursor = 'grabbing'; imgEl.style.transition = 'none';
    });
    window.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        translateX = e.clientX - startX; translateY = e.clientY - startY; updateTransform();
    });
    window.addEventListener('mouseup', () => {
        isDragging = false; imgEl.style.cursor = 'grab'; imgEl.style.transition = 'transform 0.1s ease-out';
    });

    let lastTap = 0;
    imgEl.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            const currentTime = new Date().getTime(); const tapLength = currentTime - lastTap;
            if (tapLength < 300 && tapLength > 0) {
                e.preventDefault();
                if (scale === 1) { scale = 2.5; } else { scale = 1; translateX = 0; translateY = 0; }
                updateTransform(); lastTap = 0; return;
            }
            lastTap = currentTime; isDragging = true;
            startX = e.touches[0].clientX - translateX; startY = e.touches[0].clientY - translateY;
            imgEl.style.transition = 'none';
        } else if (e.touches.length === 2) {
            isDragging = false;
            initialDist = Math.hypot(e.touches[0].pageX - e.touches[1].pageX, e.touches[0].pageY - e.touches[1].pageY);
        }
    });
    imgEl.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && isDragging) {
            e.preventDefault();
            translateX = e.touches[0].clientX - startX; translateY = e.touches[0].clientY - startY; updateTransform();
        } else if (e.touches.length === 2) {
            e.preventDefault();
            const dist = Math.hypot(e.touches[0].pageX - e.touches[1].pageX, e.touches[0].pageY - e.touches[1].pageY);
            const scaleChange = dist / initialDist;
            scale = Math.max(1, Math.min(scale * scaleChange, 5)); updateTransform(); initialDist = dist;
        }
    });
    imgEl.addEventListener('touchend', () => {
        isDragging = false; imgEl.style.transition = 'transform 0.1s ease-out';
    });
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
};
// =========================================

// =========================================
// دالة الشارات
// =========================================
const getBadges = (user, isProOverride = false) => {
    if (!user) return '';
    let badges = [];
    const isPro = isProOverride || (user.isPro && (user.proUntil || 0) > Date.now());
    
    if (isPro) {
        badges.push('<span style="background:linear-gradient(135deg, #f59e0b, #ca8a04); color:#fff; padding:2px 6px; border-radius:6px; font-size:9px; font-weight:900; display:inline-flex; align-items:center; gap:3px; margin-right:4px; box-shadow:0 1px 3px rgba(202,138,4,0.4);" title="عضو VIP مميز"><i class="fa-solid fa-crown"></i> VIP</span>');
    }
    
    if (user.sellerVerified || user.verified) {
        badges.push('<span title="حساب موثق" style="color:#059669; margin-right:4px;"><i class="fa-solid fa-circle-check"></i></span>');
    }
    
    if ((user.completedDeals || 0) >= 50) {
        badges.push('<span title="خبير (50+ صفقة)" style="color:#ea580c; margin-right:4px;"><i class="fa-solid fa-star"></i></span>');
    }
    
    return badges.join('');
};

window.showTrust = (score, verified, deals, rating) => {
    Swal.fire({
        title: 'تفاصيل نسبة الثقة',
        html: `
        <div style="text-align:right; font-family:'Cairo'; font-size:13px;">
            <p style="margin-bottom:10px; color:var(--text-3);">يتم حساب نسبة الثقة بناءً على نشاط البائع في المنصة:</p>
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #eee; padding:8px 0;"><span>حساب موثق:</span> <b style="color:var(--success-tx)">${verified ? '+40%' : '0%'}</b></div>
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #eee; padding:8px 0;"><span>تقييم البائع (${rating}):</span> <b style="color:var(--info-tx)">+${Math.round((rating||0)/5*30)}%</b></div>
            <div style="display:flex; justify-content:space-between; border-bottom:1px solid #eee; padding:8px 0;"><span>عمر الحساب:</span> <b style="color:var(--warn-tx)">+30%</b></div>
            <div style="display:flex; justify-content:space-between; padding:12px 0; font-size:16px;"><b>النتيجة النهائية:</b> <b style="color:var(--success-solid);">${score}%</b></div>
        </div>`,
        confirmButtonText: 'حسناً'
    });
};

function showMaintenanceScreen(){
    $('nav').classList.add('hidden');
    $('app').innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:80vh;padding:20px;text-align:center">
      <div style="width:80px;height:80px;border-radius:22px;background:var(--warn-bg);border:2px solid var(--warn-bd);display:flex;align-items:center;justify-content:center;color:var(--warn-tx);font-size:36px;margin-bottom:20px"><i class="fa-solid fa-screwdriver-wrench"></i></div>
      <h1 style="font-size:20px;font-weight:900;color:var(--text);margin-bottom:8px">الموقع تحت الصيانة</h1>
      <p style="font-size:13px;color:var(--text-3);font-weight:700;margin-bottom:20px;max-width:340px">${E(S.maintenanceMessage || 'نعمل حالياً على تحسين الخدمة. سنعود قريباً.')}</p>
      ${me ? `<button class="btn btn-primary" onclick="logout()" style="padding:11px 24px">تسجيل الخروج</button>` : `<button class="btn btn-outline" onclick="signIn()" style="padding:11px 24px;font-size:11px"><i class="fa-solid fa-user-shield"></i> دخول المشرفين</button>`}
    </div>`;
}

function showSignInScreen(){
    $('nav').classList.add('hidden');
    $('app').innerHTML = `
    <style>
        .auth-container { display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:85vh; padding:20px; background: radial-gradient(circle at 50% 0%, #1a0b2e 0%, #0a0a0a 70%); position: relative; overflow: hidden; border-radius: 14px; margin-top: 10px; }
        .auth-glow { position:absolute; width:300px; height:300px; background:rgba(139, 92, 246, 0.2); filter:blur(80px); top:-50px; z-index:0; }
        .auth-logo { width:90px; height:90px; background:#18181b; border:2px solid #8b5cf6; border-radius:24px; display:flex; align-items:center; justify-content:center; font-size:40px; color:#fff; margin-bottom:20px; box-shadow: 0 0 30px rgba(139, 92, 246, 0.4); z-index:1; }
        .auth-title { font-size:26px; font-weight:900; color:#fff; margin-bottom:8px; z-index:1; text-shadow: 0 2px 10px rgba(139,92,246,0.5); }
        .auth-sub { font-size:13px; color:#a1a1aa; font-weight:700; margin-bottom:30px; z-index:1; text-align:center; max-width:280px; line-height:1.6; }
        .auth-card { width:100%; max-width:340px; background:rgba(23,23,26,0.6); backdrop-filter:blur(15px); border:1px solid rgba(139,92,246,0.3); border-radius:20px; padding:24px; z-index:1; box-shadow:0 10px 30px rgba(0,0,0,0.5); }
        .btn-social { width:100%; padding:14px; border-radius:12px; font-size:14px; font-weight:900; display:flex; align-items:center; justify-content:center; gap:10px; border:none; cursor:pointer; transition:all 0.3s; margin-bottom:12px; position:relative; overflow:hidden; }
        .btn-google { background:#ffffff; color:#0f172a; }
        .btn-google:hover { background:#f1f5f9; transform:translateY(-2px); box-shadow:0 4px 15px rgba(255,255,255,0.2); }
        .auth-features { display:flex; justify-content:space-around; width:100%; max-width:340px; margin-top:25px; z-index:1; }
        .auth-feat { display:flex; flex-direction:column; align-items:center; gap:6px; color:#a1a1aa; font-size:10px; font-weight:800; }
        .auth-feat i { font-size:16px; color:#8b5cf6; background:rgba(139,92,246,0.1); padding:8px; border-radius:50%; }
    </style>
    
    <div class="auth-container">
        <div class="auth-glow"></div>
        <div class="auth-logo"><i class="fa-solid fa-shield-halved"></i></div>
        <h1 class="auth-title">ضمان DAMAN P2P</h1>
        <p class="auth-sub">منصة الوساطة الآمنة لبيع وشراء الحسابات. أموالك محمية 100%.</p>
        <div class="auth-card">
            <button class="btn-social btn-google" onclick="signIn()">
                <i class="fa-brands fa-google" style="font-size:18px;"></i> الدخول بحساب Google
            </button>
        </div>
        <div class="auth-features">
            <div class="auth-feat"><i class="fa-solid fa-lock"></i> تشفير مصرفي</div>
            <div class="auth-feat"><i class="fa-solid fa-bolt"></i> سرعة معالجة</div>
            <div class="auth-feat"><i class="fa-solid fa-star"></i> بائعون موثقون</div>
        </div>
    </div>`;
}

// ✅ دالة التنقل المحسنة (تتذكر التمرير وتدعم زر الرجوع)
window.go = (v, fromHistory = false) => {
    if (maintenanceActive) { showMaintenanceScreen(); return; }
    
    if (view && view !== v) {
        scrollPositions[view] = window.scrollY;
    }

    if (!fromHistory && (!history.state || history.state.view !== v)) {
        history.pushState({ view: v }, '', '#' + v);
    }

    clearU(); view = v;
    document.querySelectorAll('.nav-item').forEach(b => { b.classList.toggle('active', b.dataset.tab === v); });
    ({feed, add, wanted, chats, notes, wallet, me: profile, orders, favorites, seller: null, chat: null, terms: showTermsPage}[v]||feed)();
};

// ✅ مستمع زر الرجوع في الهاتف
window.addEventListener('popstate', (e) => {
    if (e.state) {
        if (e.state.view === 'post' && e.state.postId) {
            openPost(e.state.postId, true);
        } else if (e.state.view) {
            go(e.state.view, true);
        }
    } else {
        go('feed', true);
    }
});

window.goToSeller = async (uid) => {
    if (!uid) return;
    if (me && uid === me.uid) return go('me');
    clearU(); view = 'seller';
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    await sellerProfile(uid);
};

window.signIn = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => {
    if(e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        bad(new Error('المتصفح يمنع النوافذ المنبثقة. يرجى فتح الرابط في متصفح كروم.'));
    } else { bad(e); }
});
window.logout = () => signOut(auth);

onAuthStateChanged(auth, async u => {
  clearU(); clearGU();
  settingsLoaded = false; userLoaded = false; initialized = false;
  
  const settingsSnap = await get(R('settings'));
  S = settingsSnap.val() || {};
  
  if (u) { try { isAdmin = (await get(R('admins/' + u.uid))).exists(); } catch(err) { isAdmin = false; } }
  
  maintenanceActive = !!S.maintenanceMode;
  if (maintenanceActive) { showMaintenanceScreen(); return; }
  
  if (!u) {
    me = null; isAdmin = false;
    $('nav').classList.add('hidden'); $('bal').textContent = '0 ج'; $('nb').classList.add('hidden');
    showSignInScreen();
    return;
  }
  
  try {
    me = { uid: u.uid, name: u.displayName || 'مستخدم', email: u.email, photo: u.photoURL || '', balance: 0, verified: false, role: 'user', followersCount: 0 };
    $('nav').classList.remove('hidden');
    $('bal').textContent = '0 ج';
    
    if (!initialized) { 
        initialized = true; 
        if (pendingPostId) { openPost(pendingPostId); window.history.replaceState({}, document.title, window.location.pathname); pendingPostId = null; }
        else { go('feed'); }
    }

    const r = R('users/' + u.uid);
    
    GU.push(onValue(r, s => {
      if (s.exists()) {
        me = {uid: u.uid, ...s.val()}; 
        userLoaded = true;
        $('bal').textContent = (me.balance || 0) + ' ج';
        syncVerifyUI();
        
        if (me.suspended) {
          if (me.banUntil && Date.now() > me.banUntil) {
            update(R('users/' + u.uid), {suspended: false, banReason: null, banUntil: null});
          } else {
            $('nav').classList.add('hidden');
            $('app').innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:70vh;padding:20px;text-align:center"><div style="width:80px;height:80px;border-radius:22px;background:var(--danger-bg);border:2px solid var(--danger-bd);display:flex;align-items:center;justify-content:center;color:var(--danger-tx);font-size:36px;margin-bottom:20px"><i class="fa-solid fa-ban"></i></div><h2 style="font-size:18px;font-weight:900;color:var(--text);margin-bottom:8px">تم تعليق حسابك</h2><div style="background:var(--danger-bg);border:1px solid var(--danger-bd);border-radius:10px;padding:12px;margin-bottom:16px;max-width:340px"><p style="font-size:11px;font-weight:800;color:var(--danger-tx);margin-bottom:4px">السبب:</p><p style="font-size:12px;font-weight:700;color:var(--danger-tx)">${E(me.banReason || 'غير محدد')}</p></div><button class="btn btn-primary" onclick="logout()">تسجيل الخروج</button></div>`;
            return;
          }
        }
        if (view === 'wallet' || view === 'me') { go(view); }
      }
    }));

    const snap = await get(r);
    if (!snap.exists()) {
      const newUser = {name: u.displayName || 'مستخدم', email: u.email, photo: u.photoURL || '', balance: 0, suspended: false, deviceInfo: navigator.userAgent.slice(0,120), createdAt: Date.now(), lastSeen: Date.now(), completedDeals: 0, refCount: 0, refEarnings: 0, followersCount: 0};
      
      if (refCode && refCode !== u.uid) {
          try {
              const refSnap = await get(R('users/' + refCode));
              if (refSnap.exists()) {
                  newUser.referredBy = refCode;
                  const bonus = Number(S.refBonus) || 10;
                  await runTransaction(R(`users/${refCode}/balance`), v => (Number(v) || 0) + bonus);
                  await runTransaction(R(`users/${refCode}/refCount`), v => (Number(v) || 0) + 1);
                  await runTransaction(R(`users/${refCode}/refEarnings`), v => (Number(v) || 0) + bonus);
                  await notify(refCode, 'مكافأة إحالة جديدة', `تم تسجيل مستخدم جديد عبر رابطك! تم إضافة ${bonus} ج لرصيدك.`);
              }
          } catch(e) { console.log("Ref error", e); }
      }
      set(r, newUser).catch(err => console.log("Error saving new user:", err));
    } else {
      update(r, {lastSeen: Date.now(), deviceInfo: navigator.userAgent.slice(0,120)}).catch(()=>{});
    }

    GU.push(onValue(R('settings'), s => {
      S = s.val() || {}; settingsLoaded = true;
      $('ttl').textContent = 'ضمان DAMAN P2P';
      const t = $('tick');
      if (S.tickerText) { t.textContent = S.tickerText; t.classList.remove('hidden'); } else { t.classList.add('hidden'); }
      const wasMaintenance = maintenanceActive;
      maintenanceActive = !!S.maintenanceMode;
      if (maintenanceActive && !wasMaintenance) { showMaintenanceScreen(); }
      if (!maintenanceActive && wasMaintenance && me) { $('nav').classList.remove('hidden'); go('feed'); }
    }));
    
    // تحسين الأداء: جلب 150 إعلان فقط
    GU.push(onValue(query(R('posts'), orderByChild('status'), equalTo('active'), limitToLast(150)), s => {
      const allPosts = s.val() || {};
      P = Object.fromEntries(Object.entries(allPosts).filter(([id, p]) => p && p.status === 'active'));
      if (view === 'feed' && $('list')) renderFeed();
      if (view === 'favorites') favorites();
      if (view === 'seller' && currentSellerId) sellerProfile(currentSellerId);
    }));
    
    GU.push(onValue(R('notifications/' + u.uid), s => {
      N = s.val() || {};
      const c = Object.values(N).filter(n => !n.read).length;
      $('nb').textContent = c; $('nb').classList.toggle('hidden', !c);
      
      Object.entries(N).forEach(([id, n]) => {
        if (n.popup && !n.read && !n.fields && !shown.has(id)) {
          shown.add(id);
          Swal.fire({ title: E(n.title), text: n.body, confirmButtonText: 'حسناً', icon: 'info' }).then(() => set(R(`notifications/${u.uid}/${id}/read`), true));
        }
      });
      if (view === 'notes') notes();
    }));
    
    GU.push(onValue(R('user_chats/' + u.uid), s => watchChats(Object.keys(s.val() || {})), () => {}));
    
    GU.push(onValue(R('user_verifications/' + u.uid), s => { 
        VS = (s.val() || {}).status || ''; 
        syncVerifyUI();
        if (view === 'me') profile(); 
    }));
    
  } catch(e) { console.error(e); }
});

/* إخفاء زر التوثيق من الهيدر عند التوثيق أو عندما يكون الطلب قيد المراجعة */
function syncVerifyUI(){
  const hide = !!(me && me.verified) || VS === 'pending';
  document.querySelectorAll('header button, header a').forEach(b => {
    const oc = b.getAttribute('onclick') || '';
    const isVerify = /verify\(|kyc\.html/.test(oc) || b.matches('[data-verify]') || !!b.querySelector('i.fa-id-badge, i.fa-id-card, i.fa-address-card');
    if (isVerify) b.style.display = hide ? 'none' : '';
  });
}

const PUB_FIELDS = ['name','photo','verified','isPro','proUntil','createdAt','followersCount','completedDeals','autoReplyText'];
async function pubUser(uid) {
  const o = {};
  await Promise.all(PUB_FIELDS.map(async k => { try { const v = (await get(R(`users/${uid}/${k}`))).val(); if (v !== null && v !== undefined) o[k] = v; } catch(e) {} }));
  return o;
}
const trust = p => { const age = Math.min(30, (Date.now() - (p.sellerSince || Date.now())) / 864e5 / 10); return Math.round((p.sellerVerified ? 40 : 0) + age + (T[p.sellerId] || 0) / 5 * 30); };
async function loadT(ids) {
  let n = 0;
  for (const s of ids) if (!(s in T)) { 
      T[s] = 0; n++; 
      try {
          const x = await get(R('ratings/' + s)); const v = Object.values(x.val() || {}).map(o => o.rating); 
          T[s] = v.length ? v.reduce((a,b) => a+b) / v.length : 0; 
      } catch(e) { console.log("Rating err", e); }
      
      try {
          const u = await pubUser(s); S_PRO[s] = !!u.isPro && (u.proUntil || 0) > Date.now();
      } catch(e) { console.log("User err", e); S_PRO[s] = false; }
  }
  if (n && view === 'feed') renderFeed();
  if (n && view === 'seller') sellerProfile(currentSellerId);
}

let currentSellerId = null;

window.sellerProfile = async (uid) => {
    currentSellerId = uid;
    $('app').innerHTML = `<div class="card" style="padding:20px; text-align:center;"><div class="skeleton" style="width:80px; height:80px; border-radius:50%; margin:0 auto 10px;"></div><div class="skeleton" style="height:20px; width:50%; margin:0 auto 10px;"></div><div class="skeleton" style="height:40px; width:100%;"></div></div>`;
    
    try {
        const u = await pubUser(uid);
        if (!u.name) return bad(new Error('البائع غير موجود.'));
        
        const postsSnap = await get(query(R('posts'), orderByChild('sellerId'), equalTo(uid)));
        const posts = Object.entries(postsSnap.val() || {}).map(([id, p]) => ({id, ...p})).filter(p => p.status === 'active').sort((a,b) => b.createdAt - a.createdAt);
        
        const rtSnap = await get(R('ratings/' + uid));
        const rs = Object.values(rtSnap.val() || {}).map(o => o.rating);
        const avg = rs.length ? (rs.reduce((a,b) => a+b,0) / rs.length).toFixed(1) : 'جديد';
        
        let isFollowingSeller = false;
        if (me && me.uid !== uid) {
            const followSnap = await get(R(`followers/${uid}/${me.uid}`));
            isFollowingSeller = followSnap.exists();
        }

        const isProSeller = u.isPro && (u.proUntil || 0) > Date.now();
        const tr = trust({sellerId: uid, sellerSince: u.createdAt, sellerVerified: u.verified});
        const trc = tr > 70 ? 'trust-high' : tr > 40 ? 'trust-mid' : 'trust-low';

        let followBtnHtml = '';
        if (me && me.uid !== uid) {
            followBtnHtml = isFollowingSeller 
                ? `<button class="btn btn-ghost" style="width:100%; border-color:var(--success-bd); color:var(--success-tx); background:var(--success-bg); font-size:11px; min-height:36px;" onclick="toggleFollow('${uid}')"><i class="fa-solid fa-check"></i> متابَع</button>`
                : `<button class="btn btn-primary" style="width:100%; font-size:11px; min-height:36px;" onclick="toggleFollow('${uid}')"><i class="fa-solid fa-plus"></i> متابعة</button>`;
        }

        const postsHtml = posts.length === 0 
            ? '<div class="empty-state" style="text-align:center; padding:30px; color:var(--text-4); font-size:12px; font-weight:700;"><i class="fa-regular fa-folder-open" style="font-size:24px; margin-bottom:10px; opacity:0.5; display:block;"></i>لا توجد إعلانات نشطة لهذا البائع.</div>'
            : `<div class="posts-grid">${posts.map(p => {
                const ph = Security.img(p.photos);
                const imgHtml = ph.length > 0 ? `<img src="${ph[0]}" loading="lazy" alt="">` : `<div class="post-card-image-placeholder"><i class="fa-regular fa-image"></i></div>`;
                return `<div class="post-card" onclick="openPost('${p.id}')">
                  <div class="post-img-wrap">${imgHtml}<div class="post-price-badge">${p.price} ج</div></div>
                  <div class="post-body"><b style="font-size:13px;font-weight:900;color:var(--text);">${E(p.game)}</b><p style="font-size:10px;color:var(--text-3);margin-top:4px;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;">${E(p.desc)}</p></div>
                </div>`;
            }).join('')}</div>`;

        $('app').innerHTML = `
        <button class="btn btn-ghost" onclick="go('feed')" style="margin-bottom:10px; padding:7px 12px; font-size:11px;"><i class="fa-solid fa-arrow-right"></i> العودة للسوق</button>
        
        <div class="card" style="padding:0; overflow:hidden; position:relative; background:var(--surface); border-radius:16px; ${isProSeller ? 'border:2px solid #eab308; box-shadow:0 0 15px rgba(234,179,8,0.15);' : 'border:1px solid var(--border);'}">
            <div style="height: 70px; background: ${isProSeller ? 'linear-gradient(135deg, rgba(234,179,8,0.3), transparent)' : 'linear-gradient(135deg, var(--surface-2), transparent)'}; border-bottom: 1px solid var(--border);"></div>
            
            <div style="padding: 0 16px 16px; margin-top: -35px; display:flex; flex-direction:column; align-items:center; text-align:center;">
                <div style="position:relative; margin-bottom:8px;">
                    <img src="${E(u.photo || '')}" style="width:70px; height:70px; border-radius:18px; object-fit:cover; border:3px solid var(--surface); box-shadow:var(--shadow-md); background:var(--surface-2);" alt="">
                    ${u.verified ? '<div style="position:absolute;bottom:-2px;right:-2px;width:22px;height:22px;background:var(--surface);border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow-sm)"><i class="fa-solid fa-circle-check" style="color:var(--success-solid);font-size:12px"></i></div>' : ''}
                </div>

                <div style="display:flex; align-items:center; justify-content:center; gap:5px; flex-wrap:wrap; margin-bottom:2px;">
                    <h2 style="font-size:16px; font-weight:900; color:var(--text); margin:0;">${E(u.name)}</h2>
                    ${getBadges(u)}
                </div>
                
                <p style="font-size:10px; color:var(--text-3); font-weight:700; margin-bottom:12px;">
                    <i class="fa-regular fa-calendar"></i> عضو منذ ${new Date(u.createdAt || Date.now()).toLocaleDateString('ar-EG')}
                </p>

                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; margin-bottom: 12px;">
                    <div style="background:var(--surface-2); border:1px solid var(--border); border-radius:8px; padding:6px 2px;">
                        <span style="font-size:9px; color:var(--text-3); font-weight:800; display:block; margin-bottom:2px;">الصفقات</span>
                        <b style="font-size:13px; color:var(--info-tx); font-weight:900;">${u.completedDeals || 0}</b>
                    </div>
                    <div style="background:var(--surface-2); border:1px solid var(--border); border-radius:8px; padding:6px 2px;">
                        <span style="font-size:9px; color:var(--text-3); font-weight:800; display:block; margin-bottom:2px;">التقييم</span>
                        <b style="font-size:13px; color:var(--warn-tx); font-weight:900;">${avg !== 'جديد' ? '⭐ ' + avg : 'جديد'}</b>
                    </div>
                    <div style="background:var(--surface-2); border:1px solid var(--border); border-radius:8px; padding:6px 2px;">
                        <span style="font-size:9px; color:var(--text-3); font-weight:800; display:block; margin-bottom:2px;">المتابعون</span>
                        <b style="font-size:13px; color:var(--purple-tx); font-weight:900;">${u.followersCount || 0}</b>
                    </div>
                </div>

                <div style="display:flex; width:100%; gap:6px; align-items:center;">
                    <span class="trust-meter ${trc}" style="cursor:pointer; font-size:10px; padding:8px 10px; flex:1; justify-content:center; border-radius:8px;" onclick="showTrust(${tr}, ${u.verified}, ${u.completedDeals}, ${avg !== 'جديد' ? avg : 0})">
                        <i class="fa-solid fa-shield-halved"></i> ${tr}% ثقة
                    </span>
                    <div style="flex:1;">${followBtnHtml}</div>
                </div>
            </div>
        </div>
        
        <h3 style="font-size:14px; font-weight:900; color:var(--text); margin: 16px 0 10px;"><i class="fa-solid fa-store" style="color:var(--text-3);"></i> إعلانات البائع (${posts.length})</h3>
        ${postsHtml}`;
        
        loadT([uid]);
    } catch(e) { bad(e); }
};

window.toggleFollow = async (sellerId) => {
    if (!requireAuth()) return;
    if (me.uid === sellerId) return bad(new Error('لا يمكنك متابعة نفسك.'));
    try {
        const r = R(`followers/${sellerId}/${me.uid}`);
        const snap = await get(r);
        if (snap.exists()) {
            await remove(r);
            await runTransaction(R(`users/${sellerId}/followersCount`), v => Math.max(0, (v || 1) - 1));
            ok('تم إلغاء المتابعة');
        } else {
            await set(r, true);
            await runTransaction(R(`users/${sellerId}/followersCount`), v => (v || 0) + 1);
            ok('تمت المتابعة بنجاح');
            notify(sellerId, 'متابع جديد', `قام ${me.name} بمتابعة حسابك.`);
        }
        sellerProfile(sellerId);
    } catch(e) { bad(e); }
};

function feed() {
  const games = S.games && S.games.length > 0 ? S.games : ['فري فاير','ببجي موبايل','كلاش أوف كلانس','فورتنايت','روبلوكس'];
  const sortOpts = [['new','الأحدث'],['lo','الأرخص'],['hi','الأغلى']];
  
  $('app').innerHTML = `
  <div style="position:relative;margin-bottom:10px">
    <i class="fa-solid fa-search" style="position:absolute;right:13px;top:50%;transform:translateY(-50%);color:var(--text-4);font-size:13px;pointer-events:none"></i>
    <input id="q" placeholder="ابحث عن لعبة أو وصف..." value="${E(F.q)}" style="margin:0;padding-right:38px">
  </div>
  <div style="display:flex;gap:6px;overflow-x:auto;margin-bottom:10px;padding-bottom:4px" class="hide-scroll">
    <button class="chip ${!F.game?'active':''}" data-game="">الكل</button>
    ${games.map(g => `<button class="chip ${F.game===g?'active':''}" data-game="${E(g)}">${E(g)}</button>`).join('')}
  </div>
  <div style="display:flex;gap:5px;overflow-x:auto;margin-bottom:12px;padding-bottom:4px" class="hide-scroll">
    ${sortOpts.map(([k,l]) => `<button class="chip ${F.sort===k?'active':''}" data-sort="${k}" style="padding:5px 12px;font-size:11px"><i class="fa-solid ${k==='new'?'fa-clock':k==='lo'?'fa-arrow-down-wide-short':'fa-arrow-up-wide-short'}" style="font-size:9px"></i>${l}</button>`).join('')}
  </div>
  <div id="vip-slider" class="vip-wrap"></div>
  <div id="list" class="posts-grid"></div>
  <div id="load-more" style="text-align:center; margin-top:20px;"></div>`;
  
  let searchTimeout;
  $('q').oninput = e => { clearTimeout(searchTimeout); searchTimeout = setTimeout(() => { F.q = e.target.value; feedLimit = 20; renderFeed(); }, 300); };
  document.querySelectorAll('[data-game]').forEach(b => b.onclick = () => { F.game = b.dataset.game; document.querySelectorAll('[data-game]').forEach(x => x.classList.toggle('active', x.dataset.game === F.game)); feedLimit = 20; renderFeed(); });
  document.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { F.sort = b.dataset.sort; document.querySelectorAll('[data-sort]').forEach(x => x.classList.toggle('active', x.dataset.sort === F.sort)); feedLimit = 20; renderFeed(); });
  renderFeed();
}

function renderFeed() {
  try { TX.vip(); } catch (_) {}
  let a = Object.entries(P).map(([id,p]) => ({id, ...p})).filter(p => p.status === 'active');
  const q = F.q.toLowerCase();
  a = a.filter(p => (!q || [p.game,p.desc,p.server].join(' ').toLowerCase().includes(q)) && (!F.game || (p.game||'').toLowerCase() === F.game.toLowerCase()));
  
  a.sort((x,y) => {
      const xPro = S_PRO[x.sellerId] ? 1 : 0;
      const yPro = S_PRO[y.sellerId] ? 1 : 0;
      if (xPro !== yPro) return yPro - xPro;
      if ((y.featured?1:0) !== (x.featured?1:0)) return (y.featured?1:0) - (x.featured?1:0);
      return y.createdAt - x.createdAt;
  });
  
  if (a.length === 0) { $('list').innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-4);"><i class="fa-regular fa-face-frown" style="font-size: 32px; margin-bottom: 8px;"></i><p>لا توجد إعلانات مطابقة</p></div>`; $('load-more').innerHTML = ''; return; }
  
  const sliced = a.slice(0, feedLimit);
  
  $('list').innerHTML = sliced.map(p => {
    const photos = Security.img(p.photos); 
    const tr = trust(p); 
    const trc = tr > 70 ? 'trust-high' : tr > 40 ? 'trust-mid' : 'trust-low';
    const isVipSeller = S_PRO[p.sellerId];
    
    let gridHtml = '';
    if (photos.length === 0) {
        gridHtml = `<div class="post-card-image-placeholder"><i class="fa-regular fa-image"></i></div>`;
    } else if (photos.length === 1) {
        gridHtml = `<img src="${photos[0]}" class="post-card-image" loading="lazy" alt="">`;
    } else {
        const count = Math.min(photos.length, 4);
        gridHtml = `<div style="display:grid; grid-template-columns: 1fr 1fr; gap: 2px; width:100%; height:100%;">
            ${photos.slice(0, count).map((img, i) => `
                <div style="position:relative; width:100%; height:100%; overflow:hidden;">
                    <img src="${img}" style="width:100%; height:100%; object-fit:cover;" loading="lazy">
                    ${i === 3 && photos.length > 4 ? `<div style="position:absolute; inset:0; background:rgba(0,0,0,0.6); display:flex; align-items:center; justify-content:center; color:#fff; font-size:18px; font-weight:900;">+${photos.length - 4}</div>` : ''}
                </div>
            `).join('')}
        </div>`;
    }
    
    const cardStyle = isVipSeller ? 'border: 2px solid #eab308; box-shadow: 0 0 12px rgba(234,179,8,0.3);' : '';

    return `<div class="post-card" onclick="openPost('${p.id}')" style="display:flex; flex-direction:column; position:relative; ${cardStyle}">
      ${isVipSeller ? '<div style="position:absolute; top:0; left:0; background:#eab308; color:#fff; font-size:9px; font-weight:900; padding:2px 8px; border-bottom-right-radius:8px; z-index:10;"><i class="fa-solid fa-crown"></i> VIP</div>' : ''}
      <div class="post-img-wrap" style="aspect-ratio:16/12; background:var(--surface-2);">
        ${gridHtml}
        <div class="post-price-badge" style="font-size:14px; padding:4px 10px;">${p.price} ج</div>
        ${p.featured ? '<div class="post-featured-badge"><i class="fa-solid fa-star"></i> مميز</div>' : ''}
        ${p.isAutoBuy ? '<div class="post-featured-badge" style="top:auto; bottom:8px; right:auto; left:8px; background:var(--gold-solid);"><i class="fa-solid fa-bolt"></i> شراء فوري</div>' : ''}
      </div>
      <div class="post-body" style="padding:12px;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:6px;">
              <div style="font-size:14px;font-weight:900;color:var(--text);margin-bottom:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(p.game)}</div>
              <span class="badge badge-neutral" style="padding:1px 6px; font-size:9px;">${E(p.server)}</span>
          </div>
          <div style="font-size:11px; color:var(--text-3); font-weight:600; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; line-height:1.5; margin-bottom:10px;">
              ${E(p.desc)}
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid var(--border)">
          <div style="display:flex;align-items:center;gap:6px;min-width:0" onclick="event.stopPropagation(); goToSeller('${p.sellerId}')">
            <div class="avatar-initial" style="width:24px; height:24px; font-size:10px; ${isVipSeller ? 'border:1px solid #eab308;' : ''}">${E(initials(p.sellerName))}</div>
            <span style="font-size:11px;font-weight:800;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(p.sellerName)}</span> ${getBadges(p, isVipSeller)}
          </div>
          <span class="trust-meter ${trc}" style="font-size:9px; padding:2px 6px; cursor:pointer;" onclick="event.stopPropagation(); showTrust(${tr}, ${p.sellerVerified}, 0, ${T[p.sellerId]||0})"><i class="fa-solid fa-shield-halved"></i> ${tr}%</span>
        </div>
      </div>
    </div>`;
  }).join('');
  
  if (a.length > feedLimit) {
      $('load-more').innerHTML = `<button class="btn btn-ghost" onclick="feedLimit += 20; renderFeed();" style="width:100%; font-size:12px;">عرض المزيد من الإعلانات <i class="fa-solid fa-chevron-down"></i></button>`;
  } else {
      $('load-more').innerHTML = '';
  }
  
  loadT([...new Set(sliced.map(p => p.sellerId))]);
}

window.sharePost = (game, price, id) => {
    const url = window.location.origin + window.location.pathname + '?post=' + id;
    const text = `تصفح هذا الحساب على منصة ضمان DAMAN P2P الآمنة:\n🎮 ${game}\n💰 السعر: ${price} ج`;
    if (navigator.share) { navigator.share({ title: 'ضمان DAMAN P2P - ' + game, text: text, url: url }).catch(()=>{}); } 
    else { navigator.clipboard.writeText(text + '\n🔗 الرابط: ' + url); ok('تم نسخ رابط الإعلان للمشاركة'); }
};

window.toggleFav = async postId => {
    if (!me) return signIn();
    try {
        const r = R(`favorites/${me.uid}/${postId}`);
        const snap = await get(r);
        const btn = document.getElementById('favBtn');
        if (snap.exists()) {
            await remove(r);
            if (btn) btn.innerHTML = '<i class="fa-regular fa-heart"></i>';
            ok('أزيلت من المفضلة');
        } else {
            await set(r, true);
            if (btn) btn.innerHTML = '<i class="fa-solid fa-heart" style="color:#dc2626"></i>';
            ok('أضيفت للمفضلة');
        }
    } catch(e) { bad(e); }
};

window.bumpPost = async (id) => {
    if(!requireAuth()) return;
    try {
        const pSnap = await get(R('posts/' + id));
        const p = pSnap.val();
        if (!p) return bad(new Error('الإعلان غير موجود'));
        
        if (Date.now() - p.createdAt < 6 * 3600000) {
            return bad(new Error('يمكنك رفع الإعلان مرة واحدة كل 6 ساعات.'));
        }
        
        Swal.fire({title:'جاري رفع الإعلان...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
        const idToken = await auth.currentUser.getIdToken();
        const response = await fetch(WORKER_URL + "/bump-post", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken },
            body: JSON.stringify({ postId: id })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'فشل رفع الإعلان');
        Swal.close(); ok('تم رفع إعلانك لأعلى السوق');
        openPost(id);
    } catch(e) { Swal.close(); bad(e); }
};

// ✅ دالة فتح الإعلان (تتذكر التمرير وتدعم زر الرجوع)
window.openPost = async (id, fromHistory = false) => {
  try {
    if (view === 'feed') scrollPositions['feed'] = window.scrollY;

    if (!fromHistory && (!history.state || history.state.postId !== id)) {
        history.pushState({ view: 'post', postId: id }, '', '#post-' + id);
    }

    clearU(); view = 'post'; 
    if (!$('app').innerHTML.includes('post-slider')) {
        $('app').innerHTML = `<div class="card" style="padding:14px;margin-top:10px"><div class="skeleton" style="height:250px;margin-bottom:12px"></div><div class="skeleton" style="height:20px;width:50%;margin-bottom:8px"></div><div class="skeleton" style="height:40px"></div></div>`;
    }
    
    const p = (await get(R('posts/' + id))).val(); 
    if (!p) { bad(new Error('هذا الإعلان غير موجود أو تم حذفه نهائياً.')); return go('feed'); }
    
    if (p.status !== 'active' && p.sellerId !== me.uid) {
        return bad(new Error('هذا الإعلان تم حذفه أو غير متاح حالياً.'));
    }
    
    let sellerData = {};
    try { sellerData = await pubUser(p.sellerId); } catch(e) { console.log("seller data perm", e); }
    const isProSeller = sellerData.isPro && (sellerData.proUntil || 0) > Date.now();

    runTransaction(R(`posts/${id}/views`), v => (v || 0) + 1).catch(()=>{});
    const views = (p.views || 0) + 1;

    let liked = false, isFav = false, avg = 0;
    if (me) {
        try { liked = (await get(R(`likes/${id}/${me.uid}`))).exists(); } catch(e) {}
        try { isFav = (await get(R(`favorites/${me.uid}/${id}`))).exists(); } catch(e) {}
    }
    try {
        const rsSnap = await get(R('ratings/' + p.sellerId));
        const rs = Object.values(rsSnap.val() || {}).map(o => o.rating); 
        avg = rs.length ? rs.reduce((a,b) => a+b) / rs.length : 0; 
    } catch(e) {}
    T[p.sellerId] = avg;

    const ph = Security.img(p.photos); const mine = me && p.sellerId === me.uid; const tr = trust(p); const trc = tr > 70 ? 'trust-high' : tr > 40 ? 'trust-mid' : 'trust-low';
    const canBump = mine && isProSeller && (Date.now() - p.createdAt >= 6 * 3600000);
    
    const sliderHtml = ph.length > 0 ? `
        <div style="position:relative; width:100%; border-radius:12px; overflow:hidden; background:#000; margin-bottom:10px;">
            <div id="post-slider" style="display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;width:100%;">
                ${ph.map(img => `<img src="${img}" style="flex:0 0 100%;scroll-snap-align:center;object-fit:contain;height:auto;max-height:60vh;min-height:250px;background:#000;cursor:pointer;" onclick="openCustomGallery(${JSON.stringify(ph).replace(/"/g, '&quot;')})">`).join('')}
            </div>
            ${ph.length > 1 ? `<button class="btn btn-ghost" style="position:absolute; bottom:10px; left:50%; transform:translateX(-50%); background:rgba(0,0,0,0.7); color:#fff; border:none; font-size:11px; padding:5px 12px; border-radius:20px;" onclick="openCustomGallery(${JSON.stringify(ph).replace(/"/g, '&quot;')})"><i class="fa-solid fa-images"></i> معاينة الكل (${ph.length})</button>` : ''}
        </div>
    ` : `<div style="aspect-ratio:16/10;background:var(--surface-2);display:flex;align-items:center;justify-content:center;color:var(--text-4);font-size:32px;border-radius:12px"><i class="fa-regular fa-image"></i></div>`;

    // ===== التفاوض =====
    const negOn = !!(S.negotiationEnabled && p.negotiable && p.status === 'active');
    let myOffer = null, offersHtml = '';
    if (negOn && !mine) { try { myOffer = (await get(R(`offers/${id}/${me.uid}`))).val(); } catch (e) {} }
    if (mine && p.negotiable) {
      try {
        const [oSnap, nSnap] = await Promise.all([get(R(`offers/${id}`)), get(R(`post_negotiation/${id}`))]);
        const list = Object.entries(oSnap.val() || {}).map(([bid, o]) => ({ bid, ...o })).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        const stTxt = { pending: 'بانتظار ردك', accepted: 'تم القبول', rejected: 'مرفوض', used: 'تم الشراء' };
        const stCls = { pending: 'badge-warning', accepted: 'badge-success', rejected: 'badge-danger', used: 'badge-success' };
        const minP = nSnap.val() ? Number(nSnap.val().minPrice) : 0;
        offersHtml = `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border)">
          <b style="font-size:14px;font-weight:900;color:var(--text);display:block;margin-bottom:6px"><i class="fa-solid fa-handshake"></i> عروض المشترين (${list.length})</b>
          ${minP ? `<p style="font-size:11px;color:var(--text-3);font-weight:700;margin-bottom:8px">أدنى سعر حددته: ${minP} ج (سري عن المشترين)</p>` : ''}
          ${list.length ? list.map(o => `<div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:8px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px"><b style="font-size:13px">${E(o.buyerName || 'مشتري')}</b><span class="badge ${stCls[o.status] || 'badge-neutral'}">${stTxt[o.status] || E(o.status)}</span></div>
            <div style="font-size:12px;font-weight:700;color:var(--text-2);margin-top:4px">يعرض <b>${Number(o.price) || 0} ج</b> · المحاولة ${Number(o.rounds) || 1}/3</div>
            ${o.status === 'pending' ? `<div style="display:flex;gap:6px;margin-top:8px"><button class="btn btn-primary" style="flex:1;padding:8px;font-size:12px" onclick="respondOffer('${id}','${E(o.bid)}',true)">قبول</button><button class="btn btn-ghost" style="flex:1;padding:8px;font-size:12px" onclick="respondOffer('${id}','${E(o.bid)}',false)">رفض</button></div>` : ''}
          </div>`).join('') : '<p style="font-size:12px;color:var(--text-4);font-weight:700">لا توجد عروض بعد.</p>'}
        </div>`;
      } catch (e) { console.warn('offers', e); }
    }
    const offerValid = !!(myOffer && myOffer.status === 'accepted' && (myOffer.expiresAt || 0) > Date.now());
    const buyStyle = 'padding:14px;font-size:16px;border-radius:12px;box-shadow:var(--shadow-lg);font-weight:900;';
    const normalBuy = w => `<button class="btn btn-primary" style="${w};${buyStyle} ${p.isAutoBuy ? 'background:var(--gold-solid); color:#fff;' : ''}" onclick="buy('${id}', ${p.isAutoBuy||false})"><i class="fa-solid fa-shield-halved"></i> ${p.isAutoBuy ? 'شراء فوري' : 'شراء الآن'} (${p.price} ج)</button>`;
    let buyBarHtml = normalBuy('width:100%');
    if (offerValid) {
      buyBarHtml = `<div style="font-size:11px;font-weight:800;color:var(--success-tx);text-align:center;margin-bottom:6px">قبل البائع عرضك — السعر المتفق عليه صالح حتى ${new Date(myOffer.expiresAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</div>
        <button class="btn btn-primary" style="width:100%;${buyStyle}" onclick="buy('${id}', false, true)"><i class="fa-solid fa-handshake"></i> ادفع ${Number(myOffer.price)} ج (السعر المتفق عليه)</button>`;
    } else if (negOn && !mine) {
      const left = 3 - (myOffer ? (myOffer.rounds || 0) : 0);
      const lbl = left <= 0 ? 'انتهت محاولاتك' : !myOffer ? 'تفاوض' : myOffer.status === 'pending' ? `عرضك ${Number(myOffer.price)} ج ⏳` : myOffer.status === 'rejected' ? 'رُفض عرضك — عدّله' : 'انتهت مهلة السعر — فاوض';
      buyBarHtml = `<div style="display:flex;gap:8px"><button class="btn btn-ghost" style="flex:1;${buyStyle} font-size:13px" ${left <= 0 ? 'disabled' : ''} onclick="makeOffer('${id}')"><i class="fa-solid fa-handshake"></i> ${lbl}</button>${normalBuy('flex:2')}</div>`;
    }

    $('app').innerHTML = `
    <button class="btn btn-ghost" onclick="history.back()" style="margin-bottom:10px;padding:7px 12px;font-size:11px"><i class="fa-solid fa-arrow-right"></i> العودة للسوق</button>
    
    <div class="card" style="padding:14px;overflow:hidden;padding-bottom:80px; ${isProSeller ? 'border:2px solid #eab308; box-shadow:0 0 15px rgba(234,179,8,0.15);' : ''}"> 
      ${sliderHtml}

      <div style="display:flex;justify-content:space-between;align-items:start;gap:10px;margin-top:14px;margin-bottom:10px">
        <div style="flex:1;min-width:0">
          <h1 style="font-size:22px;font-weight:900;color:var(--text);margin-bottom:6px">${E(p.game)}</h1>
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
              <span class="badge badge-neutral">${E(p.server)}</span>
              <span class="badge badge-info">${E(p.linkType)}</span>
              <span style="font-size:10px; color:var(--text-4); font-weight:700; margin-right:auto;"><i class="fa-solid fa-eye"></i> ${views} مشاهدة</span>
          </div>
        </div>
        <div style="text-align:left;flex-shrink:0">
          <b style="font-size:26px;font-weight:900;color:var(--success-tx);display:block;letter-spacing:-0.5px;">${p.price} <span style="font-size:14px;font-weight:700">ج</span></b>
          <div style="display:flex; gap:5px; margin-top:6px; justify-content:flex-end;">
              ${canBump ? `<button class="icon-btn" style="width:auto; padding:0 10px; border-radius:8px; background:var(--gold-bg); color:var(--gold-tx); border:1px solid var(--gold-bd); font-size:11px; font-weight:800;" onclick="bumpPost('${id}')"><i class="fa-solid fa-arrow-up"></i> رفع</button>` : ''}
              <button class="icon-btn" style="width:32px; height:32px; border-radius:8px;" onclick="toggleFav('${id}')" id="favBtn"><i class="${isFav ? 'fa-solid fa-heart text-red-500' : 'fa-regular fa-heart'}"></i></button>
              <button class="icon-btn" style="width:32px; height:32px; border-radius:8px;" onclick="sharePost(decodeURIComponent('${encodeURIComponent(p.game).replace(/'/g,'%27')}'), ${Number(p.price)||0}, '${id}')"><i class="fa-solid fa-share-nodes"></i></button>
          </div>
        </div>
      </div>
      
      <div style="background:var(--success-bg); border:1px solid var(--success-bd); border-radius:10px; padding:10px; display:flex; align-items:center; gap:8px; margin-bottom:14px;">
          <i class="fa-solid fa-shield-check" style="color:var(--success-tx); font-size:18px;"></i>
          <div>
              <b style="font-size:12px; color:var(--success-tx); display:block;">ضمان DAMAN P2P</b>
              <span style="font-size:10px; color:var(--success-tx); font-weight:700;">أموالك محجوزة بأمان حتى تستلم الحساب وتغيّر بياناته.</span>
          </div>
      </div>

      <div style="padding-top:12px;border-top:1px solid var(--border);margin-bottom:14px">
        <b style="font-size:14px;font-weight:900;color:var(--text);display:block;margin-bottom:8px"><i class="fa-solid fa-align-right"></i> وصف الحساب</b>
        <p style="font-size:13px;color:var(--text-2);font-weight:600;line-height:1.8;white-space:pre-line; background:var(--surface-2); padding:10px; border-radius:10px;">${E(p.desc)}</p>
      </div>

      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:12px; cursor:pointer;" onclick="goToSeller('${p.sellerId}')">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <b style="font-size:13px;font-weight:900;color:var(--text)">البائع</b>
            <span style="font-size:10px; color:var(--info-tx); font-weight:800;">عرض الملف الشخصي <i class="fa-solid fa-chevron-left" style="font-size:8px;"></i></span>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
            <div class="avatar-initial" style="width:46px;height:46px;font-size:18px; ${isProSeller ? 'border:2px solid #eab308;' : ''}">${E(initials(p.sellerName))}</div>
            <div style="flex:1;min-width:0">
                <div style="display:flex;align-items:center;gap:4px;margin-bottom:2px">
                    <b style="font-size:15px;font-weight:900;color:var(--text)">${E(p.sellerName)}</b> ${getBadges(p, isProSeller)}
                </div>
                <span style="font-size:11px;color:var(--text-3);font-weight:700">عضو منذ ${new Date(p.sellerSince||Date.now()).toLocaleDateString('ar-EG')}</span>
            </div>
            <div style="text-align:center">
                <span class="trust-meter ${trc}" style="margin-bottom:4px; font-size:10px;" onclick="event.stopPropagation(); showTrust(${tr}, ${p.sellerVerified}, 0, ${avg})"><i class="fa-solid fa-shield-halved"></i> ${tr}% ثقة</span>
                <span class="info-value" style="color:var(--warn-tx);font-size:12px;display:block">${avg ? '⭐ ' + avg.toFixed(1) : 'لا يوجد تقييم'}</span>
            </div>
        </div>
      </div>
    ${offersHtml}
    </div>

    ${p.status === 'active' && !mine ? `
    <div style="position:fixed;bottom:60px;left:0;right:0;padding:10px 15px;background:var(--glass-strong);backdrop-filter:blur(10px);border-top:1px solid var(--border);z-index:40;max-width:640px;margin:0 auto;">
        ${buyBarHtml}
    </div>` : `<p style="text-align:center;font-size:13px;font-weight:800;color:var(--text-4);padding:14px;background:var(--surface);border:1px solid var(--border);border-radius:10px;margin-top:4px">${mine ? 'أنت صاحب هذا الإعلان' : 'الإعلان غير متاح'}</p>`}`;
    
    window._lk = {liked, n: p.likeCount || 0}; paintLike(liked, p.likeCount || 0);
  } catch(e) { bad(e); }
};

const paintLike = (l, n) => { if($('lk')) $('lk').innerHTML = `<i class="fa-${l ? 'solid text-red' : 'regular'} fa-heart" style="${l ? 'color:#dc2626' : ''}"></i> ${n}`; };
window.like = async id => { try { Security.limit('like', 20, 6e4); const {liked:l} = window._lk, r = R(`likes/${id}/${me.uid}`); const c = await runTransaction(R(`posts/${id}/likeCount`), v => v === null ? 0 : l ? (v > 0 ? v - 1 : undefined) : (v || 0) + 1); if (!c.committed) return; await (l ? remove(r) : set(r, true)); const n = c.snapshot.val(); window._lk = {liked: !l, n}; paintLike(!l, n); } catch(e) { bad(e); } };

window.makeOffer = async (postId) => {
  if (!requireAuth()) return;
  try {
    if (!S.negotiationEnabled) throw new Error('التفاوض غير متاح حالياً');
    const p = (await get(R('posts/' + postId))).val();
    if (!p || p.status !== 'active' || !p.negotiable) throw new Error('التفاوض غير متاح على هذا الإعلان.');
    if (p.sellerId === me.uid) throw new Error('لا يمكنك التفاوض على إعلانك.');
    const r = R(`offers/${postId}/${me.uid}`);
    const cur = (await get(r)).val();
    if (cur && cur.status === 'accepted' && (cur.expiresAt || 0) > Date.now()) throw new Error('قبل البائع عرضك بالفعل، أكمل الدفع.');
    const used = cur ? (cur.rounds || 0) : 0;
    if (used >= 3) throw new Error('استنفدت محاولات التفاوض على هذا الإعلان (3 عروض).');
    const { value: v } = await Swal.fire({
      title: 'اعرض سعرك',
      html: `<p style="font-size:12px;font-weight:700;margin-bottom:8px">سعر الإعلان: ${Number(p.price)} ج<br>المحاولات المتبقية: ${3 - used}</p>`,
      input: 'number', inputAttributes: { min: 1, max: p.price - 1, step: 1 }, inputPlaceholder: 'المبلغ الذي ستدفعه (ج)',
      showCancelButton: true, confirmButtonText: 'إرسال العرض', cancelButtonText: 'إلغاء'
    });
    if (v === undefined || v === '') return;
    const price = Security.amount(v, 1, p.price - 1);
    Security.limit('offer', 5, 6e4);
    try {
      await set(r, { price, status: 'pending', rounds: used + 1, sellerId: p.sellerId, buyerName: me.name, updatedAt: Date.now() });
    } catch (e) {
      if (/PERMISSION_DENIED/i.test(String((e && (e.code || e.message)) || ''))) throw new Error('تعذر إرسال العرض. جرّب مبلغاً أعلى.');
      throw e;
    }
    notify(p.sellerId, 'عرض جديد على إعلانك', `${me.name} يعرض ${price} ج على ${p.game}`, 'info', { postId });
    ok('تم إرسال عرضك للبائع');
    openPost(postId, true);
  } catch (e) { bad(e); }
};

window.respondOffer = async (postId, buyerId, accept) => {
  try {
    if (!await ask(accept ? 'قبول هذا العرض؟ سيتمكن المشتري من الشراء بهذا السعر لمدة 12 ساعة.' : 'رفض هذا العرض؟')) return;
    const r = R(`offers/${postId}/${buyerId}`);
    const cur = (await get(r)).val();
    if (!cur || cur.status !== 'pending') throw new Error('هذا العرض لم يعد قيد الانتظار.');
    const now = Date.now();
    const upd = { ...cur, status: accept ? 'accepted' : 'rejected', updatedAt: now };
    if (accept) { upd.acceptedAt = now; upd.expiresAt = now + 12 * 36e5; }
    await set(r, upd);
    const p = (await get(R('posts/' + postId))).val() || {};
    notify(buyerId, accept ? 'تم قبول عرضك' : 'تم رفض عرضك', accept ? `قبل البائع ${cur.price} ج على ${p.game || 'الإعلان'}. أكمل الدفع خلال 12 ساعة.` : `رفض البائع عرضك على ${p.game || 'الإعلان'}.`, 'info', { postId });
    ok(accept ? 'تم قبول العرض' : 'تم رفض العرض');
    openPost(postId, true);
  } catch (e) { bad(e); }
};

window.buy = async function(id, isAutoBuy, useOffer) {
  if(!requireAuth()) return;
  try {
    Security.limit('buy', 3, 6e4);
    if (!await ask(useOffer ? 'هل أنت متأكد من الشراء بالسعر المتفق عليه؟ سيتم حجز المبلغ حتى تؤكد الاستلام.' : isAutoBuy ? 'هل أنت متأكد من الشراء الفوري؟ سيتم خصم المبلغ وتحويلك للدردشة فوراً.' : 'هل أنت متأكد من الشراء؟ سيتم حجز المبلغ حتى تؤكد الاستلام.')) return;
    Swal.fire({title:'جاري تنفيذ الشراء بأمان...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
    const idToken = await auth.currentUser.getIdToken();
    // مفتاح عملية ثابت لهذه المحاولة: إعادة الإرسال (انقطاع شبكة/ضغط مزدوج) لا تخصم مرتين
    const keyName = 'buyKey_' + id + (useOffer ? '_offer' : '');
    let idemKey = sessionStorage.getItem(keyName);
    if (!idemKey) { idemKey = crypto.randomUUID(); sessionStorage.setItem(keyName, idemKey); }
    let response, result;
    try {
      response = await fetch(WORKER_URL + "/buy", { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken }, body: JSON.stringify({ postId: id, isAutoBuy: isAutoBuy, useOffer: !!useOffer, idempotencyKey: idemKey }) });
      result = await response.json();
    } catch (netErr) {
      throw new Error('انقطع الاتصال. أعد المحاولة وسيتم استكمال العملية دون خصم مضاعف.');
    }
    if (!response.ok) {
      if (!result.retryable) sessionStorage.removeItem(keyName); // فشل نهائي: المحاولة القادمة بمفتاح جديد
      throw new Error(result.error || 'فشل الاتصال بالخادم');
    }
    sessionStorage.removeItem(keyName);
    Swal.close(); ok('تم الشراء بنجاح'); openChat(result.chatId);
  } catch(e) { Swal.close(); bad(e); }
};

window.add = function() {
  if(!requireAuth()) return;
  if (!me.verified) {
    $('app').innerHTML = `<div class="card" style="padding:24px;text-align:center;margin-top:20px"><div style="width:80px;height:80px;border-radius:22px;background:var(--warn-bg);border:2px solid var(--warn-bd);display:flex;align-items:center;justify-content:center;color:var(--warn-tx);font-size:32px;margin:0 auto 16px"><i class="fa-solid fa-shield-halved"></i></div>${VS === 'pending' ? `<p style="font-size:14px;font-weight:900;color:var(--warn-tx);margin-bottom:6px">طلب التوثيق قيد المراجعة</p><p style="font-size:11px;color:var(--text-3);font-weight:700">سيتفعّل النشر فور القبول.</p>` : `<p style="font-size:13px;color:var(--text-2);font-weight:700;margin-bottom:16px">يجب توثيق حسابك قبل نشر إعلان.</p><button class="btn btn-primary" style="width:100%;padding:14px;font-size:13px" onclick="go('me')">توثيق الحساب الآن</button>`}</div>`;
    return;
  }

  const isPro = me.isPro && (me.proUntil || 0) > Date.now();
  
  const maxAdsAllowed = isPro ? (Number(S.maxAdsPro) || 50) : (Number(S.maxAdsFree) || 5);
  const myActivePosts = Object.values(P).filter(p => p.sellerId === me.uid && p.status === 'active').length;
  
  if (myActivePosts >= maxAdsAllowed) {
      if (isPro) {
          return bad(new Error(`لقد وصلت للحد الأقصى للإعلانات المسموح بها في الباقة المميزة (${maxAdsAllowed} إعلان).`));
      } else {
          return Swal.fire({
              icon: 'warning',
              title: 'وصلت للحد الأقصى',
              html: `لقد وصلت للحد الأقصى للإعلانات المجانية (${maxAdsAllowed}).<br>قم بترقية حسابك إلى <b>الباقة المميزة VIP</b> لنشر المزيد من الإعلانات.`,
              showCancelButton: true,
              confirmButtonText: 'ترقية الآن',
              cancelButtonText: 'إلغاء'
          }).then(r => { if(r.isConfirmed) { go('me'); setTimeout(()=>upgradePro(), 500); } });
      }
  }

  const gamesList = S.games && S.games.length > 0 ? S.games : ['فري فاير','ببجي موبايل','كلاش أوف كلانس','فورتنايت','روبلوكس'];
  const serversList = S.servers && S.servers.length > 0 ? S.servers : ['MENA','Europe','Asia','Global','North America'];
  const linkTypes = ['Google','Facebook','Apple','Email'];
  
  $('app').innerHTML = `
  <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px"><div style="width:38px;height:38px;border-radius:10px;background:#18181b;color:#fff;display:flex;align-items:center;justify-content:center;font-size:15px"><i class="fa-solid fa-plus"></i></div><h2 style="font-size:18px;font-weight:900;color:var(--text)">إعلان جديد</h2></div>
  <div class="card">
    <label style="font-size:11px;font-weight:800;color:var(--text-3);display:block;margin-bottom:5px">اسم اللعبة</label><select id="a_g" style="margin-bottom:12px">${gamesList.map(g => `<option value="${E(g)}">${E(g)}</option>`).join('')}</select>
    <label style="font-size:11px;font-weight:800;color:var(--text-3);display:block;margin-bottom:5px">السيرفر</label><select id="a_s" style="margin-bottom:12px">${serversList.map(s => `<option value="${E(s)}">${E(s)}</option>`).join('')}</select>
    <label style="font-size:11px;font-weight:800;color:var(--text-3);display:block;margin-bottom:5px">وصف الحساب</label><textarea id="a_d" placeholder="اكتب تفاصيل الحساب..." rows="4" style="margin-bottom:12px"></textarea>
    <label style="font-size:11px;font-weight:800;color:var(--text-3);display:block;margin-bottom:5px">السعر (ج)</label><input id="a_p" type="number" placeholder="مثال: 500" style="margin-bottom:12px">
    ${S.negotiationEnabled ? `
    <label style="display:flex; align-items:center; gap:8px; font-size:12px; font-weight:800; margin-bottom:10px; background:var(--surface-2); padding:10px; border-radius:8px; border:1px solid var(--border);">
        <input type="checkbox" id="a_neg" style="width:auto; margin:0;"> تفعيل زر «تفاوض» (يسمح للمشترين بعرض سعر أقل)
    </label>
    <div id="a_neg_box" class="hidden" style="margin-bottom:12px">
        <label style="font-size:11px;font-weight:800;color:var(--text-3);display:block;margin-bottom:5px">أدنى سعر تقبله (ج) — سري ولا يراه المشترون</label>
        <input id="a_min" type="number" placeholder="مثال: 400">
    </div>` : ''}
    <label style="font-size:11px;font-weight:800;color:var(--text-3);display:block;margin-bottom:5px">نوع الربط</label><select id="a_l" style="margin-bottom:12px" onchange="updateLinkInput()">${linkTypes.map(l => `<option value="${l}">${l}</option>`).join('')}</select>
    
    ${isPro ? `
    <label style="display:flex; align-items:center; gap:8px; font-size:12px; font-weight:800; margin-bottom:12px; background:var(--gold-bg); padding:10px; border-radius:8px; border:1px solid var(--gold-bd); color:var(--gold-tx);">
        <input type="checkbox" id="a_auto" style="width:auto; margin:0;"> تفعيل "الشراء الفوري" (يتحول المبلغ فوراً لبائعك بمجرد الضغط)
    </label>
    ` : ''}

    <label style="font-size:11px;font-weight:800;color:var(--text-3);display:block;margin-bottom:5px">صور الحساب (حتى 10 صور)</label>
    <div style="position:relative;border:2px dashed var(--border-2);background:var(--surface-2);border-radius:12px;padding:20px;text-align:center;cursor:pointer;margin-bottom:12px"><input id="a_f" type="file" accept="image/*" multiple style="position:absolute;inset:0;opacity:0;cursor:pointer"><i class="fa-solid fa-cloud-arrow-up" style="font-size:26px;color:var(--text-3);margin-bottom:6px;display:block"></i><span style="font-size:12px;font-weight:800;color:var(--text-2);display:block">اضغط لاختيار الصور</span><span id="file-count" style="font-size:10.5px;color:var(--text-3);font-weight:700;margin-top:4px;display:block"></span></div>
    <div style="background:var(--info-bg);border:1px solid var(--info-bd);border-radius:10px;padding:11px;margin-bottom:14px"><p style="font-size:12px;color:var(--info-tx);font-weight:900;margin-bottom:4px"><i class="fa-solid fa-shield-halved"></i> لا تكتب بيانات الدخول هنا</p><p style="font-size:11px;color:var(--text-3);line-height:1.8">لن يُطلب منك إيميل أو كلمة مرور مع الإعلان. بعد إتمام البيع يظهر لك زر <b>نقل الملكية</b> في الدردشة، وتُرسَل البيانات مشفّرة للمشتري فقط ولا يراها الدعم الفني.</p></div>
    <button class="btn btn-primary" style="width:100%;padding:14px;font-size:13px" id="a_b">نشر للمراجعة</button>
  </div>`;
  
  window.updateLinkInput = () => {};
  updateLinkInput();
  
  if ($('a_neg')) $('a_neg').onchange = e => $('a_neg_box').classList.toggle('hidden', !e.target.checked);
  $('a_f').onchange = e => { const len = e.target.files.length; if(len > 10) { bad(new Error('الحد الأقصى 10 صور')); e.target.value=''; $('file-count').textContent = ''; return; } $('file-count').textContent = `تم اختيار ${len} صور`; };
  
  $('a_b').onclick = async () => {
    if(!requireAuth()) return;
    try {
      Security.limit('post', 5, 36e5);
      const g = Security.text($('a_g').value, 2, 40), sv = Security.text($('a_s').value, 1, 40), d = Security.text($('a_d').value, 10, 800), pr = Security.amount($('a_p').value, 1, 100000000);
      const fs = [...$('a_f').files]; 
      if (fs.length === 0) throw new Error('ارفع صور الحساب');
      const wantNeg = !!(S.negotiationEnabled && $('a_neg') && $('a_neg').checked);
      let minPrice = 0;
      if (wantNeg) {
        minPrice = Math.round(Number($('a_min').value));
        if (!Number.isFinite(minPrice) || minPrice < 1 || minPrice >= pr) throw new Error('أدنى سعر للتفاوض يجب أن يكون أقل من سعر الإعلان');
      }
      
      $('a_b').disabled = true; $('a_b').innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري معالجة ورفع الصور...';
      Swal.fire({title:'جاري رفع الصور للسيرفر...', didOpen:()=>Swal.showLoading(), showConfirmButton:false}); 
      
      const photos = []; for (const f of fs) { photos.push(await img(f)); }

      const id = push(R('posts')).key; 
      
      const isAutoBuyChecked = isPro && $('a_auto') ? $('a_auto').checked : false;

      await set(R('posts/' + id), { sellerId: me.uid, sellerName: me.name, sellerVerified: me.verified, sellerSince: me.createdAt, game: g, server: sv, desc: d, price: pr, linkType: $('a_l').value, photos, likeCount: 0, status: isPro ? 'active' : 'pending', createdAt: Date.now(), featured: isPro ? true : false, isAutoBuy: isAutoBuyChecked, negotiable: wantNeg });
      if (wantNeg) { try { await set(R('post_negotiation/' + id), { minPrice }); } catch (e) { await update(R('posts/' + id), { negotiable: false }).catch(() => {}); } }
      Swal.close(); 
      if(isPro) { ok('تم نشر إعلانك فوراً (عضوية VIP)'); } else { ok('تم الإرسال للمراجعة'); }
      go('feed');
    } catch(e) { Swal.close(); bad(e); $('a_b').disabled = false; $('a_b').innerHTML = 'نشر للمراجعة'; }
  };
};

async function wanted() {
    if(!requireAuth()) return;
    $('app').innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;"><h2 style="font-size:18px; font-weight:900; color:var(--text);"><i class="fa-solid fa-bullhorn" style="color:var(--warn-solid);"></i> طلبات الشراء</h2><button class="btn btn-primary" style="padding:8px 12px; font-size:12px;" onclick="addWanted()"><i class="fa-solid fa-plus"></i> أضف طلبك</button></div><div id="wanted-list" style="display:grid; gap:8px;"><div class="skeleton" style="height:80px;"></div><div class="skeleton" style="height:80px;"></div></div>`;
    U.push(onValue(query(R('wanted_posts'), limitToLast(50)), s => {
        const w = Object.entries(s.val() || {}).map(([id, p]) => ({id, ...p})).sort((a,b) => b.createdAt - a.createdAt);
        if(w.length === 0) { $('wanted-list').innerHTML = '<div style="text-align:center; padding:40px; color:var(--text-4); font-weight:700;">لا توجد طلبات شراء حالياً.</div>'; return; }
        $('wanted-list').innerHTML = w.map(p => `<div class="card" style="padding:12px;"><div style="display:flex; justify-content:space-between; margin-bottom:6px;"><b style="font-size:14px; color:var(--text);">${E(p.game)}</b><b style="font-size:14px; color:var(--success-tx);">${p.budget} ج</b></div><p style="font-size:11px; color:var(--text-3); margin-bottom:10px;">${E(p.desc)}</p><div style="display:flex; justify-content:space-between; align-items:center;"><span style="font-size:10px; color:var(--text-4);">بواسطة ${E(p.buyerName)} · ${ago(p.createdAt)}</span><button class="btn btn-ghost" style="padding:4px 10px; font-size:11px;" onclick="chatWithBuyer('${p.buyerId}', '${p.id}')">تواصل معه</button></div></div>`).join('');
    }));
}
window.addWanted = () => {
    if(!requireAuth()) return;
    const gamesList = S.games && S.games.length > 0 ? S.games : ['فري فاير','ببجي موبايل','كلاش أوف كلانس','فورتنايت','روبلوكس'];
    form('طلب شراء جديد', `<select id="w_g">${gamesList.map(g => `<option value="${E(g)}">${E(g)}</option>`).join('')}</select><input id="w_b" type="number" placeholder="ميزانيتك (ج)"><textarea id="w_d" placeholder="اكتب تفاصيل الحساب الذي تبحث عنه..."></textarea>`, async () => {
        const g = Security.text($('w_g').value, 2, 40), b = Security.amount($('w_b').value, 1, 100000000), d = Security.text($('w_d').value, 5, 500);
        await set(push(R('wanted_posts')), { buyerId: me.uid, buyerName: me.name, game: g, budget: b, desc: d, createdAt: Date.now() });
        ok('تم نشر طلب الشراء'); wanted();
    });
};
window.chatWithBuyer = async (buyerId, wantedId) => {
    if(!requireAuth()) return;
    if(buyerId === me.uid) return bad(new Error('هذا طلبك الخاص.'));
    try {
        Swal.fire({title:'جاري التحميل...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
        const cid = `wanted_${wantedId}_${me.uid}_${Date.now()}`;
        await set(R('chats/' + cid), { buyerId, sellerId: me.uid, buyerName: (await get(R('users/'+buyerId+'/name'))).val() || 'مشتري', sellerName: me.name, lastMessage: 'استفسار عن طلبك', dealStatus: '', status: 'open', updatedAt: Date.now(), adminRead: false });
        await set(R(`user_chats/${buyerId}/${cid}`), true);
        await set(R(`user_chats/${me.uid}/${cid}`), true);
        Swal.close(); openChat(cid);
    } catch(e) { Swal.close(); bad(e); }
};

async function chats() {
  if(!requireAuth()) return;
  $('app').innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px"><button class="btn btn-primary" onclick="supportChat()" style="padding:12px"><i class="fa-solid fa-headset"></i> الدعم الفني</button><button class="btn btn-ghost" onclick="go('orders')" style="padding:12px"><i class="fa-solid fa-receipt"></i> طلباتي</button></div><div id="cl" style="display:grid;gap:8px"></div>`;
  U.push(onValue(R('user_chats/' + me.uid), async s => {
    const ids = Object.keys(s.val() || {});
    const cs = (await Promise.all(ids.map(async i => { try { const c = (await get(R('chats/' + i))).val(); if (!c) return null; if (c.status === 'closed') return null; return [i, c]; } catch { return null; } }))).filter(x => x && x[1]).sort((a,b) => b[1].updatedAt - a[1].updatedAt);
    if ($('cl')) {
      if (cs.length === 0) { $('cl').innerHTML = `<div style="text-align:center;padding:20px;color:var(--text-4);font-size:12px;font-weight:700">لا توجد محادثات</div>`; } 
      else {
        $('cl').innerHTML = cs.map(([i,c]) => `<div class="card" style="cursor:pointer;padding:12px" onclick="openChat('${i}')"><div style="display:flex;align-items:center;gap:8px"><div class="avatar-initial" style="width:36px;height:36px;font-size:13px">${E(initials(c.buyerId === me.uid ? c.sellerName : c.buyerName))}</div><div style="flex:1;min-width:0"><b style="font-size:12.5px;font-weight:900;color:var(--text);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(c.buyerId === me.uid ? c.sellerName : c.buyerName)}</b><p style="font-size:10.5px;color:var(--text-3);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(c.lastMessage || '—')}</p></div><div style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex-shrink:0">${c.dealStatus ? `<span class="badge badge-info">${E(c.dealStatus)}</span>` : ''}<i class="fa-solid fa-chevron-left" style="color:var(--text-4);font-size:10px"></i></div></div></div>`).join('');
      }
    }
  }));
}

window.supportChat = async () => {
  if(!requireAuth()) return;
  try {
    Swal.fire({title:'جاري التحميل...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
    const myChats = (await get(R('user_chats/' + me.uid))).val() || {};
    const ids = Object.keys(myChats).filter(id => id.startsWith('support_' + me.uid));
    let activeCid = null;
    for (let id of ids) { const c = (await get(R('chats/' + id))).val(); if (c && c.status !== 'closed') { activeCid = id; break; } }
    
    if (activeCid) { Swal.close(); openChat(activeCid); } 
    else {
        if (me.suspended) { Swal.close(); return bad(new Error('حسابك محظور حالياً. لا يمكنك فتح تذاكر دعم جديدة.')); }
        const cid = `support_${me.uid}_${Date.now()}`;
        await set(R('chats/' + cid), { buyerId: me.uid, sellerId: 'admin_support', buyerName: me.name, sellerName: 'الدعم الفني', lastMessage: 'تذكرة جديدة', dealStatus: '', status: 'open', updatedAt: Date.now(), adminRead: false });
        await set(R(`user_chats/${me.uid}/${cid}`), true);
        if(S.autoReplyText) { try { await set(push(R(`chats/${cid}/messages`)), { senderId: 'admin_support', type: 'admin', text: S.autoReplyText, createdAt: Date.now() }); } catch(_) {} }
        Swal.close(); openChat(cid);
    }
  } catch(e) { Swal.close(); bad(e); }
};

async function send(cid, text, image) {
  if(!requireAuth()) return;
  Security.limit('msg', 20, 6e4);
  const m = {senderId: me.uid, type: image ? 'image' : 'text', createdAt: Date.now(), read: false};
  if (image) m.imageUrl = image; else m.text = Security.chat(Security.text(text, 1, 1000));
  await set(push(R(`chats/${cid}/messages`)), m);
  await update(R('chats/' + cid), {lastMessage: image ? '📷 صورة' : m.text.slice(0, 60), updatedAt: Date.now(), adminRead: false});
  
}

window.openChat = cid => {
  if(!requireAuth()) return;
  clearU(); view = 'chat'; let c = null, d = null, last = 0;
  $('app').innerHTML = `
  <div class="chat-shell">
    <div class="chat-header">
      <button class="icon-btn" onclick="go('chats')" style="width:30px;height:30px"><i class="fa-solid fa-arrow-right" style="font-size:11px"></i></button>
      <div id="chat-avatar" class="chat-avatar">?</div>
      <div class="chat-info"><div id="ch" class="chat-name">—</div><div id="chat-status" class="chat-status"><span class="status-dot"></span><span>—</span></div></div>
    </div>
    <div id="dp"></div>
    <div id="ms" class="chat-messages"></div>
    <p id="ty" style="font-size:10px;font-weight:800;color:var(--info-tx);height:16px;padding:0 12px;margin-top:4px"></p>
    <div class="chat-input-bar">
      <input type="file" id="mf" accept="image/*" style="display:none">
      <button class="icon-btn" onclick="document.getElementById('mf').click()"><i class="fa-solid fa-image"></i></button>
      <input id="mi" placeholder="اكتب رسالة...">
      <button class="btn btn-primary" id="mb" style="padding:8px 12px;min-height:38px"><i class="fa-solid fa-paper-plane"></i></button>
    </div>
  </div>`;
  
  const markRead = async () => {
      try {
          const idToken = await auth.currentUser.getIdToken();
          await fetch(WORKER_URL + "/mark-read", {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken },
              body: JSON.stringify({ chatId: cid })
          });
      } catch(_) {}
  };
  markRead();
  
  const doSend = async (t, i) => { try { await send(cid, t, i); if (!i) $('mi').value = ''; } catch(e) { bad(e); } };
  $('mb').onclick = () => doSend($('mi').value);
  $('mi').onkeydown = e => e.key === 'Enter' && doSend($('mi').value);
  
  $('mf').onchange = async e => { 
      try { if (e.target.files[0]) { Swal.fire({title:'جاري رفع الصورة...', didOpen:()=>Swal.showLoading(), showConfirmButton:false}); const url = await img(e.target.files[0]); await doSend('', url); Swal.close(); } } 
      catch(x) { Swal.close(); bad(x); } 
  };
  
  $('mi').oninput = () => { if (Date.now() - last > 2500) { last = Date.now(); set(R(`chats/${cid}/typing/${me.uid}`), last).catch(()=>{}); } };
  
  const renderMsg = m => {
    if (m.type === 'image' && Security.safeUrl(m.imageUrl)) { return `<img src="${m.imageUrl}" style="border-radius:8px;max-height:200px;max-width:100%;object-fit:contain;cursor:pointer;display:block" onclick="openCustomZoom('${m.imageUrl}')">`; }
    else if (m.type === 'transaction') { return `<div style="width:100%;display:flex;justify-content:center;margin:6px 0"><div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:8px 12px;font-size:11px;text-align:right;max-width:260px" dir="rtl"><div style="font-weight:900;color:var(--success-tx);margin-bottom:5px;display:flex;justify-content:space-between;gap:8px"><span><i class="fa-solid fa-receipt"></i> ${m.txType || 'معاملة'}</span><span style="color:var(--text-4);font-size:9px" dir="ltr">#${(m.txId||'').slice(0,8)}</span></div><div style="display:flex;justify-content:space-between;color:var(--text-3);margin-bottom:2px"><span>المبلغ:</span><b style="color:var(--text)">${m.amount} ج</b></div><div style="display:flex;justify-content:space-between;color:var(--text-3)"><span>الحالة:</span><b style="color:${m.status==='approved'||m.status==='completed'?'var(--success-tx)':'var(--warn-tx)'}">${m.status}</b></div></div></div>`; }
    else if (m.type === 'system') { return `<div class="msg-system"><div class="msg-system-bubble"><i class="fa-solid fa-circle-info"></i> ${E(m.text)}</div></div>`; }
    else if (m.type === 'admin') { return `<div class="msg-admin"><div class="msg-admin-bubble" style="white-space:pre-line;text-align:right;direction:rtl;"><i class="fa-solid fa-headset"></i> ${E(m.text)}</div></div>`; }
    return E(m.text);
  };
  
  U.push(onValue(R('chats/' + cid), s => {
    c = s.val(); if (!c) return;
    const otherName = c.buyerId === me.uid ? c.sellerName : c.buyerName;
    $('ch').textContent = otherName + (c.frozen ? ' • مجمّدة' : '') + (c.status === 'closed' ? ' • مغلقة' : '');
    $('chat-avatar').textContent = initials(otherName);
    const statusEl = $('chat-status');
    if (c.status === 'closed') statusEl.innerHTML = '<span class="status-dot closed"></span><span>مغلقة</span>';
    else if (c.frozen) statusEl.innerHTML = '<span class="status-dot frozen"></span><span>مجمدة</span>';
    else statusEl.innerHTML = '<span class="status-dot"></span><span>نشطة</span>';
    const t = c.typing || {}; $('ty').textContent = Object.entries(t).some(([u,v]) => u !== me.uid && Date.now() - v < 4000) ? 'يكتب الآن...' : '';
    if (c.dealId && typeof c.dealId === 'string' && c.dealId.trim() !== '' && !d) { U.push(onValue(R('deals/' + c.dealId), x => { d = x.val(); if (d) dealPanel(cid, c, d); })); }
    if (d) { dealPanel(cid, c, d); TX.ensureKey(cid, c, d); } const isClosed = c.status === 'closed'; const isFrozen = c.frozen;
    if (isClosed || isFrozen) { $('mi').disabled = true; $('mb').disabled = true; $('mf').disabled = true; $('mi').placeholder = isClosed ? 'تم إغلاق التذكرة' : 'الدردشة مجمدة'; $('mb').style.opacity = 0.5; } 
    else { $('mi').disabled = false; $('mb').disabled = false; $('mf').disabled = false; $('mi').placeholder = 'اكتب رسالة...'; $('mb').style.opacity = 1; }
  }));
  
  U.push(onValue(query(R(`chats/${cid}/messages`), limitToLast(100)), s => {
    const a = Object.values(s.val() || {}).sort((x,y) => x.createdAt - y.createdAt);
    if (a.length === 0) { $('ms').innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-4);font-size:12px;font-weight:700">لا توجد رسائل</div>'; return; }
    TX.last[cid] = a; TX.ensureKey(cid, c, d);
    $('ms').innerHTML = a.map(m => {
      const tx = TX.card(m, c); if (tx !== null) return tx;
      if (m.type === 'transaction' || m.type === 'system' || m.type === 'admin') { return renderMsg(m); }
      const isMe = m.senderId === me.uid; const align = isMe ? 'me' : 'other';
      return `<div class="msg-row ${align}"><div class="msg-bubble ${align}">${renderMsg(m)}<span class="msg-time">${timeOnly(m.createdAt)}</span></div></div>`;
    }).join('');
    $('ms').scrollTop = 1e9;
    if (a.some(m => m.senderId !== me.uid && !m.read)) markRead();
  }));
};

window.closeChatUser = async cid => {
  if(!requireAuth()) return;
  try {
    if (!await ask('إغلاق الدردشة؟ ستختفي من الدردشات وتبقى في "طلباتي".')) return;
    const idToken = await auth.currentUser.getIdToken();
    const response = await fetch(WORKER_URL + "/close-chat", {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken },
      body: JSON.stringify({ chatId: cid })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'فشل الإغلاق');
    ok('تم إغلاق الدردشة');
    go('chats');
  } catch(e) { bad(e); }
};

function refreshChatAlerts() {
  if (!me) return;
  let n = 0; const pops = [];
  CHW.forEach((c, cid) => {
    if (c.status === 'closed' || !c.dealId) return;
    const st = CHD.get(cid);
    if (c.sellerId === me.uid && st === 'held') { n++; pops.push([cid, c]); }
    else if (c.buyerId === me.uid && st === 'delivered') n++;
  });
  const b = $('cb'); if (b) { b.textContent = n; b.style.display = n ? 'flex' : 'none'; }
  pops.forEach(([cid, c]) => {
    if (shownDeal.has(cid)) return; shownDeal.add(cid);
    Swal.fire({ icon: 'info', title: 'لديك صفقة جارية', html: `<div style="font-size:13px;line-height:1.8">تم حجز مبلغ صفقة جديدة مع <b>${E(c.buyerName || 'المشتري')}</b>.<br>الدردشة مفتوحة الآن، قم بالتسليم ثم اضغط "تأكيد التسليم".</div>`, confirmButtonText: 'فتح الدردشة', showCancelButton: true, cancelButtonText: 'لاحقاً' }).then(r => { if (r.isConfirmed) openChat(cid); });
  });
}
function watchChats(ids) {
  ids.forEach(cid => {
    if (cid.startsWith('support_') || CHWsub.has(cid)) return;
    CHWsub.add(cid);
    GU.push(onValue(R('chats/' + cid), s => {
      const c = s.val();
      if (!c) { CHW.delete(cid); CHD.delete(cid); refreshChatAlerts(); return; }
      CHW.set(cid, c);
      if (c.dealId && typeof c.dealId === 'string' && !CHWsub.has('d_' + cid)) {
        CHWsub.add('d_' + cid);
        GU.push(onValue(R('deals/' + c.dealId), x => { const d = x.val(); if (d) CHD.set(cid, d.status); refreshChatAlerts(); }, () => {}));
      }
      refreshChatAlerts();
    }, () => {}));
  });
}

function dealPanel(cid, c, d) {
  const el = $('dp'); if (!el || !d) return;
  const isBuyer = d.buyerId === me.uid; const isSeller = d.sellerId === me.uid; let btns = '';
  if (d.status === 'disputed') btns = `<span class="badge badge-warning"><i class="fa-solid fa-triangle-exclamation"></i> نزاع مفتوح</span>`;
  else if (d.status === 'held') {
    if (isBuyer) btns = `<button class="btn btn-ghost" style="padding:5px 10px;font-size:10px" onclick="dispute('${cid}')">إبلاغ</button>`;
    else if (isSeller) btns = `<button class="btn btn-success" style="padding:5px 10px;font-size:10px" onclick="openTransfer('${cid}')"><i class="fa-solid fa-key"></i> نقل الملكية</button>`;
  } else if (d.status === 'delivered') {
    if (isBuyer) {
        btns = `<button class="btn btn-warning" style="padding:5px 10px;font-size:10px" onclick="openVault('${cid}','${d.postId}')"><i class="fa-solid fa-lock-open"></i> فتح البيانات</button>
                <button class="btn btn-success" style="padding:5px 10px;font-size:10px" onclick="confirmRx('${cid}')">تأكيد الاستلام</button>
                <button class="btn btn-danger" style="padding:5px 10px;font-size:10px" onclick="dispute('${cid}')">نزاع</button>`;
    } else if (isSeller) {
        btns = `<span style="font-size:10px;color:var(--text-3);font-weight:800">بانتظار المشتري</span> <button class="btn btn-ghost" style="padding:5px 10px;font-size:10px" onclick="openTransfer('${cid}')">إعادة إرسال</button>`;
    }
  } else if (d.status === 'completed') {
    btns = `<span class="badge badge-success"><i class="fa-solid fa-check"></i> مكتملة</span>`;
    if (isBuyer) {
        btns += `<button class="btn btn-warning" style="padding:5px 10px;font-size:10px;margin-right:4px" onclick="openVault('${cid}','${d.postId}')"><i class="fa-solid fa-lock-open"></i> فتح البيانات</button>
                 <button class="btn btn-ghost" style="padding:5px 10px;font-size:10px;margin-right:4px" onclick="rate('${d.sellerId}','${c.dealId}')">تقييم</button>`;
    }
  } else if (d.status === 'refunded') { btns = `<span class="badge badge-danger"><i class="fa-solid fa-rotate-left"></i> مسترد</span>`; }
  if (['completed','refunded','cancelled'].includes(d.status) && c && c.status !== 'closed') btns += `<button class="btn btn-danger" style="padding:5px 10px;font-size:10px;margin-right:4px" onclick="closeChatUser('${cid}')"><i class="fa-solid fa-xmark"></i> إغلاق الدردشة</button>`;
  else if (c && c.status === 'closed') btns += `<span class="badge badge-neutral" style="margin-right:4px"><i class="fa-solid fa-lock"></i> مغلقة</span>`;
  const steps = ['held', 'delivered', 'completed']; const idx = steps.indexOf(d.status);
  const step = (label, done, icon) => `<div class="deal-step"><div class="deal-step-circle ${done ? 'done' : ''}"><i class="fa-solid ${icon}"></i></div><span class="deal-step-label ${done ? 'done' : ''}">${label}</span></div>`;
  el.innerHTML = `<div class="deal-panel"><div class="deal-header"><b class="deal-amount">${d.amount} ج</b><div class="deal-actions">${btns}</div></div><div class="deal-steps">${step('الدفع', true, 'fa-check')}${step('التسليم', idx >= 1, 'fa-box')}${step('الاكتمال', idx >= 2, 'fa-flag-checkered')}</div></div>`;
  el.insertAdjacentHTML('beforeend', TX.tip(d, isBuyer, isSeller));
}

window.deliver = async cid => {
    if(!requireAuth()) return;
    try {
        if (!await ask('هل سلّمت بيانات الحساب بالكامل؟')) return;
        Swal.fire({title:'جاري التسليم...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
        const idToken = await auth.currentUser.getIdToken();
        const response = await fetch(WORKER_URL + "/deliver", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken },
            body: JSON.stringify({ chatId: cid })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'فشل التسليم');
        Swal.close(); ok('تم تحديد الحساب كمسلم');
    } catch(e) { Swal.close(); bad(e); }
};

window.reveal = async (pid, cid) => {
    if(!requireAuth()) return;
    const confirmed = await Swal.fire({
        icon: 'warning',
        title: '⚠️ تحذير قبل عرض البيانات',
        html: `<div style="text-align:right; font-size:13px; line-height:1.9; padding:8px;">
            <p style="color:#991b1b; font-weight:900; background:#fef2f2; padding:10px; border-radius:8px; border:1px solid #fecaca; margin-bottom:10px;">
                قراءة هذا التحذير شرط لعرض بيانات الحساب.
            </p>
            <p><b>بالضغط على "أوافق" فإنك تقر:</b></p>
            <ul style="padding-right:20px; margin:10px 0;">
                <li>✅ <b>استلمت الحساب</b> وهو مطابق للوصف.</li>
                <li>✅ <b>أنت المسؤول الوحيد</b> عن تأمينه (تغيير كلمة المرور والبريد فوراً).</li>
                <li>✅ <b>لا يحق لك فتح نزاع</b> لاحقاً بادعاء "لم أستلم".</li>
                <li>✅ <b>تم تسجيل هذه العملية</b> في سجلات المنصة.</li>
            </ul>
            <p style="color:#b45309; font-weight:800; font-size:12px;">
                ⚠️ أي نزاع لاحق سيُرفض إلا إذا أثبت ببيانات جديدة أن الحساب غير مطابق للوصف.
            </p>
            <label style="display:flex; gap:10px; align-items:flex-start; margin-top:14px; padding:12px; background:#fef2f2; border:2px solid #fecaca; border-radius:10px; cursor:pointer;">
                <input type="checkbox" id="reveal-agree" style="width:auto; margin-top:3px;">
                <span style="color:#991b1b; font-weight:800; font-size:12px;">أوافق وأتحمل المسؤولية الكاملة.</span>
            </label>
        </div>`,
        showCancelButton: true,
        confirmButtonText: 'أوافق وأعرض البيانات',
        cancelButtonText: 'إلغاء',
        width: '95%',
        preConfirm: () => {
            const cb = document.getElementById('reveal-agree');
            if (!cb || !cb.checked) { Swal.showValidationMessage('يجب الموافقة لعرض البيانات'); return false; }
            return true;
        }
    });
    if (!confirmed.isConfirmed) return;
    try {
        Swal.fire({title:'جاري فك التشفير...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
        const idToken = await auth.currentUser.getIdToken();
        const response = await fetch(WORKER_URL + "/decrypt", { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken }, body: JSON.stringify({ postId: pid, chatId: cid }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'فشل الاتصال بالخادم');
        Swal.fire({ title:'بيانات الحساب', html:`<div style="background:var(--warn-bg);border:1px solid var(--warn-bd);padding:14px;border-radius:10px;text-align:left;margin-top:6px" dir="ltr"><p style="font-size:12px;margin-bottom:6px;color:var(--warn-tx)"><b>Email:</b> <span style="user-select:all">${E(result.email)}</span></p><p style="font-size:12px;color:var(--warn-tx)"><b>Password:</b> <span style="user-select:all">${E(result.password)}</span></p></div><p style="font-size:11px;color:var(--text-3);margin-top:10px;font-weight:700;">💡 غيّر كلمة المرور والبريد الآن.</p>`, confirmButtonText: 'نسخ وإغلاق' }).then(r => { if (r.isConfirmed) navigator.clipboard.writeText(`Email: ${result.email}\nPass: ${result.password}`); });
    } catch(e) { Swal.close(); bad(e); }
};

window.confirmRx = async cid => { 
    if(!requireAuth()) return; 
    try { 
        if (!await ask('هل فتحت البيانات وتأكدت أن الحساب مطابق للوصف وغيّرت بياناته؟ بعد التأكيد يُحوَّل المبلغ للبائع ولا يمكن التراجع.')) return; 
        Swal.fire({title:'جاري تأكيد الاستلام...', didOpen:()=>Swal.showLoading()});
        const idToken = await auth.currentUser.getIdToken();
        const response = await fetch(WORKER_URL + "/confirm-receipt", { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken }, body: JSON.stringify({ chatId: cid }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'فشل الاتصال بالخادم');
        Swal.close(); ok('تم تأكيد الاستلام بنجاح'); 
    } catch(e) { Swal.close(); bad(e); } 
};

window.dispute = async cid => {
    if(!requireAuth()) return;
    const {value: r} = await Swal.fire({ title:'سبب النزاع / الإبلاغ', input:'textarea', placeholder:'اكتب تفاصيل المشكلة بوضوح...', showCancelButton:true, confirmButtonText:'إرسال للإدارة', cancelButtonText:'إلغاء' });
    if (!r) return;
    try {
        Swal.fire({title:'جاري الإرسال...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
        const idToken = await auth.currentUser.getIdToken();
        const response = await fetch(WORKER_URL + "/dispute", {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken },
            body: JSON.stringify({ chatId: cid, reasonText: Security.text(r, 5, 500) })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'فشل فتح النزاع');
        Swal.close(); ok('تم فتح النزاع وسيراجعه الدعم');
    } catch(e) { Swal.close(); bad(e); }
};
window.rate = async (sid, dealId) => { if(!requireAuth()) return; if (!sid || !dealId) return bad(new Error('معرف غير صالح')); const {value: v} = await Swal.fire({title:'تقييم البائع', input:'select', inputOptions:{5:'⭐⭐⭐⭐⭐',4:'⭐⭐⭐⭐',3:'⭐⭐⭐',2:'⭐⭐',1:'⭐'}, showCancelButton:true}); if (!v) return; try { const idToken = await auth.currentUser.getIdToken(); const r = await fetch(WORKER_URL + '/rate', { method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer '+idToken}, body: JSON.stringify({ dealId, sellerId: sid, rating: +v }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'فشل التقييم'); ok('شكراً لتقييمك'); } catch(e) { bad(e); } };

async function wallet() {
  if(!requireAuth()) return;
  $('app').innerHTML = `<div style="background:#18181b;border-radius:14px;padding:20px;color:#fff;margin-bottom:14px;position:relative;overflow:hidden"><div style="position:absolute;top:-40%;right:-20%;width:60%;height:200%;background:radial-gradient(circle,rgba(255,255,255,0.08) 0%,transparent 70%);pointer-events:none"></div><p style="font-size:11px;opacity:0.8;font-weight:700;margin-bottom:4px;position:relative">الرصيد المتاح</p><b style="font-size:32px;font-weight:900;letter-spacing:-0.02em;position:relative">${me.balance} <span style="font-size:14px;font-weight:700">ج</span></b><div style="display:flex;align-items:center;gap:4px;margin-top:8px;font-size:10px;font-weight:800;opacity:0.7;position:relative"><i class="fa-solid fa-lock" style="font-size:9px"></i>محفظة مؤمّنة ومشفرة</div></div><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px"><button onclick="deposit()" style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;box-shadow:var(--shadow);min-height:80px"><div style="width:36px;height:36px;border-radius:10px;background:var(--success-bg);color:var(--success-tx);display:flex;align-items:center;justify-content:center;font-size:14px"><i class="fa-solid fa-arrow-down"></i></div><span style="font-size:11px;font-weight:900;color:var(--text)">شحن</span></button><button onclick="withdraw()" style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;box-shadow:var(--shadow);min-height:80px"><div style="width:36px;height:36px;border-radius:10px;background:var(--danger-bg);color:var(--danger-tx);display:flex;align-items:center;justify-content:center;font-size:14px"><i class="fa-solid fa-arrow-up"></i></div><span style="font-size:11px;font-weight:900;color:var(--text)">سحب</span></button><button onclick="coupon()" style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:6px;box-shadow:var(--shadow);min-height:80px"><div style="width:36px;height:36px;border-radius:10px;background:var(--warn-bg);color:var(--warn-tx);display:flex;align-items:center;justify-content:center;font-size:14px"><i class="fa-solid fa-ticket"></i></div><span style="font-size:11px;font-weight:900;color:var(--text)">كوبون</span></button></div><h3 style="font-size:14px;font-weight:900;color:var(--text);margin-bottom:10px;display:flex;align-items:center;gap:6px"><i class="fa-solid fa-clock-rotate-left" style="color:var(--text-3);font-size:12px"></i> سجل المعاملات</h3><div id="tx-history" style="display:grid;gap:6px"><div class="skeleton" style="height:60px"></div><div class="skeleton" style="height:60px"></div></div>`;
  try {
    const [depsSnap, wdsSnap] = await Promise.all([ get(query(R('deposits'), orderByChild('userId'), equalTo(me.uid), limitToLast(10))), get(query(R('withdrawals'), orderByChild('userId'), equalTo(me.uid), limitToLast(10))) ]);
    const toTransactions = snap => Object.entries(snap.val() || {}).map(([id, value]) => ({ id, ...value })).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const deps = toTransactions(depsSnap); const wds = toTransactions(wdsSnap);
    const allTxs = [...deps.map(d => ({...d, type: 'dep'})), ...wds.map(w => ({...w, type: 'wd'}))].sort((a,b) => b.createdAt - a.createdAt);
    if (allTxs.length === 0) { $('tx-history').innerHTML = '<div class="empty-state"><i class="fa-regular fa-folder-open"></i><p>لا توجد معاملات</p></div>'; return; }
    $('tx-history').innerHTML = allTxs.map(tx => { const isDep = tx.type === 'dep'; const stMap = {pending: 'badge-warning', approved: 'badge-success', rejected: 'badge-danger'}; const stLabel = {pending: 'معلق', approved: 'مقبول', rejected: 'مرفوض'}; return `<div class="card" style="padding:10px 12px;margin-bottom:0"><div style="display:flex;justify-content:space-between;align-items:center"><div style="display:flex;align-items:center;gap:8px"><div style="width:32px;height:32px;border-radius:8px;background:${isDep ? 'var(--success-bg)' : 'var(--danger-bg)'};color:${isDep ? 'var(--success-tx)' : 'var(--danger-tx)'};display:flex;align-items:center;justify-content:center;font-size:13px"><i class="fa-solid ${isDep ? 'fa-arrow-down' : 'fa-arrow-up'}"></i></div><div><b style="font-size:12px;font-weight:900;color:var(--text);display:block">${isDep ? 'شحن' : 'سحب'}${(tx.methodName || tx.method) ? ' · ' + E(tx.methodName || tx.method) : ''}</b><span style="font-size:10px;color:var(--text-3);font-weight:700">${ago(tx.createdAt)}</span></div></div><div style="text-align:left"><b style="font-size:13px;font-weight:900;color:${isDep ? 'var(--success-tx)' : 'var(--danger-tx)'};display:block" dir="ltr">${isDep ? '+' : '-'}${tx.amount} ج</b><span class="badge ${stMap[tx.status]}" style="font-size:9px;margin-top:2px">${stLabel[tx.status]}</span></div></div></div>`; }).join('');
  } catch(e) { $('tx-history').innerHTML = '<p style="text-align:center;color:var(--danger-tx);font-size:12px;font-weight:700">تعذر جلب السجل</p>'; }
}

const fetchList = async p => Object.entries((await get(R(p))).val() || {}).map(([id, o]) => ({id, ...o})).sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));

// ===== طرق الدفع (بنكك / فوري / ماي كاشي): البيانات من payment_methods وتُدار من لوحة الأدمن =====
const PAY_IDS = ['bankak', 'fawry', 'mycashi'];
const normPayDigits = v => String(v == null ? '' : v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\s\-]/g, '');
const loadPayMethods = async () => {
  const v = (await get(R('payment_methods'))).val() || {};
  return PAY_IDS.map(id => ({ id, ...(v[id] || {}) })).filter(m => m.enabled === true && m.accountName && m.accountNumber);
};
const payUnavailable = () => Swal.fire({ icon: 'info', title: 'غير متاح حالياً', text: 'لا توجد طرق دفع مفعّلة في الوقت الحالي. حاول لاحقاً أو تواصل مع الدعم.', confirmButtonText: 'حسناً' });
const payLogoHtml = (id, size) => (window.payLogo ? window.payLogo(id, size) : '');
const payMethodSelect = pms => `<select id="f_m" style="margin-bottom:8px"><option value="">اختر طريقة السحب</option>${pms.map(m => `<option value="${E(m.id)}">${E(m.name || m.id)}</option>`).join('')}</select>`;
window.pickPay = id => {
  const m = (window.__pms || []).find(x => x.id === id); if (!m) return;
  window.__pmSel = m;
  (window.__pms || []).forEach(x => { const b = document.getElementById('pmo_' + x.id); if (b) b.style.borderColor = x.id === id ? '#8b5cf6' : 'var(--border)'; });
  const box = document.getElementById('pm_info');
  if (box) box.innerHTML = `<div style="display:flex;align-items:center;gap:10px">${payLogoHtml(m.id, 36)}<div style="flex:1;min-width:0;text-align:right"><b style="font-size:12px;font-weight:900;color:var(--text);display:block">${E(m.name || '')}</b><span style="font-size:11px;font-weight:700;color:var(--text-3)">${E(m.accountName)}</span></div></div><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;background:var(--surface);border:1px dashed var(--border);border-radius:8px;padding:8px 10px"><b dir="ltr" style="font-size:14px;font-weight:900;color:var(--success-tx);letter-spacing:.5px">${E(m.accountNumber)}</b><button type="button" id="pm_copy" onclick="copyPay()" style="font-size:11px;font-weight:800;border:1px solid var(--border);border-radius:8px;padding:5px 10px;background:var(--surface-2);color:var(--text);cursor:pointer;font-family:inherit"><i class="fa-regular fa-copy"></i> نسخ</button></div>`;
};
window.copyPay = () => {
  const m = window.__pmSel; if (!m) return;
  const b = document.getElementById('pm_copy');
  const done = () => { if (b) { b.innerHTML = '<i class="fa-solid fa-check"></i> تم النسخ'; setTimeout(() => { if (b) b.innerHTML = '<i class="fa-regular fa-copy"></i> نسخ'; }, 1500); } };
  try { navigator.clipboard.writeText(String(m.accountNumber)).then(done).catch(() => {}); } catch (_) {}
};

window.deposit = async () => {
  if (!requireAuth()) return;
  let pms; try { pms = await loadPayMethods(); } catch (e) { return payUnavailable(); }
  if (!pms.length) return payUnavailable();
  window.__pms = pms; window.__pmSel = null;
  const opts = pms.map(m => `<button type="button" id="pmo_${E(m.id)}" onclick="pickPay('${E(m.id)}')" style="display:flex;flex-direction:column;align-items:center;gap:6px;flex:1;min-width:84px;padding:10px 6px;border:2px solid var(--border);border-radius:12px;background:var(--surface);cursor:pointer;font-family:inherit">${payLogoHtml(m.id, 40)}<b style="font-size:11px;font-weight:900;color:var(--text)">${E(m.name || '')}</b></button>`).join('');
  form('شحن الرصيد', `<p style="font-size:11px;font-weight:800;color:var(--danger-tx);background:var(--danger-bg);padding:8px;border-radius:8px;border:1px solid var(--danger-bd);margin-bottom:8px">${E(S.depositWarning || 'يرجى تحويل المبلغ ثم إرفاق صورة الإيصال.')}</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${opts}</div><div id="pm_info" style="font-size:11px;font-weight:800;background:var(--surface-2);padding:10px;border-radius:10px;border:1px solid var(--border);margin-bottom:10px;text-align:center;color:var(--text-3)">اختر طريقة الدفع لعرض بيانات الحساب</div>${inp('f_a','المبلغ (ج)','number')}<input id="f_f" type="file" accept="image/*" style="font-size:11px;padding:8px">`, async () => {
    const m = window.__pmSel; if (!m) throw new Error('اختر طريقة الدفع');
    const a = Security.amount($('f_a').value, 100, 10000000);
    const file = $('f_f').files[0]; if (!file) throw new Error('أرفق صورة الإيصال');
    const sig = [m.id, a, file.name, file.size].join('|');
    let saved = null; try { saved = JSON.parse(sessionStorage.getItem('depKey') || 'null'); } catch (_) {}
    let idemKey;
    if (saved && saved.sig === sig) idemKey = saved.key;
    else { Security.limit('dep', 5, 36e5); idemKey = crypto.randomUUID(); sessionStorage.setItem('depKey', JSON.stringify({ sig, key: idemKey })); }
    const url = await img(file);
    const idToken = await auth.currentUser.getIdToken();
    let response, result;
    try {
      response = await fetch(WORKER_URL + '/deposit-request', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken }, body: JSON.stringify({ methodId: m.id, amount: a, receiptUrl: url, idempotencyKey: idemKey }) });
      result = await response.json();
    } catch (netErr) { throw new Error('انقطع الاتصال. أعد المحاولة وسيتم استكمال الطلب دون تكرار.'); }
    if (!response.ok) throw new Error(result.error || 'فشل الاتصال بالخادم');
    sessionStorage.removeItem('depKey');
    ok('تم إرسال الإيصال للمراجعة'); go('wallet');
  });
  if (pms.length === 1) setTimeout(() => pickPay(pms[0].id), 60);
};

window.withdraw = async () => { if(!requireAuth()) return; let pms; try { pms = await loadPayMethods(); } catch (e) { return payUnavailable(); } if (!pms.length) return payUnavailable(); form('طلب سحب', inp('f_a','المبلغ (ج)','number') + payMethodSelect(pms) + inp('f_c','رقم الحساب/المحفظة') + inp('f_n','اسم صاحب الحساب'), async () => { 
    const a = Security.amount($('f_a').value, 50, 10000000);
    if (a > me.balance) throw new Error('الرصيد غير كافٍ');
    const methodId = $('f_m').value; if (!PAY_IDS.includes(methodId)) throw new Error('اختر طريقة السحب');
    const acct = normPayDigits($('f_c').value); if (!/^[0-9]{4,20}$/.test(acct)) throw new Error('رقم الحساب يجب أن يكون أرقاماً فقط');
    const payload = { amount: a, methodId, account: acct, accountName: Security.text($('f_n').value, 3, 60) };
    // مفتاح عملية ثابت لهذه المحاولة: يبقى عند انقطاع الشبكة/الضغط المزدوج، ويتغير إذا تغيّرت البيانات
    const sig = JSON.stringify(payload);
    let saved = null; try { saved = JSON.parse(sessionStorage.getItem('wdKey') || 'null'); } catch (_) {}
    let idemKey;
    if (saved && saved.sig === sig) idemKey = saved.key;
    else { Security.limit('wd', 3, 36e5); idemKey = crypto.randomUUID(); sessionStorage.setItem('wdKey', JSON.stringify({ sig, key: idemKey })); }
    const idToken = await auth.currentUser.getIdToken();
    let response, result;
    try {
      response = await fetch(WORKER_URL + "/withdraw", { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken }, body: JSON.stringify({ ...payload, idempotencyKey: idemKey }) });
      result = await response.json();
    } catch (netErr) { throw new Error('انقطع الاتصال. أعد المحاولة وسيتم استكمال الطلب دون خصم مضاعف.'); }
    if (!response.ok) {
      if (!result.retryable) sessionStorage.removeItem('wdKey');
      throw new Error(result.error || 'فشل الاتصال بالخادم');
    }
    sessionStorage.removeItem('wdKey');
    setTimeout(() => { ok('تم تسجيل طلب السحب'); go('wallet'); }, 100);
}); };

window.coupon = () => { if(!requireAuth()) return; form('استبدال كوبون', inp('f_k','كود الكوبون'), async () => { const k = $('f_k').value.trim(); if (!/^[A-Za-z0-9_-]{4,40}$/.test(k)) throw new Error('كود غير صالح'); await set(R(`credit_queue/${me.uid}/${k}`), {userId: me.uid, code: k, amount: 0, status: 'pending', createdAt: Date.now()}); ok('تم إرسال الكوبون للمراجعة'); }); };

function notes() {
  if(!requireAuth()) return;
  const a = Object.entries(N).sort((x, y) => y[1].createdAt - x[1].createdAt);
  if (a.length === 0) { $('app').innerHTML = '<div class="empty-state"><i class="fa-regular fa-bell"></i><p>لا توجد إشعارات</p></div>'; return; }
  $('app').innerHTML = a.map(([id, n]) => `<div class="card" style="${n.read ? 'opacity:0.7' : ''}"><div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:6px"><b style="font-size:13px;font-weight:900;color:var(--text)">${E(n.title)}</b><span style="font-size:9px;font-weight:800;color:var(--text-3);background:var(--surface-2);padding:2px 6px;border-radius:5px;white-space:nowrap">${ago(n.createdAt)}</span></div><p style="font-size:12px;color:var(--text-2);font-weight:600;line-height:1.6">${E(n.body)}</p>${n.fields && !n.response ? `<div style="margin-top:10px;background:var(--surface-2);padding:10px;border-radius:8px;border:1px solid var(--border)">${Object.entries(n.fields).map(([k, f]) => inp(`nf_${id}_${k}`, E(f.label || f))).join('')}<button class="btn btn-primary" style="width:100%;padding:10px;font-size:11.5px" onclick="sendForm('${id}')">إرسال</button></div>` : ''}${!n.read ? `<button class="btn btn-ghost" style="margin-top:8px;padding:7px 12px;font-size:11px" onclick="markRead('${id}')">تعليم كمقروء</button>` : ''}</div>`).join('');
}

window.markRead = id => set(R(`notifications/${me.uid}/${id}/read`), true);
window.sendForm = async id => { try { const n = N[id], v = {}; for (const k of Object.keys(n.fields)) v[k] = Security.text($(`nf_${id}_${k}`).value, 1, 300); await set(R(`notifications/${me.uid}/${id}/response`), {values: v, createdAt: Date.now()}); await markRead(id); ok('تم إرسال الاستمارة'); } catch(e) { bad(e); } };

window.copyRef = () => {
    const url = window.location.origin + window.location.pathname + '?ref=' + me.uid;
    navigator.clipboard.writeText(url);
    ok('تم نسخ رابط الإحالة الخاص بك');
};

window.upgradePro = async () => {
    const price = Number(S.proPrice) || 50;
    const days = Number(S.proDays) || 30;
    const isRich = me.balance >= price;

    const previewHtml = `
    <div style="text-align:right; font-family:'Cairo', sans-serif;">
        <div style="text-align:center; margin-bottom:15px;">
            <div style="font-size:45px; color:#eab308; text-shadow:0 0 25px rgba(234,179,8,0.4); margin-bottom:5px;"><i class="fa-solid fa-crown"></i></div>
            <h2 style="font-size:18px; font-weight:900; color:var(--text); margin:0;">الباقة المميزة (برو VIP)</h2>
        </div>

        <p style="font-size:11px; color:var(--text-3); text-align:center; margin-bottom:15px;">إليك كيف سيرى المشترون حسابك وإعلاناتك بعد الترقية:</p>
        
        <div style="background:var(--surface-2); border:1px solid var(--border); border-radius:12px; padding:12px; margin-bottom:20px; position:relative; overflow:hidden;">
            <div style="position:absolute; top:0; left:0; right:0; height:40px; background:linear-gradient(90deg, rgba(234,179,8,0.15), transparent);"></div>
            
            <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px; position:relative; z-index:2;">
                <div style="width:36px; height:36px; border-radius:10px; background:#18181b; color:#fff; font-size:14px; font-weight:900; display:flex; align-items:center; justify-content:center; border:2px solid #eab308;">L</div>
                <div>
                    <div style="display:flex; align-items:center; gap:5px;">
                        <b style="font-size:13px; color:var(--text);">اسمك هنا</b>
                        <span style="background:linear-gradient(135deg, #f59e0b, #ca8a04); color:#fff; padding:1px 6px; border-radius:4px; font-size:8px; font-weight:900;"><i class="fa-solid fa-crown"></i> VIP</span>
                    </div>
                    <span style="font-size:9px; color:var(--success-tx);"><i class="fa-solid fa-circle-check"></i> حساب موثق</span>
                </div>
            </div>

            <div style="border:2px solid #eab308; border-radius:8px; padding:10px; box-shadow:0 0 15px rgba(234,179,8,0.15); background:var(--surface); position:relative;">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <b style="font-size:12px; color:var(--text);">إعلانك المميز</b>
                    <span style="background:#eab308; color:#fff; font-size:8px; font-weight:900; padding:2px 6px; border-radius:4px;"><i class="fa-solid fa-star"></i> مميز</span>
                </div>
                <div style="margin-top:8px; font-size:10px; color:var(--text-3); font-weight:700;">
                    <i class="fa-solid fa-eye"></i> 1500 مشاهدة &nbsp;|&nbsp; <i class="fa-solid fa-heart" style="color:#dc2626;"></i> 120 إعجاب
                </div>
            </div>
        </div>

        <ul style="list-style:none; padding:0; display:flex; flex-direction:column; gap:10px; font-size:12px; font-weight:700; color:var(--text-2);">
            <li style="display:flex; align-items:center; gap:8px;"><i class="fa-solid fa-arrow-up-wide-short" style="color:#eab308; width:16px;"></i> ظهور إعلاناتك في <b>أعلى السوق</b> فوراً.</li>
            <li style="display:flex; align-items:center; gap:8px;"><i class="fa-solid fa-bolt" style="color:#eab308; width:16px;"></i> نشر الإعلانات <b>بدون مراجعة</b> (فوري).</li>
            <li style="display:flex; align-items:center; gap:8px;"><i class="fa-solid fa-arrow-up" style="color:#eab308; width:16px;"></i> رفع الإعلان (Bump) كل 6 ساعات.</li>
            <li style="display:flex; align-items:center; gap:8px;"><i class="fa-solid fa-reply" style="color:#eab308; width:16px;"></i> <b>رد تلقائي</b> على المشترين.</li>
            <li style="display:flex; align-items:center; gap:8px;"><i class="fa-solid fa-chart-simple" style="color:#eab308; width:16px;"></i> إحصائيات متقدمة (مشاهدات ومفضلة).</li>
        </ul>

        <div style="background:var(--surface-2); border-radius:8px; padding:12px; margin-top:20px; border:1px solid var(--border);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <span style="font-size:12px; color:var(--text-3); font-weight:800;">سعر الترقية (${days} يوم):</span>
                <b style="font-size:16px; color:var(--success-tx); font-weight:900;">${price} ج</b>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:700;">
                <span style="color:var(--text-3);">رصيدك الحالي:</span>
                <b style="color:${isRich ? 'var(--success-tx)' : 'var(--danger-tx)'};">${me.balance} ج</b>
            </div>
            ${!isRich ? `<p style="font-size:10px; color:var(--danger-tx); margin-top:8px; text-align:center;">رصيدك غير كافٍ، يمكنك الشحن الآن للترقية.</p>` : ''}
        </div>
    </div>`;

    const r = await Swal.fire({ 
        title: '', 
        html: previewHtml, 
        showCancelButton: true, 
        confirmButtonText: isRich ? `تأكيد الشراء (${price} ج)` : 'شحن الرصيد الآن', 
        cancelButtonText: 'إلغاء',
        customClass: { popup: 'user-info-modal' }
    });
    
    if (!r.isConfirmed) return;

    if (!isRich) {
        go('wallet'); 
        setTimeout(() => deposit(), 300); 
        return;
    }
    
    try {
        Swal.fire({title:'جاري الترقية...', didOpen:()=>Swal.showLoading(), showConfirmButton:false});
        const idToken = await auth.currentUser.getIdToken();
        let idemKey = sessionStorage.getItem('proKey');
        if (!idemKey) { idemKey = crypto.randomUUID(); sessionStorage.setItem('proKey', idemKey); }
        let response, result;
        try {
          response = await fetch(WORKER_URL + "/upgrade-pro", { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + idToken }, body: JSON.stringify({ idempotencyKey: idemKey }) });
          result = await response.json();
        } catch (netErr) { throw new Error('انقطع الاتصال. أعد المحاولة وسيتم استكمال الترقية دون خصم مضاعف.'); }
        if (!response.ok) {
          if (!result.retryable) sessionStorage.removeItem('proKey');
          throw new Error(result.error || 'فشل الاتصال بالخادم');
        }
        sessionStorage.removeItem('proKey');
        
        Swal.close(); 
        ok('تمت ترقية حسابك بنجاح! أنت الآن عضو VIP 👑'); 
        profile(); 
    } catch(e) { Swal.close(); bad(e); }
};

window.saveAutoReply = async () => {
    if(!requireAuth()) return;
    const txt = $('auto-reply-input').value.trim().slice(0, 200);
    try {
        await update(R('users/' + me.uid), { autoReplyText: txt });
        ok('تم حفظ الرد التلقائي');
    } catch(e) { bad(e); }
};

function profile() {
  if(!requireAuth()) return;
  const rating = T[me.uid] ? T[me.uid].toFixed(1) : 'جديد';
  const isPro = me.isPro && (me.proUntil || 0) > Date.now();
  const proPrice = S.proPrice || 50;
  
  const vb = me.verified ? `<span class="badge badge-success" style="padding:4px 10px; font-size:11px; border-radius:20px; background:rgba(16,185,129,0.1); border:1px solid var(--success-bd); color:var(--success-tx);"><i class="fa-solid fa-circle-check"></i> حساب موثق</span>` : VS === 'pending' ? `<div style="margin-top:12px;background:var(--warn-bg);border:1px solid var(--warn-bd);color:var(--warn-tx);border-radius:10px;padding:10px;font-size:11px;font-weight:800"><i class="fa-solid fa-hourglass-half"></i> طلب التوثيق قيد المراجعة</div>` : `${VS === 'rejected' ? '<p style="font-size:11px;font-weight:800;color:var(--danger-tx);background:var(--danger-bg);padding:10px;border-radius:10px;border:1px solid var(--danger-bd);margin-top:10px">تم رفض الطلب. أعد المحاولة بصور أوضح.</p>' : ''}<button class="btn btn-primary" style="width:100%;padding:12px;margin-top:12px;font-size:12.5px" onclick="verify()"><i class="fa-solid fa-shield-halved"></i> توثيق الحساب الآن</button>`;

  let totalViews = 0, totalLikes = 0;
  if (isPro) {
      Object.values(P).filter(p => p.sellerId === me.uid).forEach(p => {
          totalViews += (p.views || 0);
          totalLikes += (p.likeCount || 0);
      });
  }

  $('app').innerHTML = `
  <div class="card" style="text-align:center;padding:24px 16px;margin-top:8px; background:var(--surface); border:1px solid var(--border); border-radius:14px; position:relative; overflow:hidden; ${isPro ? 'border:2px solid #eab308;' : ''}">
      ${isPro ? '<div style="position:absolute; top:0; left:0; right:0; height:60px; background:linear-gradient(90deg, rgba(234,179,8,0.3), transparent);"></div>' : ''}
      
      <div style="position:relative;display:inline-block;margin-bottom:10px; z-index:2;">
          <img src="${E(me.photo)}" style="width:88px;height:88px;border-radius:22px;object-fit:cover;border:3px solid var(--surface);box-shadow:var(--shadow-lg)" alt="">
          ${me.verified ? '<div style="position:absolute;bottom:0;right:0;width:26px;height:26px;background:var(--surface);border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow)"><i class="fa-solid fa-circle-check" style="color:var(--success-solid);font-size:14px"></i></div>' : ''}
      </div>
      <b style="font-size:18px;font-weight:900;color:var(--text);display:flex;align-items:center;justify-content:center;gap:5px;margin-bottom:4px; position:relative; z-index:2;">${E(me.name)} ${getBadges(me)}</b>
      <span style="font-size:11px;font-weight:800;color:var(--text-3);background:var(--surface-2);padding:4px 12px;border-radius:20px;display:inline-block; position:relative; z-index:2;">${E(me.email)}</span>
      <div style="margin-top:10px; position:relative; z-index:2;">${vb}</div>
      
      <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:6px; margin-top:16px; position:relative; z-index:2;">
          <div style="background:var(--success-bg); border:1px solid var(--success-bd); border-radius:10px; padding:10px 4px;">
              <span style="font-size:9px; color:var(--success-tx); font-weight:800; display:block; margin-bottom:4px;">الرصيد</span>
              <b style="font-size:13px; color:var(--success-tx); font-weight:900;">${me.balance||0}</b>
          </div>
          <div style="background:var(--warn-bg); border:1px solid var(--warn-bd); border-radius:10px; padding:10px 4px;">
              <span style="font-size:9px; color:var(--warn-tx); font-weight:800; display:block; margin-bottom:4px;">التقييم</span>
              <b style="font-size:13px; color:var(--warn-tx); font-weight:900;">${rating !== 'جديد' ? '⭐ ' + rating : 'جديد'}</b>
          </div>
          <div style="background:var(--info-bg); border:1px solid var(--info-bd); border-radius:10px; padding:10px 4px;">
              <span style="font-size:9px; color:var(--info-tx); font-weight:800; display:block; margin-bottom:4px;">الصفقات</span>
              <b style="font-size:13px; color:var(--info-tx); font-weight:900;">${me.completedDeals||0}</b>
          </div>
          <div style="background:var(--purple-bg); border:1px solid var(--purple-bd); border-radius:10px; padding:10px 4px;">
              <span style="font-size:9px; color:var(--purple-tx); font-weight:800; display:block; margin-bottom:4px;">المتابعون</span>
              <b style="font-size:13px; color:var(--purple-tx); font-weight:900;">${me.followersCount||0}</b>
          </div>
      </div>

      ${isPro ? `
      <div style="margin-top:16px; background:rgba(234,179,8,0.1); border:1px solid #eab308; border-radius:10px; padding:12px; text-align:right; position:relative; z-index:2;">
          <b style="font-size:12px; color:#854d0e; display:block; margin-bottom:8px;"><i class="fa-solid fa-chart-line"></i> إحصائيات الباقة المميزة:</b>
          <div style="display:flex; justify-content:space-between; font-size:11px; color:#854d0e; margin-bottom:6px;"><span>إجمالي مشاهدات إعلاناتك:</span> <b>${totalViews}</b></div>
          <div style="display:flex; justify-content:space-between; font-size:11px; color:#854d0e; margin-bottom:10px;"><span>إجمالي الإعجابات (المفضلة):</span> <b>${totalLikes}</b></div>
          
          <label style="font-size:11px; font-weight:800; display:block; margin-bottom:4px;">الرد التلقائي على المشترين:</label>
          <input id="auto-reply-input" placeholder="مثال: أهلاً بك، سأرد عليك قريباً..." value="${E(me.autoReplyText || '')}" style="margin-bottom:6px; font-size:12px;">
          <button class="btn btn-gold" style="width:100%; padding:8px; font-size:11px;" onclick="saveAutoReply()">حفظ الرد التلقائي</button>
      </div>
      ` : ''}
  </div>
  
  <div class="card" style="background:linear-gradient(135deg, var(--surface) 0%, var(--surface-2) 100%); border-color:var(--border);">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <b style="font-size:13px; color:var(--text);"><i class="fa-solid fa-users" style="color:var(--purple-solid);"></i> أرباح الإحالات</b>
          <b style="font-size:14px; color:var(--success-tx);">${me.refEarnings||0} ج</b>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:11px; color:var(--text-3); font-weight:700; margin-bottom:12px;">
          <span>عدد الإحالات: ${me.refCount||0} شخص</span>
          <span>مكافأة كل شخص: ${S.refBonus||10} ج</span>
      </div>
      <button class="btn btn-ghost" style="width:100%; font-size:11px; border-color:var(--purple-bd); color:var(--purple-tx); background:var(--purple-bg);" onclick="copyRef()"><i class="fa-solid fa-copy"></i> نسخ رابط الدعوة</button>
  </div>

  <div style="display:grid;gap:8px">
      ${isPro ? '' : `<button class="btn btn-gold" style="width:100%;padding:14px;font-size:13px; justify-content:flex-start; padding-right:16px;" onclick="upgradePro()"><i class="fa-solid fa-crown" style="margin-left:8px; color:#fff;"></i> ترقية الحساب إلى الباقة المميزة (برو) - ${proPrice} ج</button>`}
      <button class="btn btn-ghost" style="width:100%;padding:14px;font-size:13px; justify-content:flex-start; padding-right:16px;" onclick="go('orders')"><i class="fa-solid fa-receipt" style="margin-left:8px; color:var(--text-3); width:20px; text-align:center;"></i> طلباتي وإعلاناتي</button>
      <button class="btn btn-ghost" style="width:100%;padding:14px;font-size:13px; justify-content:flex-start; padding-right:16px;" onclick="go('favorites')"><i class="fa-solid fa-heart" style="margin-left:8px; color:var(--text-3); width:20px; text-align:center;"></i> المفضلة (الإعلانات المحفوظة)</button>
      <button class="btn btn-ghost" style="width:100%;padding:14px;font-size:13px; justify-content:flex-start; padding-right:16px;" onclick="supportChat()"><i class="fa-solid fa-headset" style="margin-left:8px; color:var(--text-3); width:20px; text-align:center;"></i> الدعم الفني</button>
      <button class="btn btn-ghost" style="width:100%;padding:14px;font-size:13px; justify-content:flex-start; padding-right:16px;" onclick="showTermsPage('terms')"><i class="fa-solid fa-file-contract" style="margin-left:8px; color:var(--text-3); width:20px; text-align:center;"></i> الشروط والأحكام</button>
      <button class="btn btn-ghost" style="width:100%;padding:14px;font-size:13px;color:var(--danger-tx);border-color:var(--danger-bd); justify-content:flex-start; padding-right:16px;" onclick="logout()"><i class="fa-solid fa-arrow-right-from-bracket" style="margin-left:8px; color:var(--danger-tx); width:20px; text-align:center;"></i> تسجيل الخروج</button>
  </div>`;
}

async function favorites() {
    if(!requireAuth()) return;
    $('app').innerHTML = `<h2 style="font-size:18px; font-weight:900; color:var(--text); margin-bottom:14px;"><i class="fa-solid fa-heart" style="color:#dc2626;"></i> الإعلانات المفضلة</h2><div id="fav-list" class="posts-grid"><div class="skeleton" style="height:200px"></div><div class="skeleton" style="height:200px"></div></div>`;
    try {
        const favsSnap = await get(R(`favorites/${me.uid}`));
        const favIds = Object.keys(favsSnap.val() || {});
        if(favIds.length === 0) return $('fav-list').innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-4); font-size:12px; font-weight:700;"><i class="fa-regular fa-heart" style="font-size:32px; margin-bottom:8px; opacity:0.5;"></i><br>لا توجد إعلانات في المفضلة حالياً.</div>';
        const favPosts = Object.entries(P).filter(([id, p]) => favIds.includes(id)).map(([id, p]) => ({id, ...p}));
        if(favPosts.length === 0) return $('fav-list').innerHTML = '<div style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-4); font-size:12px; font-weight:700;"><i class="fa-regular fa-heart" style="font-size:32px; margin-bottom:8px; opacity:0.5;"></i><br>الإعلانات التي أضفتها للمفضلة تم حذفها أو بيعها.</div>';
        $('fav-list').innerHTML = favPosts.map(p => {
            const photos = Security.img(p.photos); 
            const tr = trust(p); 
            const trc = tr > 70 ? 'trust-high' : tr > 40 ? 'trust-mid' : 'trust-low';
            let gridHtml = photos.length > 0 ? `<img src="${photos[0]}" class="post-card-image" loading="lazy" alt="">` : `<div class="post-card-image-placeholder"><i class="fa-regular fa-image"></i></div>`;
            return `<div class="post-card" onclick="openPost('${p.id}')" style="display:flex; flex-direction:column; position:relative;">
              <div class="post-img-wrap" style="aspect-ratio:16/12; background:var(--surface-2);">${gridHtml}<div class="post-price-badge" style="font-size:14px; padding:4px 10px;">${p.price} ج</div></div>
              <div class="post-body" style="padding:12px;"><b style="font-size:14px;font-weight:900;color:var(--text);">${E(p.game)}</b><p style="font-size:11px; color:var(--text-3); margin-top:4px;">${E(p.desc)}</p></div>
            </div>`;
        }).join('');
    } catch(e) { bad(e); }
}

window.showTermsPage = (type) => {
  clearU(); view = 'terms';
  const isTerms = type === 'terms';
  const title = isTerms ? 'الشروط والأحكام' : 'سياسة الخصوصية';
  const content = isTerms ? `<h2>1. طبيعة المنصة (الوساطة)</h2><p>منصة ضمان DAMAN P2P هي منصة وسيطة تتيح بيع وشراء الحسابات بين المستخدمين. المنصة لا تمتلك الحسابات ولا تتحمل مسؤولية أي إجراء من شركات الألعاب.</p><h2>2. نظام الضمان (Escrow)</h2><p>عند شراء إعلان، يُخصم المبلغ ويُحجز لدى المنصة. لا يُحوَّل للبائع إلا بعد تأكيد المشتري للاستلام أو مرور 48 ساعة على فتح البيانات تلقائياً.</p><h2>3. مسؤوليات البائع</h2><ul><li>الحساب ملك للبائع بشكل قانوني.</li><li>يُمنع بيع الحسابات المسروقة (حظر نهائي وإبلاغ الجهات).</li></ul><h2>4. مسؤوليات المشتري</h2><ul><li>تأمين الحساب فوراً (تغيير كلمة المرور والبريد).</li><li>تأكيد الاستلام خلال 24 ساعة (وإلا يتم التأكيد تلقائياً بعد 48 ساعة من فتح البيانات).</li></ul><h2>5. النزاعات والاسترداد</h2><p>يحق لأي طرف فتح نزاع خلال 24 ساعة من التسليم. قرار الدعم نهائي.</p><h2>⚠️ تحذير مهم للمشتري</h2><div style="background:#fef2f2; border:2px solid #fecaca; padding:15px; border-radius:10px; margin:15px 0;"><p style="color:#991b1b; font-weight:900; margin-bottom:10px;">بمجرد ضغطك على "عرض البيانات" تُعتبر قانونياً أنك:</p><ul style="color:#7f1d1d; font-weight:700; font-size:13px; padding-right:20px;"><li>استلمت الحساب كاملاً وهو مطابق للوصف.</li><li>تتحمل وحدك مسؤولية تأمينه.</li><li>لا يحق لك فتح نزاع لاحقاً بادعاء "لم أستلم".</li><li>أي محاولة لسرقة الحساب ستؤدي لحظرك نهائياً وإبلاغ الجهات الأمنية.</li></ul></div><h2>6. سياسة الخصوصية</h2><ul><li>بيانات الحسابات مشفرة بـ AES-256.</li><li>لا يمكن رؤيتها إلا في حالات نزاع موثقة.</li><li>كل فك تشفير يُسجل في audit_logs.</li><li>لا نشارك بياناتك مع أطراف ثالثة تسويقياً.</li></ul>` : `<h2>1. جمع المعلومات</h2><p>نحن نجمع بعض المعلومات الأساسية مثل (الاسم، البريد الإلكتروني) من خلال تسجيل الدخول بجوجل لتسهيل عملية الدخول. كما نقوم بتسجيل بيانات المتصفح لأغراض أمنية.</p><h2>2. سرية البيانات المشفرة</h2><p>بيانات الحسابات المعروضة للبيع يتم تشفيرها فوراً باستخدام خوارزميات مصرفية (AES-256). لا يمكن لأي شخص الاطلاع عليها إلا في حالات النزاع.</p>`;

  $('app').innerHTML = `<style>.legal-page { background: #ffffff; color: #1a1a1a; min-height: 100vh; padding: 20px; border-radius: 14px; margin-top: 10px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); font-family: 'Cairo', sans-serif; } .legal-header { display: flex; align-items: center; justify-content: space-between; border-bottom: 2px solid #e5e7eb; padding-bottom: 15px; margin-bottom: 20px; } .legal-title { font-size: 22px; font-weight: 900; color: #111827; margin: 0; } .legal-date { font-size: 11px; color: #6b7280; font-weight: 700; margin-top: 4px; } .legal-content h2 { font-size: 15px; font-weight: 900; color: #1f2937; margin-top: 24px; margin-bottom: 8px; background: #f3f4f6; padding: 8px 12px; border-radius: 8px; border-right: 4px solid #18181b; } .legal-content p { font-size: 13px; color: #4b5563; line-height: 1.8; margin-bottom: 12px; text-align: justify; } .legal-content ul { padding-right: 20px; margin-bottom: 12px; } .legal-content li { font-size: 13px; color: #4b5563; line-height: 1.8; margin-bottom: 6px; text-align: justify; } .legal-footer { text-align: center; font-size: 11px; color: #9ca3af; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; }</style><div class="legal-page"><div class="legal-header"><div><h1 class="legal-title">${title}</h1><div class="legal-date">آخر تحديث: نوفمبر 2026</div></div><button class="btn btn-ghost" style="border-color:#d1d5db; color:#374151; background:#f9fafb;" onclick="go('feed')"><i class="fa-solid fa-arrow-right"></i> عودة</button></div><div class="legal-content"><div style="background:#fef2f2; border:1px solid #fecaca; padding:12px; border-radius:8px; margin-bottom:20px;"><p style="color:#991b1b; font-weight:800; margin:0; font-size:12px;"><i class="fa-solid fa-circle-info"></i> يرجى قراءة هذه الشروط بعناية. بمجرد استخدامك للمنصة، فإنك توافق على الالتزام بجميع ما ورد فيها.</p></div>${content}<div class="legal-footer">جميع الحقوق محفوظة &copy; 2026 ضمان DAMAN P2P<br>منصة الوساطة الآمنة لبيع وشراء الحسابات.</div></div></div>`;
};

window.verify = () => {
    if(!requireAuth()) return;
    if (me.verified) return bad(new Error('حسابك موثق بالفعل.'));
    if (VS === 'pending') return bad(new Error('طلبك قيد المراجعة بالفعل، يرجى الانتظار.'));
    location.href = 'kyc.html';   // صفحة التوثيق الكاملة
};

const ST = {held:'بانتظار التسليم', delivered:'تم التسليم', completed:'مكتملة', cancelled:'ملغية', refunded:'مستردة', disputed:'نزاع'};
const PS = {pending:'قيد المراجعة', active:'منشور', sold:'مباع', deleted:'محذوف'};
const GR = {run:['held','delivered','disputed'], done:['completed'], bad:['cancelled','refunded']};

async function orders() {
  if(!requireAuth()) return;
  $('app').innerHTML = `<div id="ot" style="display:flex;gap:2px;padding:4px;background:var(--surface-2);border-radius:10px;margin-bottom:14px"></div><div id="ol" style="display:grid;gap:8px"><div class="skeleton" style="height:70px"></div><div class="skeleton" style="height:70px"></div></div>`;
  try {
    const ids = Object.keys((await get(R('user_chats/' + me.uid))).val() || {}).filter(i => !i.startsWith('support_'));
    OD = (await Promise.all(ids.map(async i => { const c = (await get(R('chats/' + i))).val(); if (!c || !c.dealId) return null; const d = (await get(R('deals/' + c.dealId))).val(); const p = (await get(R('posts/' + c.postId))).val(); return d && {cid: i, d, g: (p || {}).game || '—'}; }))).filter(Boolean).sort((a, b) => b.d.createdAt - a.d.createdAt);
    MP = Object.entries((await get(query(R('posts'), orderByChild('sellerId'), equalTo(me.uid)))).val() || {}).map(([id, p]) => ({id, ...p})).sort((a, b) => b.createdAt - a.createdAt);
    renderOrders();
  } catch(e) { bad(e); }
}

function renderOrders() {
  if (view !== 'orders' && !$('ot')) return;
  $('ot').innerHTML = [['run','جارية'],['done','مكتملة'],['bad','ملغية'],['ads','إعلاناتي']].map(([k,l]) => `<button style="flex:1;padding:8px;border-radius:7px;font-size:11.5px;font-weight:900;color:${OT===k?'var(--text)':'var(--text-3)'};background:${OT===k?'var(--surface)':'transparent'};box-shadow:${OT===k?'var(--shadow)':'none'}" onclick="setOT('${k}')">${l}</button>`).join('');
  const row = (click, t, sub, st) => `<div class="card card-hover" style="cursor:pointer;padding:12px" onclick="${click}"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div style="min-width:0;flex:1"><b style="font-size:12.5px;font-weight:900;color:var(--text);display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(t)}</b><p style="font-size:10.5px;font-weight:700;color:var(--text-3);margin-top:2px">${sub}</p></div><span class="badge badge-info" style="flex-shrink:0">${st}</span></div></div>`;
  const items = OT === 'ads' ? MP.map(p => row(`openPost('${p.id}')`, p.game, `${p.price} ج · ${ago(p.createdAt)} · ❤ ${p.likeCount||0}`, PS[p.status] || p.status)) : OD.filter(o => GR[OT].includes(o.d.status)).map(o => row(`openChat('${o.cid}')`, o.g, `${o.d.buyerId === me.uid ? 'شراء' : 'بيع'} · ${o.d.amount} ج · ${ago(o.d.createdAt)}`, ST[o.d.status] || o.d.status));
  $('ol').innerHTML = items.length ? items.join('') : '<div class="empty-state"><i class="fa-regular fa-folder-open"></i><p>لا يوجد شيء هنا</p></div>';
}

window.setOT = k => { OT = k; renderOrders(); };


/* ================= DAMAN 1.6.3: نقل الملكية المشفّر + سلايدر VIP ================= */
const TX = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const KEYP = 'DMNKEY1:', ENCP = 'DMNENC1:';
  const last = {}; const busy = {};
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('daman_keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const idbGet = async k => { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('k').objectStore('k').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
  const idbSet = async (k, v) => { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('k', 'readwrite'); t.objectStore('k').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); };
  const gen = () => crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
  const aes = (priv, pubRaw) => crypto.subtle.importKey('raw', pubRaw, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
    .then(pk => crypto.subtle.deriveKey({ name: 'ECDH', public: pk }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']));
  const post = async (path, body) => {
    const t = await auth.currentUser.getIdToken();
    const r = await fetch(WORKER_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'تعذر الاتصال بالخادم'); return j;
  };
  const txt = m => (m && m.type === 'text' && typeof m.text === 'string') ? m.text : '';
  const writeMsg = async (cid, text) => { const mr = push(R('chats/' + cid + '/messages')); await set(mr, { senderId: me.uid, type: 'text', text, createdAt: Date.now(), read: false }); return mr.key; };
  const lastKeyOf = (cid, uid) => { const a = (last[cid] || []).filter(m => m.senderId === uid && txt(m).startsWith(KEYP)); return a.length ? a[a.length - 1] : null; };

  // المشتري ينشئ مفتاحاً خاصاً بهذه الدردشة (لا يغادر جهازه) وينشر المفتاح العام
  async function ensureKey(cid, c, d) {
    try {
      if (!me || !c || !d || d.buyerId !== me.uid || !['held', 'delivered'].includes(d.status) || busy[cid]) return;
      if (!last[cid]) return;
      const stored = await idbGet(cid + ':' + me.uid);
      const mine = lastKeyOf(cid, me.uid);
      if (stored && mine && txt(mine).slice(KEYP.length) === stored.pub) return;
      busy[cid] = true;
      let rec = stored;
      if (!rec) { const kp = await gen(); rec = { priv: kp.privateKey, pub: b64(await crypto.subtle.exportKey('raw', kp.publicKey)) }; await idbSet(cid + ':' + me.uid, rec); }
      if (!mine || txt(mine).slice(KEYP.length) !== rec.pub) await writeMsg(cid, KEYP + rec.pub);
    } catch (e) { console.warn('ensureKey', e); } finally { busy[cid] = false; }
  }

  const card = (m, c) => {
    const t = txt(m); if (!t) return null;
    if (t.startsWith(KEYP)) return '';
    if (t.startsWith(ENCP)) {
      const mine = m.senderId === me.uid;
      return '<div class="msg-system"><div class="msg-system-bubble" style="background:var(--success-bg);color:var(--success-tx);border:1px solid var(--success-bd)"><i class="fa-solid fa-lock"></i> ' + (mine ? 'أرسلتَ بيانات الحساب مشفّرة. لا يراها الدعم الفني، ولا يفتحها إلا المشتري.' : 'وصلتك بيانات الحساب مشفّرة. اضغط «فتح البيانات» في أعلى الدردشة.') + '</div></div>';
    }
    return null;
  };

  const tips = {
    sellerHeld: ['المبلغ محجوز بأمان لدى المنصة. اضغط «نقل الملكية» وأرسل بيانات الحساب مشفّرة.', 'أرفق صورة تثبت أنك حذفت الحساب من جهازك وأنه لا يمكنك استرجاعه، فهذا يحميك عند أي نزاع.', 'حزمة البيانات التي لا يفتحها المشتري خلال 30 دقيقة تُحذف تلقائياً ويمكنك إعادة إرسالها.'],
    buyerHeld: ['تم حجز مبلغك بأمان ولن يصل للبائع قبل أن تستلم الحساب.', 'ابقَ في الدردشة. سيرسل البائع بيانات الحساب مشفّرة وستظهر لك رسالة هنا.', 'لا تُنهِ أي معاملة ولا تدفع للبائع خارج المنصة.'],
    buyerDelivered: ['تأكد من الحساب قبل الضغط على «تأكيد الاستلام»: افتح البيانات، سجّل الدخول، وغيّر البريد وكلمة المرور فوراً.', 'يتم الدفع تلقائياً إلى البائع بعد 48 ساعة من فتحك للبيانات، ما لم تفتح نزاعاً قبل ذلك.', 'حزمة البيانات المشفّرة تُحذف بعد 30 دقيقة إن لم تفتحها. إن حدث ذلك اطلب من البائع إعادة الإرسال.'],
    sellerDelivered: ['أُرسلت البيانات. بانتظار فتح المشتري لها (تُحذف تلقائياً بعد 30 دقيقة إن لم تُفتح).', 'بعد فتحها يتم تحويل المبلغ إليك تلقائياً بعد 48 ساعة، أو فور تأكيد المشتري، ما لم يُفتح نزاع.']
  };
  const tip = (d, isBuyer, isSeller) => {
    let k = null;
    if (d.status === 'held') k = isBuyer ? 'buyerHeld' : isSeller ? 'sellerHeld' : null;
    else if (d.status === 'delivered') k = isBuyer ? 'buyerDelivered' : isSeller ? 'sellerDelivered' : null;
    if (!k) return '';
    return '<div class="deal-tips"><b><i class="fa-solid fa-lightbulb"></i> نصائح لهذه الخطوة</b><ul>' + tips[k].map(x => '<li>' + E(x) + '</li>').join('') + '</ul></div>';
  };

  // ---------- البائع: نقل الملكية ----------
  window.openTransfer = async cid => {
    if (!requireAuth()) return;
    try {
      const chat = (await get(R('chats/' + cid))).val();
      if (!chat || chat.sellerId !== me.uid) throw new Error('هذه الخدمة للبائع فقط');
      if (!last[cid]) { const s = await get(query(R('chats/' + cid + '/messages'), limitToLast(100))); last[cid] = Object.values(s.val() || {}).sort((x, y) => x.createdAt - y.createdAt); }
      const km = lastKeyOf(cid, chat.buyerId);
      if (!km) throw new Error('لم يجهّز المشتري مفتاح التشفير بعد. اطلب منه فتح هذه الدردشة ثم أعد المحاولة بعد لحظات.');
      const pubRaw = unb64(txt(km).slice(KEYP.length));
      const r = await Swal.fire({
        title: 'نقل ملكية الحساب', width: 520, showCancelButton: true, confirmButtonText: 'تشفير وإرسال', cancelButtonText: 'إلغاء', focusConfirm: false,
        html: '<div style="text-align:right;font-size:12px;line-height:1.9" dir="rtl">' +
          '<div style="background:var(--success-bg);border:1px solid var(--success-bd);color:var(--success-tx);padding:9px;border-radius:10px;margin-bottom:10px"><i class="fa-solid fa-lock"></i> تُشفَّر البيانات على جهازك ولا يستطيع الدعم الفني ولا أي طرف آخر قراءتها. المشتري فقط يفتحها.</div>' +
          '<input id="tx_e" class="swal2-input" style="margin:4px 0" dir="ltr" placeholder="إيميل / اسم الحساب" autocomplete="off">' +
          '<input id="tx_p" class="swal2-input" style="margin:4px 0" dir="ltr" placeholder="كلمة المرور" autocomplete="off">' +
          '<textarea id="tx_n" class="swal2-textarea" style="margin:4px 0" placeholder="ملاحظات للمشتري (اختياري): رمز استرجاع، ربط الحساب…"></textarea>' +
          '<label style="display:block;margin:8px 0 4px;font-weight:800">صور إثبات (حذف الحساب من جهازك وعدم قدرتك على استرجاعه)</label>' +
          '<input id="tx_f" type="file" accept="image/*" multiple>' +
          '<label style="display:flex;gap:6px;margin-top:10px;font-weight:800"><input id="tx_c" type="checkbox" style="width:auto"> أقرّ أنني حذفت الحساب من جهازي ولن أحاول استرجاعه بعد التسليم.</label>' +
          '<p style="margin-top:8px;color:var(--text-3)">تُحذف الحزمة تلقائياً إن لم يفتحها المشتري خلال 30 دقيقة.</p></div>',
        preConfirm: () => {
          const e = document.getElementById('tx_e').value.trim(), p = document.getElementById('tx_p').value, n = document.getElementById('tx_n').value.trim();
          if (e.length < 3 || p.length < 3) { Swal.showValidationMessage('أدخل الإيميل وكلمة المرور'); return false; }
          if (!document.getElementById('tx_c').checked) { Swal.showValidationMessage('يجب الإقرار قبل الإرسال'); return false; }
          return { e, p, n: n.slice(0, 300), files: [...document.getElementById('tx_f').files].slice(0, 5) };
        }
      });
      if (!r.isConfirmed) return;
      Swal.fire({ title: 'جاري التشفير والإرسال...', didOpen: () => Swal.showLoading(), showConfirmButton: false, allowOutsideClick: false });
      const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']);
      const key = await aes(eph.privateKey, pubRaw);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const body = enc.encode(JSON.stringify({ e: r.value.e, p: r.value.p, n: r.value.n }));
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(cid) }, key, body);
      const pkg = ENCP + JSON.stringify({ k: b64(await crypto.subtle.exportKey('raw', eph.publicKey)), i: b64(iv), c: b64(ct) });
      if (pkg.length > 1900) throw new Error('البيانات أطول من المسموح');
      for (const f of r.value.files) { const url = await img(f); await send(cid, '', url); }
      const msgId = await writeMsg(cid, pkg);
      await post('/transfer-sent', { chatId: cid, msgId });
      await update(R('chats/' + cid), { lastMessage: '🔐 بيانات الحساب (مشفّرة)', updatedAt: Date.now() }).catch(() => {});
      Swal.close(); ok('تم إرسال بيانات الحساب مشفّرة');
    } catch (e) { Swal.close(); bad(e); }
  };

  // ---------- المشتري: فتح البيانات ----------
  window.openVault = async (cid, postId) => {
    if (!requireAuth()) return;
    try {
      if (!last[cid]) { const s = await get(query(R('chats/' + cid + '/messages'), limitToLast(100))); last[cid] = Object.values(s.val() || {}).sort((x, y) => x.createdAt - y.createdAt); }
      const chat = (await get(R('chats/' + cid))).val();
      const pk = (last[cid] || []).filter(m => m.senderId === chat.sellerId && txt(m).startsWith(ENCP));
      if (!pk.length) { if (postId && typeof window.reveal === 'function') return window.reveal(postId, cid); throw new Error('لم تصل بيانات بعد، أو حُذفت لانتهاء مهلة 30 دقيقة. اطلب من البائع إعادة الإرسال.'); }
      const rec = await idbGet(cid + ':' + me.uid);
      if (!rec) { await ensureKey(cid, chat, { buyerId: me.uid, status: 'held' }); throw new Error('مفتاح فتح البيانات غير موجود على هذا الجهاز (جهاز جديد أو مسح بيانات المتصفح). أنشأنا لك مفتاحاً جديداً؛ اطلب من البائع الضغط على «إعادة إرسال».'); }
      const o = JSON.parse(txt(pk[pk.length - 1]).slice(ENCP.length));
      let plain;
      try {
        const key = await aes(rec.priv, unb64(o.k));
        plain = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.i), additionalData: enc.encode(cid) }, key, unb64(o.c))));
      } catch (_) { throw new Error('تعذر فك التشفير بهذا الجهاز. اطلب من البائع إعادة الإرسال.'); }
      await Swal.fire({
        title: 'بيانات الحساب', confirmButtonText: 'تم النسخ، سأغيّر البيانات الآن', width: 520,
        html: '<div dir="rtl" style="text-align:right;font-size:12px;line-height:1.9"><div style="background:var(--warn-bg);border:1px solid var(--warn-bd);color:var(--warn-tx);padding:9px;border-radius:10px;margin-bottom:10px"><b>تأكد من الحساب أولاً:</b> سجّل الدخول وتحقق أنه مطابق للوصف، ثم غيّر البريد وكلمة المرور فوراً. بعد 48 ساعة من فتح البيانات يُحوَّل المبلغ للبائع تلقائياً ما لم تفتح نزاعاً.</div>' +
          '<div dir="ltr" style="text-align:left;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:12px;font-family:monospace;word-break:break-all"><div><b>Account:</b> ' + E(plain.e) + '</div><div><b>Password:</b> ' + E(plain.p) + '</div>' + (plain.n ? '<div><b>Note:</b> ' + E(plain.n) + '</div>' : '') + '</div></div>'
      });
      post('/transfer-ack', { chatId: cid }).catch(() => {});
    } catch (e) { bad(e); }
  };

  // ---------- سلايدر VIP: 5 حسابات تتبدل كل 6 ساعات ----------
  const BUCKET = 6 * 3600000;
  const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  let vipBucket = -1, vipTimer = null;
  function vip() {
    const el = document.getElementById('vip-slider'); if (!el) return;
    const b = Math.floor(Date.now() / BUCKET);
    const pool = Object.entries(P).map(([id, p]) => ({ id, ...p })).filter(p => p.status === 'active' && S_PRO[p.sellerId]).sort((x, y) => x.id < y.id ? -1 : 1);
    if (!pool.length) { el.innerHTML = ''; return; }
    const rnd = seeded(b); const a = pool.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    const pick = a.slice(0, 5);
    el.innerHTML = '<div class="vip-head"><b><i class="fa-solid fa-crown"></i> حسابات VIP المميزة</b><span>تتجدد كل 6 ساعات</span></div><div class="vip-track hide-scroll">' +
      pick.map(p => { const ph = Security.img(p.photos); return '<div class="vip-card" onclick="openPost(\'' + E(p.id) + '\')">' +
        (ph[0] ? '<img src="' + ph[0] + '" alt="" loading="lazy">' : '<div class="vip-ph"><i class="fa-regular fa-image"></i></div>') +
        '<div class="vip-info"><b>' + E(p.game) + '</b><span>' + E(p.price) + ' ج</span></div></div>'; }).join('') + '</div>';
    if (!vipTimer) vipTimer = setInterval(() => { if (Math.floor(Date.now() / BUCKET) !== vipBucket && document.getElementById('vip-slider')) { vipBucket = Math.floor(Date.now() / BUCKET); vip(); } }, 60000);
    vipBucket = b;
  }
  return { last, ensureKey, card, tip, vip };
})();
