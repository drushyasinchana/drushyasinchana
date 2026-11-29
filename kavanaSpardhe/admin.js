<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Panel - DrushyaSinchana</title>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Kannada:wght@400;600;700;900&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body{font-family:'Noto Sans Kannada',sans-serif;background:linear-gradient(180deg,#0a2540,#1a5276 40%,#2980b9);min-height:100vh;color:#fff;}
    .blue-card{background:linear-gradient(135deg,rgba(26,82,118,.9),rgba(41,128,185,.9));border:2px solid #f39c12;}
    .btn-orange{background:linear-gradient(135deg,#e67e22,#f39c12);color:#0a2540;font-weight:700;}
    .btn-red{background:linear-gradient(135deg,#c0392b,#e74c3c);color:#fff;font-weight:700;}
    .btn-green{background:linear-gradient(135deg,#27ae60,#2ecc71);color:#fff;font-weight:700;}
    .btn-indigo{background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;font-weight:700;}
    .fade-in{animation:fadeIn .4s ease;}@keyframes fadeIn{from{opacity:0}to{opacity:1}}
    input{background:rgba(10,37,64,.6);border:2px solid #5dade2;color:#fff;border-radius:10px;padding:12px;width:100%;box-sizing:border-box;}
    input:focus{outline:none;border-color:#f39c12;}
    .status-ok{color:#2ecc71}.status-missing{color:#e74c3c}
    .error-box{background:#dc2626;color:#fff;padding:10px;border-radius:8px;margin:10px 0}
    .success-box{background:#16a34a;color:#fff;padding:10px;border-radius:8px;margin:10px 0}
    .hidden{display:none!important}
    .lbl{color:#f39c12;font-size:.85rem;font-weight:700;margin-bottom:4px;display:block;}
  </style>
</head>
<body>
  <div class="max-w-md mx-auto min-h-screen px-4 py-6">
    <div class="text-center mb-6"><img src="logo.png" class="w-24 h-24 mx-auto object-contain"><h1 class="text-2xl font-bold text-orange-400 mt-2">🔐 Admin Panel</h1><p class="text-blue-200 text-sm">Organizer Access Only</p></div>

    <div id="admin-login" class="fade-in blue-card rounded-2xl p-5 space-y-4">
      <div id="admin-error" class="hidden error-box"></div>
      <div><label class="lbl">🆔 Email OR User ID</label><input type="text" id="admin-userid" placeholder="subramany.vmurthy@gmail.com"></div>
      <div><label class="lbl">🔒 Password</label><input type="password" id="admin-password"></div>
      <button onclick="adminLogin()" class="btn-orange w-full py-3 rounded-xl">Unlock</button>
      <a href="index.html" class="block text-center text-blue-200 underline text-sm">← Back to Home</a>
    </div>

    <div id="admin-panel" class="hidden fade-in space-y-4">
      <div class="blue-card rounded-2xl p-5"><h3 class="text-orange-400 font-bold mb-3">📊 Database Status</h3>
        <div class="space-y-2 text-sm">
          <div class="flex justify-between"><span>📁 competitions</span><span id="stat-comps" class="status-missing">—</span></div>
          <div class="flex justify-between"><span>👥 users</span><span id="stat-users" class="status-missing">—</span></div>
          <div class="flex justify-between"><span>📝 entries</span><span id="stat-entries" class="status-missing">—</span></div>
          <div class="flex justify-between"><span>🟢 Open Comp</span><span id="stat-open" class="text-white">—</span></div>
        </div>
      </div>

      <div class="blue-card rounded-2xl p-5 space-y-3">
        <h3 class="text-orange-400 font-bold">🎛️ Competition Control</h3>
        <div id="comp-msg" class="hidden"></div>
        <div><label class="lbl">Competition ID (document ID)</label><input type="text" id="comp-id-input" placeholder="COMP-2024-01"></div>
        <div><label class="lbl">Competition Title</label><input type="text" id="comp-title-input" placeholder="ರಾಜ್ಯ ಮಟ್ಟದ ಕವನ ಸ್ಪರ್ಧೆ 2024"></div>
        <button onclick="initializeDB()" class="btn-green w-full py-3 rounded-xl">⚙️ Initialize / Create Competition</button>
        <button onclick="toggleCompetition()" class="btn-orange w-full py-3 rounded-xl">🔄 Toggle Open / Close (active)</button>
      </div>

      <div class="blue-card rounded-2xl p-5 space-y-3">
        <h3 class="text-orange-400 font-bold">🔑 Reset User Password</h3>
        <div id="reset-msg" class="hidden"></div>
        <div><label class="lbl">Target User ID</label><input type="text" id="reset-userid" placeholder="DrushyaMR266"></div>
        <div><label class="lbl">New Password (blank = common)</label><input type="text" id="reset-newpass" placeholder="drushyA@1234"></div>
        <button onclick="resetUserPassword()" class="btn-red w-full py-2 rounded-lg text-sm">🔁 Reset Password</button>
      </div>

      <div class="space-y-3">
        <a href="manage.html" class="block text-center bg-indigo-600 text-white font-bold py-3 rounded-xl">👥 Manage Panel →</a>
        <button onclick="adminLogout()" class="w-full py-2 text-red-400 border border-red-400 rounded-xl text-sm">Logout</button>
      </div>
      <div class="blue-card rounded-2xl p-4"><h3 class="text-orange-400 font-bold text-sm mb-2">📝 Activity Log</h3><div id="log-box" class="text-xs text-blue-200 space-y-1 max-h-40 overflow-y-auto font-mono"></div></div>
    </div>
  </div>

  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-auth-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore-compat.js"></script>
  <script>
    const firebaseConfig={apiKey:"AIzaSyA4k19SW6VyiNQtqO41mcE2JO05SdWncJU",authDomain:"drushyasinchana-7dd80.firebaseapp.com",projectId:"drushyasinchana-7dd80",storageBucket:"drushyasinchana-7dd80.firebasestorage.app",messagingSenderId:"1067835046050",appId:"1:1067835046050:web:31423b7cf955dcdcdf7ffb"};
    firebase.initializeApp(firebaseConfig);
    const db=firebase.firestore(),auth=firebase.auth();
    const COMMON_PASS="drushyA@1234";
    const uidToEmail=u=>u.toLowerCase().trim()+'@drushya.local';
    firebase.initializeApp(firebaseConfig,'ResetApp');
    const resetAuth=firebase.app('ResetApp').auth();

    function log(m){const b=document.getElementById('log-box');b.innerHTML='<div>['+new Date().toLocaleTimeString()+'] '+m+'</div>'+b.innerHTML;}
    function err(m){const e=document.getElementById('admin-error');e.textContent='❌ '+m;e.classList.remove('hidden');}
    function compMsg(m,ok){const e=document.getElementById('comp-msg');e.textContent=m;e.className=ok?'success-box':'error-box';e.classList.remove('hidden');}
    function resetMsg(m,ok){const e=document.getElementById('reset-msg');e.textContent=m;e.className=ok?'success-box':'error-box';e.classList.remove('hidden');}

    window.adminLogin=async function(){const input=document.getElementById('admin-userid').value.trim();const pw=document.getElementById('admin-password').value;if(!input||!pw){err('Enter credentials');return;}const email=input.includes('@')?input.toLowerCase():uidToEmail(input);try{await auth.signInWithEmailAndPassword(email,pw);}catch(e){err('Invalid credentials');}};
    window.adminLogout=()=>auth.signOut().then(()=>location.reload());

    auth.onAuthStateChanged(async user=>{
      if(!user){document.getElementById('admin-login').classList.remove('hidden');document.getElementById('admin-panel').classList.add('hidden');return;}
      const p=await db.collectionGroup('users').where('authUid','==',user.uid).limit(1).get();
      if(p.empty||p.docs[0].data().role!=='organizer'){err('No organizer profile (check authUid field).');auth.signOut();return;}
      document.getElementById('admin-login').classList.add('hidden');document.getElementById('admin-panel').classList.remove('hidden');
      log('Admin access ('+p.docs[0].data().userId+')');loadStats();
    });

    function loadStats(){
      db.collection('competitions').get().then(s=>{const e=document.getElementById('stat-comps');e.textContent=s.size+' comps';e.className='status-ok';const open=s.docs.find(d=>d.data().isOpen);document.getElementById('stat-open').textContent=open?open.id:'none';}).catch(e=>document.getElementById('stat-comps').textContent='⚠️ '+e.code);
      db.collectionGroup('users').get().then(s=>{const e=document.getElementById('stat-users');e.textContent=s.size+' docs';e.className='status-ok';}).catch(e=>document.getElementById('stat-users').textContent='⚠️ '+e.code);
      db.collectionGroup('entries').get().then(s=>{const e=document.getElementById('stat-entries');e.textContent=s.size+' docs';e.className='status-ok';}).catch(e=>document.getElementById('stat-entries').textContent='⚠️ '+e.code);
    }

    // INITIALIZE: create competitions/{id} doc
    window.initializeDB=function(){
      const id=document.getElementById('comp-id-input').value.trim();
      const title=document.getElementById('comp-title-input').value.trim()||'Kavana Spardhe';
      if(!id){compMsg('Enter Competition ID',false);return;}
      db.collection('competitions').doc(id).set({title,competitionId:id,isOpen:true,createdAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true})
        .then(()=>{compMsg('✅ Competition "'+id+'" created/updated',true);loadStats();log('Init '+id);})
        .catch(e=>compMsg('❌ '+e.message,false));
    };
    window.toggleCompetition=function(){
      db.collection('competitions').where('isOpen','==',true).limit(1).get().then(s=>{
        if(s.empty){compMsg('No open comp to close — create one first',false);return;}
        return db.collection('competitions').doc(s.docs[0].id).update({isOpen:false});
      }).then(()=>{compMsg('✅ Toggled (closed active)',true);loadStats();log('Toggled');}).catch(e=>compMsg('❌ '+e.message,false));
    };

    window.resetUserPassword=async function(){const t=document.getElementById('reset-userid').value.trim();const np=document.getElementById('reset-newpass').value.trim()||COMMON_PASS;if(!t){resetMsg('Enter User ID',false);return;}try{await resetAuth.signInWithEmailAndPassword(uidToEmail(t),COMMON_PASS);await resetAuth.currentUser.updatePassword(np);await resetAuth.signOut();resetMsg('✅ Reset for '+t,true);log('Reset '+t);}catch(e){resetMsg('❌ '+e.code,false);}};
  </script>
</body>
</html>
