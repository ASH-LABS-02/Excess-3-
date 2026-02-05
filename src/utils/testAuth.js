// Temporary test authentication utility
import { auth, db } from '../config/firebase';
import { signInAnonymously } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

export const createTestUser = async () => {
  try {
    console.log('Creating test user...');
    
    // Create anonymous user for testing
    const result = await signInAnonymously(auth);
    console.log('Anonymous user created:', result.user.uid);
    
    // Create test user profile
    const testUserData = {
      uid: result.user.uid,
      email: 'test@example.com',
      name: 'Test Shipper',
      role: 'shipper',
      company: 'Test Company',
      phone: '+91 9876543210',
      createdAt: new Date(),
      trustScore: 100,
      isActive: true
    };
    
    await setDoc(doc(db, 'users', result.user.uid), testUserData);
    console.log('Test user profile created');
    
    // Create shipper profile
    await setDoc(doc(db, 'shippers', result.user.uid), {
      userId: result.user.uid,
      budget: 100000,
      slaStrictness: 'medium',
      riskTolerance: 'medium',
      weatherRules: {},
      createdAt: new Date()
    });
    
    console.log('Test shipper profile created');
    return result.user;
  } catch (error) {
    console.error('Error creating test user:', error);
    throw error;
  }
};