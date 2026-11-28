// Shared Authentication Logic

function handleAuthStateChange(callback) {
  auth.onAuthStateChanged(function(user) {
    if (user) {
      db.collection('users').doc(user.uid).get().then(function(doc) {
        if (doc.exists) {
          callback(user.uid, doc.data());
        } else {
          // User in Auth but not in Firestore - logout
          auth.signOut();
        }
      }).catch(function(err) {
        console.error('Auth state error:', err);
        alert('Error loading profile: ' + err.message);
      });
    } else {
      callback(null, null);
    }
  });
}

function doLogout() {
  auth.signOut().then(function() {
    resetLoginAttempts();
    window.location.href = 'index.html';
  }).catch(function(err) {
    alert('Logout error: ' + err.message);
  });
}

// Register new user (generates UserID)
function registerUser(name, mobile, district, password, onSuccess, onError) {
  // Validate mobile
  if (!isValidMobile(mobile)) {
    onError('Please enter a valid 10-digit mobile number');
    return;
  }

  toggleLoading(true);

  // Check duplicate mobile
  db.collection('users').where('mobile', '==', mobile).get().then(function(snapshot) {
    if (!snapshot.empty) {
      toggleLoading(false);
      onError('ಈ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ನೋಂದಣಿಯಾಗಿದೆ');
      return;
    }

    // Get next User ID
    return db.collection('settings').doc('competition').get().then(function(settingsDoc) {
      var nextNum = 1;
      if (settingsDoc.exists) {
        nextNum = settingsDoc.data().nextUserId || 1;
      }
      var userId = 'DS2024' + String(nextNum).padStart(4, '0');
      var hiddenEmail = uidToEmail(userId);

      // Create Firebase Auth account
      return auth.createUserWithEmailAndPassword(hiddenEmail, password).then(function(cred) {
        var uid = cred.user.uid;

        // Save user profile
        return db.collection('users').doc(uid).set({
          userId: userId,
          name: sanitizeInput(name),
          mobile: mobile,
          district: district,
          role: 'contestant',
          status: 'active',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        }).then(function() {
          // Update counter
          var settingsRef = db.collection('settings').doc('competition');
          if (settingsDoc.exists) {
            return settingsRef.update({ nextUserId: firebase.firestore.FieldValue.increment(1) });
          } else {
            return settingsRef.set({
              isOpen: true,
              nextUserId: 2,
              createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
          }
        }).then(function() {
          toggleLoading(false);
          onSuccess(userId);
        });
      });
    });
  }).catch(function(err) {
    toggleLoading(false);
    onError('Error: ' + err.message);
  });
}

// Login with UserID + Password
function loginUser(userId, password, onSuccess, onError) {
  // Rate limiting check
  if (!checkLoginAttempts(5, 15)) {
    onError('Account temporarily locked');
    return;
  }

  toggleLoading(true);
  var hiddenEmail = uidToEmail(userId);

  auth.signInWithEmailAndPassword(hiddenEmail, password).then(function() {
    toggleLoading(false);
    resetLoginAttempts();
    onSuccess();
  }).catch(function(err) {
    toggleLoading(false);
    recordFailedLogin();
    onError('ತಪ್ಪಾದ User ID ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್');
  });
}