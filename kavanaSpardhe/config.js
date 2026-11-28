// Firebase Configuration - DrushyaSinchana
// Loaded first on every page

var firebaseConfig = {
  apiKey: "AIzaSyA4k19SW6VyiNQtqO41mcE2JO05SdWncJU",
  authDomain: "drushyasinchana-7dd80.firebaseapp.com",
  projectId: "drushyasinchana-7dd80",
  storageBucket: "drushyasinchana-7dd80.firebasestorage.app",
  messagingSenderId: "1067835046050",
  appId: "1:1067835046050:web:31423b7cf955dcdcdf7ffb"
};

// Initialize Firebase (Compat SDK)
firebase.initializeApp(firebaseConfig);
var db = firebase.firestore();
var auth = firebase.auth();

// Helper: Convert UserID to hidden email for Firebase Auth
function uidToEmail(userId) {
  return userId.toLowerCase().trim() + "@drushya.local";
}

// District codes for Judge Code generation
var DISTRICT_CODES = {
  "ಬೆಂಗಳೂರು ನಗರ": "BLR", "ಮೈಸೂರು": "MYS", "ಧಾರವಾಡ": "DHR",
  "ಹಾವೇರಿ": "HAV", "ಬೆಳಗಾವಿ": "BEL", "ಕಲಬುರಗಿ": "KLB",
  "ಬಳ್ಳಾರಿ": "BAL", "ರಾಯಚೂರು": "RYC", "ಗದಗ": "GAD",
  "ಚಿಕ್ಕಮಗಳೂರು": "CKM", "ಶಿವಮೊಗ್ಗ": "SMG", "ತುಮಕೂರು": "TMK",
  "ದಕ್ಷಿಣ ಕನ್ನಡ": "DK", "ಉಡುಪಿ": "UDP", "ಉತ್ತರ ಕನ್ನಡ": "UK",
  "ಕೊಡಗು": "KDG", "ಹಾಸನ": "HAS", "ಚಾಮರಾಜನಗರ": "CHM",
  "ಮಂಡ್ಯ": "MND", "ಚಿತ್ರದುರ್ಗ": "CTD", "ದಾವಣಗೆರೆ": "DVG",
  "ಚಿಕ್ಕಬಳ್ಳಾಪುರ": "CBP", "ಕೋಲಾರ": "KLR", "ಕೊಪ್ಪಳ": "KPL",
  "ಬಾಗಲಕೋಟೆ": "BAG", "ಬೀದರ್": "BID", "ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ": "BGR",
  "ರಾಮನಗರ": "RMN", "ಯಾದಗಿರಿ": "YDG", "ವಿಜಯಪುರ": "VJP", "ವಿಜಯನಗರ": "VJN"
};