import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { app } from './firebaseClient';

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
