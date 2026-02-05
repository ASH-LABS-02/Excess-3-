import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithRedirect,
  getRedirectResult
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const login = async (email, password) => {
    try {
      console.log('Attempting login with:', email);
      const result = await signInWithEmailAndPassword(auth, email, password);
      console.log('Login successful:', result.user.uid);
      await loadUserProfile(result.user.uid);
      return result;
    } catch (error) {
      console.error('Login error details:', {
        code: error.code,
        message: error.message,
        details: error
      });
      
      // Provide user-friendly error messages
      switch (error.code) {
        case 'auth/user-not-found':
          throw new Error('No account found with this email address.');
        case 'auth/wrong-password':
          throw new Error('Incorrect password.');
        case 'auth/invalid-email':
          throw new Error('Invalid email address.');
        case 'auth/user-disabled':
          throw new Error('This account has been disabled.');
        case 'auth/too-many-requests':
          throw new Error('Too many failed attempts. Please try again later.');
        default:
          throw new Error(`Login failed: ${error.message}`);
      }
    }
  };

  const register = async (email, password, userData) => {
    try {
      console.log('Attempting registration with:', email, userData);
      
      // Validate inputs
      if (!email || !password || !userData.name) {
        throw new Error('Email, password, and name are required.');
      }
      
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters long.');
      }
      
      const result = await createUserWithEmailAndPassword(auth, email, password);
      console.log('Registration successful:', result.user.uid);
      
      // Create user profile in Firestore
      const userDoc = {
        uid: result.user.uid,
        email: result.user.email,
        ...userData,
        createdAt: new Date(),
        trustScore: 100,
        isActive: true
      };

      await setDoc(doc(db, 'users', result.user.uid), userDoc);
      console.log('User profile created');
      
      // Create role-specific profile
      if (userData.role === 'carrier') {
        await setDoc(doc(db, 'carriers', result.user.uid), {
          userId: result.user.uid,
          trucks: [],
          serviceRegions: [],
          ratings: 5.0,
          onTimeScore: 100,
          insurance: null,
          createdAt: new Date()
        });
        console.log('Carrier profile created');
      } else if (userData.role === 'shipper') {
        await setDoc(doc(db, 'shippers', result.user.uid), {
          userId: result.user.uid,
          budget: 0,
          slaStrictness: 'medium',
          riskTolerance: 'medium',
          weatherRules: {},
          createdAt: new Date()
        });
        console.log('Shipper profile created');
      }

      await loadUserProfile(result.user.uid);
      return result;
    } catch (error) {
      console.error('Registration error details:', {
        code: error.code,
        message: error.message,
        details: error
      });
      
      // Provide user-friendly error messages
      switch (error.code) {
        case 'auth/email-already-in-use':
          throw new Error('An account with this email already exists.');
        case 'auth/invalid-email':
          throw new Error('Invalid email address.');
        case 'auth/operation-not-allowed':
          throw new Error('Email/password accounts are not enabled. Please contact support.');
        case 'auth/weak-password':
          throw new Error('Password is too weak. Please choose a stronger password.');
        default:
          throw new Error(`Registration failed: ${error.message}`);
      }
    }
  };

  const loginWithGoogle = async (role) => {
    const provider = new GoogleAuthProvider();
    
    // Add custom parameters to avoid popup issues
    provider.setCustomParameters({
      prompt: 'select_account'
    });
    
    try {
      const result = await signInWithPopup(auth, provider);
      
      // Check if user profile exists
      const userDoc = await getDoc(doc(db, 'users', result.user.uid));
      
      if (!userDoc.exists()) {
        // Create new user profile
        const userData = {
          uid: result.user.uid,
          email: result.user.email,
          name: result.user.displayName,
          role: role,
          company: '',
          phone: '',
          createdAt: new Date(),
          trustScore: 100,
          isActive: true
        };

        await setDoc(doc(db, 'users', result.user.uid), userData);
        
        // Create role-specific profile
        if (role === 'carrier') {
          await setDoc(doc(db, 'carriers', result.user.uid), {
            userId: result.user.uid,
            trucks: [],
            serviceRegions: [],
            ratings: 5.0,
            onTimeScore: 100,
            insurance: null,
            createdAt: new Date()
          });
        } else if (role === 'shipper') {
          await setDoc(doc(db, 'shippers', result.user.uid), {
            userId: result.user.uid,
            budget: 0,
            slaStrictness: 'medium',
            riskTolerance: 'medium',
            weatherRules: {},
            createdAt: new Date()
          });
        }
      }

      await loadUserProfile(result.user.uid);
      return result;
    } catch (error) {
      console.error('Google login error:', error);
      
      // Handle specific popup errors
      if (error.code === 'auth/popup-blocked') {
        throw new Error('Popup was blocked. Please allow popups for this site.');
      } else if (error.code === 'auth/popup-closed-by-user') {
        throw new Error('Login was cancelled.');
      } else if (error.code === 'auth/cancelled-popup-request') {
        throw new Error('Another login popup is already open.');
      }
      
      throw error;
    }
  };

  const logout = () => {
    setUserProfile(null);
    return signOut(auth);
  };

  const loadUserProfile = async (uid) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', uid));
      if (userDoc.exists()) {
        setUserProfile(userDoc.data());
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await loadUserProfile(user.uid);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    userProfile,
    login,
    register,
    loginWithGoogle,
    logout,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};