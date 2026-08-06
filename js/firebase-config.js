// ============================================================
// BASE GG — Configuração central do Firebase
// Troque os valores abaixo pelas credenciais do SEU projeto Firebase.
// Console: https://console.firebase.google.com/
// Ative: Authentication (Email/Senha) + Firestore Database (modo produção)
// Plano Spark (gratuito) é suficiente — não usamos Storage.
// ============================================================

const firebaseConfig = {
  apiKey: "AIzaSyCDkqie8rM-H-6_FF2-7RMT05-wyGogjTk",
  authDomain: "base-d6e7e.firebaseapp.com",
  projectId: "base-d6e7e",
  storageBucket: "base-d6e7e.firebasestorage.app",
  messagingSenderId: "734558122182",
  appId: "1:734558122182:web:b53d3f0eed457a246967c7"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Nome do app (usado em textos e título)
const APP_NAME = "BASE GG";
