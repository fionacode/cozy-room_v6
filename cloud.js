// Akun dan sinkronisasi (Firebase Auth + Firestore)
(() => {
  const status = t => $('akunStatus').textContent = t;
  if (!window.FIREBASE_CONFIG || !window.firebase) return status(window.FIREBASE_CONFIG ? 'Firebase gagal dimuat. Cek internet, lalu buka ulang.' : 'Akun belum aktif: isi firebase-config.js dulu.');
  firebase.initializeApp(FIREBASE_CONFIG);
  const auth = firebase.auth(), db = firebase.firestore();
  let ref = null, ready = false, last = '', timer;
  const get = k => localStorage.getItem(k), set = (k, v) => localStorage.setItem(k, v);
  // hitung mundur timer tidak disinkron, supaya tidak menulis tiap detik
  const pack = () => { const { left, saved, ...d } = S; return JSON.stringify(d); };

  async function push() {
    clearTimeout(timer); timer = null;
    const data = pack(); if (!ref || !ready) return;
    last = data; await ref.set({ data }); if (pack() === data) set('cozy-dirty', '');
    status('Tersinkron: ' + auth.currentUser.email);
  }
  window.onSaved = () => {
    if (!ready || pack() === last) return;
    set('cozy-dirty', '1');
    if (!timer) timer = setTimeout(() => push().catch(e => status('Belum tersinkron: ' + e.code)), 1500);
  };
  function apply(data) {
    last = data; Object.assign(S, JSON.parse(data)); set('cozy', JSON.stringify(S));
    drawThemes(); drawRoom(); drawCustom(); drawTasks(); drawGifts(); drawStudy();
  }
  auth.onAuthStateChanged(user => {
    $('masukBox').hidden = !!user; $('keluar').hidden = !user;
    if (!user) return status('Belum masuk. Data hanya ada di perangkat ini.');
    ref = db.collection('users').doc(user.uid);
    const owner = get('cozy-uid');
    if (owner && owner !== user.uid) { localStorage.removeItem('cozy'); set('cozy-uid', user.uid); set('cozy-dirty', ''); return location.reload(); }
    status('Menyinkron...');
    ref.onSnapshot({ includeMetadataChanges: true }, snap => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
      const data = snap.exists && snap.data().data, mine = get('cozy-dirty') && get('cozy-uid') === user.uid;
      set('cozy-uid', user.uid);
      const first = !ready; ready = true;
      if (!data || (first && mine)) return push().catch(e => status('Gagal sinkron: ' + e.code));
      if (data !== last && !timer) apply(data);
      status('Tersinkron: ' + user.email);
    }, e => status('Gagal sinkron: ' + e.code));
  });
  const act = fn => async () => {
    try { await fn($('email').value.trim(), $('pass').value); $('pass').value = ''; }
    catch (e) { status('Gagal: ' + e.code); }
  };
  $('daftar').onclick = act((e, p) => auth.createUserWithEmailAndPassword(e, p));
  $('masuk').onclick = act((e, p) => auth.signInWithEmailAndPassword(e, p));
  $('lupa').onclick = act(async e => { await auth.sendPasswordResetEmail(e); status('Cek email buat ganti password.'); });
  $('keluar').onclick = async () => {
    try {
      await Promise.race([push(), new Promise((_, no) => setTimeout(no, 6000))]);
      if (!ready) throw 0;
    } catch { return status('Data belum tersimpan ke akun. Cek internet, lalu coba keluar lagi.'); }
    ready = false; await auth.signOut();
    ['cozy', 'cozy-uid', 'cozy-dirty'].forEach(k => localStorage.removeItem(k)); location.reload();
  };
})();
