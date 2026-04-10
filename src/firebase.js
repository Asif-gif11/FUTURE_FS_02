import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyCegwMRe4iGs6MVXd2cPZT5CZ29EgCg8kQ',
  authDomain: 'clientsys-bcc0a.firebaseapp.com',
  projectId: 'clientsys-bcc0a',
  storageBucket: 'clientsys-bcc0a.firebasestorage.app',
  messagingSenderId: '842418700902',
  appId: '1:842418700902:web:7bc01bc0d53ebd1a6de3a7',
  measurementId: 'G-EXHH7RHH41',
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
