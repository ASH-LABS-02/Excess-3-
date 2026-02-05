// Simple test script to verify AI functions are working
import { initializeApp } from 'firebase/app';
import { getFunctions, httpsCallable, connectFunctionsEmulator } from 'firebase/functions';

const firebaseConfig = {
  apiKey: "AIzaSyB-U4riyXXwRLJv1UyyxEMuIFBmxKdzHic",
  authDomain: "logistics-marketplace-a9f5c.firebaseapp.com",
  projectId: "logistics-marketplace-a9f5c",
  storageBucket: "logistics-marketplace-a9f5c.firebasestorage.app",
  messagingSenderId: "669543793652",
  appId: "1:669543793652:web:a3e69608dd850104be6fa1",
  measurementId: "G-P4XP6HVPY5"
};

const app = initializeApp(firebaseConfig);
const functions = getFunctions(app);

// Connect to local emulator
connectFunctionsEmulator(functions, 'localhost', 5001);

// Test function
const testAI = async () => {
  try {
    console.log('Testing AI functions...');
    
    const generateCarrierSuggestions = httpsCallable(functions, 'generateCarrierSuggestions');
    
    const result = await generateCarrierSuggestions({
      carrierProfile: {
        company: 'Test Carrier',
        serviceRegions: ['Maharashtra', 'Karnataka'],
        trucks: ['MH 12 AB 1234'],
        ratings: 4.5,
        onTimeScore: 95
      },
      availableLoads: [
        {
          id: 'test-load-1',
          pickup: 'Mumbai, Maharashtra',
          delivery: 'Bangalore, Karnataka',
          cargoType: 'electronics',
          weight: 1000,
          budget: 50000,
          sla: 48,
          requirements: 'Standard'
        }
      ],
      requestType: 'load_recommendations'
    });
    
    console.log('AI Response:', result.data);
  } catch (error) {
    console.error('Test failed:', error);
  }
};

testAI();