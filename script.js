// ============================================================
//  ✅ FIREBASE CONFIG (from your Firebase project settings)
// ============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, updateProfile, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, getDoc, getDocs, updateDoc, addDoc, deleteDoc, arrayUnion, increment } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBmWqoibfdUxUZAvVUzXgZt0840Sq1K8eA",
  authDomain: "sale-course-495bd.firebaseapp.com",
  projectId: "sale-course-495bd",
  storageBucket: "sale-course-495bd.firebasestorage.app",
  messagingSenderId: "158707548050",
  appId: "1:158707548050:web:a82d73527b72b6846a8b4b"
};

// ============================================================
//  ✅ CLOUDINARY CONFIG (from your Cloudinary dashboard)
// ============================================================
const CLOUD_NAME = "dismpss5e";
const UPLOAD_PRESET = "salecourse";   // unsigned preset

// ============================================================

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);

// STATE
let currentUser = null;
let currentUserData = null;
let adminSession = false;
let selectedTopupCoins = 0;

// ---- HELPERS ----
function esc(str){ if(!str) return ''; return String(str).replace(/[&<>"']/g, m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function toast(msg, type='success'){
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = `toast ${type} show`;
  setTimeout(()=>t.classList.remove('show'), 3000);
}
function showModal(id){ document.getElementById(id).classList.add('open'); }
function hideModal(id){ document.getElementById(id).classList.remove('open'); }
function showLoading(){ document.getElementById('app').innerHTML = '<div class="spinner"></div>'; }
function avatarUrl(name){ return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=6C63FF&color=fff&size=80&bold=true`; }

// ---- AUTH STATE ----
onAuthStateChanged(auth, async user => {
  currentUser = user;
  if(user){
    await refreshUserData();
    document.getElementById('authBtns').style.display = 'none';
    document.getElementById('userArea').style.display = 'flex';
    document.getElementById('navName').textContent = currentUserData?.username || 'User';
    document.getElementById('navAvatar').src = avatarUrl(currentUserData?.username || 'U');
  } else {
    currentUserData = null;
    document.getElementById('walletCoins').textContent = '0';
    document.getElementById('authBtns').style.display = 'flex';
    document.getElementById('userArea').style.display = 'none';
  }
  renderHome();
});

async function refreshUserData(){
  if(!currentUser) return;
  const snap = await getDoc(doc(db,'users',currentUser.uid));
  currentUserData = snap.exists() ? snap.data() : { username: currentUser.displayName||'User', coins:0, purchasedCourses:[] };
  document.getElementById('walletCoins').textContent = currentUserData.coins || 0;
}

// ---- COURSES ----
async function getCourses(){
  const snap = await getDocs(collection(db,'courses'));
  return snap.docs.map(d=>({id:d.id,...d.data()}));
}

function courseEmoji(title){
  const t = (title||'').toLowerCase();
  if(t.includes('web')||t.includes('html')) return '🌐';
  if(t.includes('python')) return '🐍';
  if(t.includes('data')||t.includes('ai')) return '📊';
  if(t.includes('design')) return '🎨';
  if(t.includes('mobile')) return '📱';
  return '📚';
}

// ---- HOME ----
async function renderHome(){
  showLoading();
  const courses = await getCourses();
  let html = `
    <div class="hero">
      <div class="hero-badge"><i class="fas fa-bolt"></i>  paying with coins </div>
      <h1>Unlock Your <span>Potential</span><br>One Coin at a Time</h1>
      <p>Buy courses with CoinCourse credits. Each coin = $10. Top up anytime.</p>
    </div>
    <div class="section-title">📚 All Courses</div>
    <div class="courses-grid">`;
  if(!courses.length){
    html += `<p style="color:var(--muted);grid-column:1/-1">No courses yet. Admin can add them.</p>`;
  }
  for(const c of courses){
    html += `
      <div class="course-card" onclick="window._viewCourse('${c.id}')">
        ${c.thumbnail ? `<img class="course-thumb" src="${esc(c.thumbnail)}" alt="${esc(c.title)}">` : `<div class="course-thumb-placeholder">${courseEmoji(c.title)}</div>`}
        <div class="course-body">
          <h3>${esc(c.title)}</h3>
          <p>${esc(c.description)}</p>
          <div class="course-meta">
            <span class="coin-badge"><i class="fas fa-coins"></i> ${c.priceCoins} Coin${c.priceCoins>1?'s':''}</span>
            <span class="lesson-count">📖 ${(c.lessons||[]).length} lessons</span>
          </div>
          <button class="btn btn-accent btn-full">View Course</button>
        </div>
      </div>`;
  }
  html += `</div>`;
  document.getElementById('app').innerHTML = html;
}

// ---- COURSE DETAIL ----
window._viewCourse = async function(courseId){
  showLoading();
  const snap = await getDoc(doc(db,'courses',courseId));
  if(!snap.exists()) return renderHome();
  const course = {id:snap.id,...snap.data()};
  const owned = currentUser ? await isOwned(courseId) : false;
  const lessons = course.lessons || [];

  let lessonsHtml = '';
  if(owned && lessons.length){
    lessonsHtml = `<div style="margin-top:28px"><div class="section-title">📺 Lessons</div>`;
    lessons.forEach((l,i)=>{
      lessonsHtml += `
        <div class="lesson-card">
          <div class="lesson-title"><div class="lesson-num">${i+1}</div>${esc(l.title)}</div>
          <video controls src="${esc(l.videoUrl)}" style="width:100%;border-radius:10px;max-height:380px"></video>
        </div>`;
    });
    lessonsHtml += `</div>`;
  } else if(owned && !lessons.length){
    lessonsHtml = `<div style="background:var(--dark3);border-radius:14px;padding:20px;margin-top:20px;color:var(--muted);text-align:center">No lessons uploaded yet by the admin.</div>`;
  } else if(!owned && lessons.length){
    lessonsHtml = `<div style="margin-top:28px"><div class="section-title">🔒 Course Contents</div>`;
    lessons.forEach((l,i)=>{
      lessonsHtml += `<div class="locked-lesson"><i class="fas fa-lock" style="color:var(--accent)"></i> Lesson ${i+1}: ${esc(l.title)}</div>`;
    });
    lessonsHtml += `</div>`;
  }

  document.getElementById('app').innerHTML = `
    <div class="detail-wrap">
      <button class="back-btn" id="backBtn"><i class="fas fa-arrow-left"></i> Back to Courses</button>
      <div class="detail-header">
        ${course.thumbnail ? `<img src="${esc(course.thumbnail)}" style="width:100%;height:220px;object-fit:cover;border-radius:16px;margin-bottom:20px">` : ''}
        <h1>${esc(course.title)}</h1>
        <p>${esc(course.description)}</p>
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <span class="coin-badge"><i class="fas fa-coins"></i> ${course.priceCoins} Coin${course.priceCoins>1?'s':''}</span>
          <span class="lesson-count">📖 ${lessons.length} lesson${lessons.length!==1?'s':''}</span>
        </div>
        <div style="margin-top:20px">
          ${owned
            ? `<div class="owned-badge"><i class="fas fa-check-circle"></i> You own this course</div>`
            : currentUser
              ? `<button class="btn btn-gold" id="buyBtn" style="padding:12px 28px;font-size:1rem">🛒 Buy for ${course.priceCoins} Coin${course.priceCoins>1?'s':''}</button><p id="buyErr" style="color:var(--accent2);font-size:.82rem;margin-top:8px"></p>`
              : `<button class="btn btn-accent" onclick="document.getElementById('loginModal').classList.add('open')">Login to Purchase</button>`
          }
        </div>
      </div>
      ${lessonsHtml}
    </div>`;
  document.getElementById('backBtn').onclick = renderHome;
  if(!owned && currentUser){
    document.getElementById('buyBtn')?.addEventListener('click', async()=>{
      const coins = currentUserData?.coins || 0;
      if(coins < course.priceCoins){ document.getElementById('buyErr').textContent = '❌ Not enough coins. Please top up.'; return; }
      await updateDoc(doc(db,'users',currentUser.uid),{ coins: increment(-course.priceCoins), purchasedCourses: arrayUnion(courseId) });
      await setDoc(doc(db,'purchases',`${currentUser.uid}_${courseId}`),{ userId:currentUser.uid, courseId, purchasedAt: new Date() });
      toast('🎉 Course purchased successfully!');
      await refreshUserData();
      window._viewCourse(courseId);
    });
  }
};

async function isOwned(courseId){
  if(!currentUser) return false;
  const snap = await getDoc(doc(db,'users',currentUser.uid));
  return (snap.data()?.purchasedCourses||[]).includes(courseId);
}

// ---- PROFILE ----
async function renderProfile(){
  if(!currentUser){ showModal('loginModal'); return; }
  showLoading();
  await refreshUserData();
  const purchased = currentUserData?.purchasedCourses || [];
  let coursesHtml = '';
  for(const cid of purchased){
    const cs = await getDoc(doc(db,'courses',cid));
    if(cs.exists()){
      const c = cs.data();
      coursesHtml += `
        <div class="course-card">
          ${c.thumbnail ? `<img class="course-thumb" src="${esc(c.thumbnail)}">` : `<div class="course-thumb-placeholder">${courseEmoji(c.title)}</div>`}
          <div class="course-body">
            <h3>${esc(c.title)}</h3>
            <p style="color:var(--muted);font-size:.82rem">${(c.lessons||[]).length} lessons available</p>
            <button class="btn btn-accent btn-full" style="margin-top:10px" onclick="window._viewCourse('${cid}')">▶ Watch Course</button>
          </div>
        </div>`;
    }
  }
  document.getElementById('app').innerHTML = `
    <div class="profile-wrap">
      <button class="back-btn" id="backBtn"><i class="fas fa-arrow-left"></i> Home</button>
      <div class="profile-header">
        <img class="profile-avatar-big" src="${avatarUrl(currentUserData.username||'U')}" alt="avatar">
        <div class="profile-info">
          <h2>${esc(currentUserData.username||'Learner')}</h2>
          <div class="profile-coins"><i class="fas fa-coins"></i> ${currentUserData.coins||0} Coins</div>
          <p style="margin-top:8px;color:var(--muted);font-size:.85rem">📘 ${purchased.length} course${purchased.length!==1?'s':''} purchased</p>
        </div>
      </div>
      ${purchased.length ? `<div class="section-title">My Courses</div><div class="courses-grid">${coursesHtml}</div>` : '<p style="color:var(--muted)">You haven\'t purchased any courses yet.</p>'}
    </div>`;
  document.getElementById('backBtn').onclick = renderHome;
}

// ---- ADMIN PANEL ----
async function renderAdmin(){
  if(!adminSession){ toast('Admin access required','error'); return; }
  showLoading();
  const courses = await getCourses();
  const usersSnap = await getDocs(collection(db,'users'));
  const topupSnap = await getDocs(collection(db,'topupRequests'));
  const qrSnap = await getDoc(doc(db,'config','coinQR'));
  const users = usersSnap.docs.map(d=>({uid:d.id,...d.data()}));
  const topups = topupSnap.docs.map(d=>({id:d.id,...d.data()}));
  const qrMap = qrSnap.exists() ? qrSnap.data() : {};

  document.getElementById('app').innerHTML = `
    <div class="admin-wrap">
      <div class="admin-header">
        <div style="font-size:2.2rem">⚙️</div>
        <div><div style="font-family:'Syne',sans-serif;font-size:1.4rem;font-weight:800">Admin Dashboard</div><div style="color:var(--muted);font-size:.85rem;margin-top:2px">Manage courses, users & payments</div></div>
        <button class="btn btn-danger" style="margin-left:auto" id="exitAdminBtn">Exit Admin</button>
      </div>
      <div class="admin-tabs">
        <button class="tab-btn active" data-tab="courses">📦 Courses</button>
        <button class="tab-btn" data-tab="users">👥 Users</button>
        <button class="tab-btn" data-tab="topups">💰 Top-up Requests</button>
        <button class="tab-btn" data-tab="qr">💳 QR Config</button>
        <button class="tab-btn" data-tab="video">🎬 Upload Videos</button>
      </div>

      <!-- COURSES TAB -->
      <div class="tab-pane active" id="tab-courses">
        <div class="admin-card">
          <h3>📦 All Courses <button class="btn btn-accent" style="margin-left:auto;font-size:.8rem;padding:6px 14px" id="addCourseBtn">+ Add Course</button></h3>
          <div id="coursesList">
            ${courses.map(c=>`
              <div class="topup-row">
                <div>
                  <div style="font-weight:600">${esc(c.title)}</div>
                  <div style="color:var(--muted);font-size:.8rem">${(c.lessons||[]).length} lessons · ${c.priceCoins} coin${c.priceCoins>1?'s':''}</div>
                </div>
                <div style="display:flex;gap:8px">
                  <button class="btn btn-outline" style="font-size:.78rem;padding:5px 12px" onclick="window._adminEditCourse('${c.id}')">✏️ Edit</button>
                  <button class="btn btn-danger" style="font-size:.78rem;padding:5px 12px" onclick="window._adminDeleteCourse('${c.id}')">🗑 Delete</button>
                </div>
              </div>`).join('')||'<p style="color:var(--muted)">No courses yet.</p>'}
          </div>
        </div>
      </div>

      <!-- USERS TAB -->
      <div class="tab-pane" id="tab-users">
        <div class="admin-card">
          <h3>👥 All Users</h3>
          ${users.map(u=>`
            <div class="user-row">
              <div>
                <div style="font-weight:600">${esc(u.username||u.uid)}</div>
                <div style="color:var(--muted);font-size:.78rem">${(u.purchasedCourses||[]).length} course(s) · <i class="fas fa-coins" style="color:var(--gold)"></i> ${u.coins||0} coins</div>
              </div>
              <button class="btn btn-outline" style="font-size:.78rem;padding:5px 12px" onclick="window._adminAddCoins('${u.uid}','${esc(u.username||u.uid)}')">+ Add Coins</button>
            </div>`).join('')||'<p style="color:var(--muted)">No users registered.</p>'}
        </div>
      </div>

      <!-- TOPUPS TAB -->
      <div class="tab-pane" id="tab-topups">
        <div class="admin-card">
          <h3>💰 Pending Top-up Requests</h3>
          ${topups.map(t=>`
            <div class="topup-row">
              <div>
                <div style="font-weight:600">${esc(t.username||t.userId)}</div>
                <div style="color:var(--muted);font-size:.78rem">${t.coins} coin(s) · $${t.amountUSD} USD</div>
              </div>
              <button class="btn btn-gold" style="font-size:.8rem;padding:6px 14px" onclick="window._approveTopup('${t.id}','${t.userId}',${t.coins})">✅ Approve</button>
            </div>`).join('')||'<p style="color:var(--muted)">No pending requests.</p>'}
        </div>
      </div>

      <!-- QR TAB -->
      <div class="tab-pane" id="tab-qr">
        <div class="admin-card">
          <h3>💳 QR Code Config</h3>
          <p style="color:var(--muted);font-size:.85rem;margin-bottom:10px">Paste your payment QR image URLs here (upload to Cloudinary or any image host).</p>
          <label class="field-label">1 Coin = $10 — QR Image URL</label>
          <input class="input-field" id="qr1" placeholder="https://..." value="${esc(qrMap['1']||'')}">
          <label class="field-label">2 Coins = $20 — QR Image URL</label>
          <input class="input-field" id="qr2" placeholder="https://..." value="${esc(qrMap['2']||'')}">
          <label class="field-label">5 Coins = $50 — QR Image URL</label>
          <input class="input-field" id="qr5" placeholder="https://..." value="${esc(qrMap['5']||'')}">
          <button class="btn btn-accent" style="margin-top:14px" id="saveQRBtn">Save QR Config</button>
        </div>
      </div>

      <!-- VIDEO UPLOAD TAB -->
      <div class="tab-pane" id="tab-video">
        <div class="admin-card">
          <h3>🎬 Upload Video Lesson to Cloudinary</h3>
          <p style="color:var(--muted);font-size:.82rem;margin-bottom:10px">Cloud: <strong>${CLOUD_NAME}</strong> · Preset: <strong>${UPLOAD_PRESET}</strong></p>
          <label class="field-label">Select Course</label>
          <select class="input-field" id="vidCourseSelect">
            ${courses.map(c=>`<option value="${c.id}">${esc(c.title)}</option>`).join('')}
          </select>
          <label class="field-label">Lesson Title</label>
          <input class="input-field" id="lessonTitleInput" placeholder="e.g. Introduction to HTML">
          <label class="field-label">Video File</label>
          <input type="file" id="videoFileInput" accept="video/*" style="color:var(--text);margin-top:6px">
          <div class="upload-progress" id="uploadProgress"><div class="upload-progress-bar" id="uploadBar"></div></div>
          <p id="uploadStatus" style="color:var(--muted);font-size:.82rem;margin-top:6px"></p>
          <button class="btn btn-accent" style="margin-top:14px" id="uploadVideoBtn">⬆ Upload & Add Lesson</button>
        </div>
      </div>
    </div>`;

  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p=>p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  document.getElementById('exitAdminBtn').onclick=()=>{ adminSession=false; renderHome(); };

  document.getElementById('addCourseBtn').onclick=()=>{
    document.getElementById('editCourseId').value='';
    document.getElementById('courseFormTitle').textContent='Add Course';
    document.getElementById('cfTitle').value='';
    document.getElementById('cfDesc').value='';
    document.getElementById('cfPrice').value='';
    document.getElementById('cfThumb').value='';
    showModal('courseFormModal');
  };

  document.getElementById('saveQRBtn')?.addEventListener('click', async()=>{
    await setDoc(doc(db,'config','coinQR'),{
      '1': document.getElementById('qr1').value,
      '2': document.getElementById('qr2').value,
      '5': document.getElementById('qr5').value
    });
    toast('QR codes saved!');
  });

  // ---- VIDEO UPLOAD via Cloudinary XHR ----
  document.getElementById('uploadVideoBtn')?.addEventListener('click', async()=>{
    const file = document.getElementById('videoFileInput').files[0];
    if(!file){ toast('Select a video file','error'); return; }
    const courseId = document.getElementById('vidCourseSelect').value;
    const lessonTitle = document.getElementById('lessonTitleInput').value.trim();
    if(!lessonTitle){ toast('Enter a lesson title','error'); return; }

    const statusEl = document.getElementById('uploadStatus');
    const progressEl = document.getElementById('uploadProgress');
    const barEl = document.getElementById('uploadBar');

    progressEl.style.display='block';
    barEl.style.width='0%';
    statusEl.textContent = 'Uploading video to Cloudinary...';

    const fd = new FormData();
    fd.append('file', file);
    fd.append('upload_preset', UPLOAD_PRESET);
    fd.append('resource_type', 'video');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/video/upload`);

    xhr.upload.onprogress = e=>{
      if(e.lengthComputable){
        const pct = Math.round(e.loaded/e.total*100);
        barEl.style.width=`${pct}%`;
        statusEl.textContent = `Uploading... ${pct}%`;
      }
    };

    xhr.onload = async()=>{
      let data;
      try { data = JSON.parse(xhr.responseText); } catch(e){ statusEl.textContent='Upload response error.'; return; }
      if(!data.secure_url){ statusEl.textContent=`Upload failed: ${data.error?.message||'unknown error'}`; toast('Upload failed','error'); return; }

      try {
        const cref = doc(db,'courses',courseId);
        const cs = await getDoc(cref);
        const lessons = cs.data()?.lessons || [];
        lessons.push({ title: lessonTitle, videoUrl: data.secure_url });
        await updateDoc(cref,{ lessons, lessonsCount: lessons.length });
        toast('✅ Lesson added successfully!');
        statusEl.textContent='✅ Done! Lesson added.';
        barEl.style.width='100%';
        setTimeout(()=>renderAdmin(), 1500);
      } catch(e){
        statusEl.textContent='Firestore save failed.';
        toast('Firestore error','error');
      }
    };

    xhr.onerror=()=>{ statusEl.textContent='Network error during upload.'; toast('Upload failed','error'); };
    xhr.send(fd);
  });
}

// ---- ADMIN ACTIONS (global) ----
window._adminEditCourse = async(id)=>{
  const s = await getDoc(doc(db,'courses',id));
  if(!s.exists()) return;
  const c = s.data();
  document.getElementById('editCourseId').value = id;
  document.getElementById('courseFormTitle').textContent = 'Edit Course';
  document.getElementById('cfTitle').value = c.title||'';
  document.getElementById('cfDesc').value = c.description||'';
  document.getElementById('cfPrice').value = c.priceCoins||1;
  document.getElementById('cfThumb').value = c.thumbnail||'';
  showModal('courseFormModal');
};

window._adminDeleteCourse = async(id)=>{
  if(!confirm('Delete this course? This cannot be undone.')) return;
  await deleteDoc(doc(db,'courses',id));
  toast('Course deleted');
  renderAdmin();
};

window._adminAddCoins = async(uid, name)=>{
  const amt = parseInt(prompt(`How many coins to add to ${name}?`)||'0');
  if(!amt||amt<1) return;
  await updateDoc(doc(db,'users',uid),{ coins: increment(amt) });
  toast(`Added ${amt} coin(s) to ${name}`);
  renderAdmin();
};

window._approveTopup = async(tid, uid, coins)=>{
  await updateDoc(doc(db,'users',uid),{ coins: increment(coins) });
  await deleteDoc(doc(db,'topupRequests',tid));
  toast(`Approved +${coins} coin(s)`);
  renderAdmin();
};

// Course form save
document.getElementById('saveCourseBtn').addEventListener('click', async()=>{
  const id = document.getElementById('editCourseId').value;
  const data = {
    title: document.getElementById('cfTitle').value.trim(),
    description: document.getElementById('cfDesc').value.trim(),
    priceCoins: parseInt(document.getElementById('cfPrice').value)||1,
    thumbnail: document.getElementById('cfThumb').value.trim(),
  };
  if(!data.title){ toast('Title required','error'); return; }
  if(id){
    await updateDoc(doc(db,'courses',id), data);
    toast('Course updated!');
  } else {
    await addDoc(collection(db,'courses'),{ ...data, lessons:[], lessonsCount:0 });
    toast('Course added!');
  }
  hideModal('courseFormModal');
  renderAdmin();
});

// ---- TOP UP ----
document.getElementById('topupBtn').onclick=()=>{
  if(!currentUser){ showModal('loginModal'); return; }
  document.getElementById('qrArea').style.display='none';
  document.querySelectorAll('.coin-opt').forEach(o=>o.classList.remove('selected'));
  showModal('topupModal');
};

document.querySelectorAll('.coin-opt').forEach(opt=>{
  opt.addEventListener('click', async()=>{
    document.querySelectorAll('.coin-opt').forEach(o=>o.classList.remove('selected'));
    opt.classList.add('selected');
    selectedTopupCoins = parseInt(opt.dataset.coins);
    const qrSnap = await getDoc(doc(db,'config','coinQR'));
    const qrMap = qrSnap.exists() ? qrSnap.data() : {};
    const url = qrMap[String(selectedTopupCoins)] || 'https://placehold.co/200x200?text=QR+Not+Set';
    document.getElementById('qrAmtLabel').textContent = `$${selectedTopupCoins*10} USD for ${selectedTopupCoins} coin(s)`;
    document.getElementById('qrImg').src = url;
    document.getElementById('qrArea').style.display='block';
  });
});

document.getElementById('iPaidBtn').addEventListener('click', async()=>{
  if(!currentUser||!selectedTopupCoins) return;
  await addDoc(collection(db,'topupRequests'),{
    userId: currentUser.uid,
    username: currentUserData?.username||'',
    coins: selectedTopupCoins,
    amountUSD: selectedTopupCoins*10,
    timestamp: new Date()
  });
  toast('Top-up request sent! Awaiting admin approval.');
  hideModal('topupModal');
});

// ---- AUTH ----
document.getElementById('loginOpenBtn').onclick=()=>showModal('loginModal');
document.getElementById('registerOpenBtn').onclick=()=>showModal('registerModal');
document.getElementById('closeLogin').onclick=()=>hideModal('loginModal');
document.getElementById('closeRegister').onclick=()=>hideModal('registerModal');
document.getElementById('closeTopup').onclick=()=>hideModal('topupModal');
document.getElementById('closeAdminAuth').onclick=()=>hideModal('adminAuthModal');
document.getElementById('closeCourseForm').onclick=()=>hideModal('courseFormModal');
document.getElementById('switchToReg').onclick=e=>{ e.preventDefault(); hideModal('loginModal'); showModal('registerModal'); };
document.getElementById('switchToLogin').onclick=e=>{ e.preventDefault(); hideModal('registerModal'); showModal('loginModal'); };

document.getElementById('doLoginBtn').addEventListener('click', async()=>{
  const u = document.getElementById('loginUser').value.trim();
  const p = document.getElementById('loginPass').value;
  if(!u||!p){ toast('Fill in all fields','error'); return; }
  try {
    await signInWithEmailAndPassword(auth, `${u}@coincourse.local`, p);
    hideModal('loginModal');
    toast('Welcome back! 👋');
  } catch(e){ toast('Invalid username or password','error'); }
});

document.getElementById('doRegisterBtn').addEventListener('click', async()=>{
  const u = document.getElementById('regUser').value.trim();
  const p = document.getElementById('regPass').value;
  const rp = document.getElementById('regRepass').value;
  if(!u||!p||!rp){ toast('Fill in all fields','error'); return; }
  if(p!==rp){ toast('Passwords do not match','error'); return; }
  if(p.length<6){ toast('Password must be at least 6 characters','error'); return; }
  try {
    const cred = await createUserWithEmailAndPassword(auth, `${u}@coincourse.local`, p);
    await updateProfile(cred.user, { displayName: u });
    await setDoc(doc(db,'users',cred.user.uid),{ username:u, coins:0, purchasedCourses:[], createdAt:new Date() });
    toast('Account created! Welcome 🎉');
    hideModal('registerModal');
  } catch(e){ toast(e.message,'error'); }
});

document.getElementById('logoutBtn').addEventListener('click',()=>{ signOut(auth); toast('Logged out'); });
document.getElementById('profileBtn').addEventListener('click', renderProfile);
document.getElementById('logoBtn').addEventListener('click', renderHome);

// ---- ADMIN AUTH ----
document.getElementById('adminGearBtn').onclick=()=>showModal('adminAuthModal');
document.getElementById('verifyAdminBtn').addEventListener('click',()=>{
  const u = document.getElementById('adminUser').value;
  const p = document.getElementById('adminPass').value;
  // Change these credentials or store in Firestore for production
  if(u==='admin' && p==='NHSSTAYLA'){
    adminSession=true;
    hideModal('adminAuthModal');
    renderAdmin();
  } else {
    toast('Wrong admin credentials','error');
  }
});

// Close modals on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay=>{
  overlay.addEventListener('click', e=>{ if(e.target===overlay) overlay.classList.remove('open'); });
});
