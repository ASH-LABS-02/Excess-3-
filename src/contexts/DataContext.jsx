import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db, functions } from '../config/firebase';
import { useAuth } from './AuthContext';

const DataContext = createContext();

export const useData = () => {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};

export const DataProvider = ({ children }) => {
  const { currentUser, userProfile } = useAuth();
  const [loads, setLoads] = useState([]);
  const [negotiations, setNegotiations] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(false);

  // Cloud Functions with Fallback Wrapper
  // REVISION: Defaulting to local fallback to prevent credit usage and network errors for user demo
  const wrapCloudFunction = (funcName, fallbackLogic) => {
    // const cloudFunc = httpsCallable(functions, funcName);
    return async (data) => {
      // Direct local fallback mode
      console.log(`[Offline Mode] Simulating cloud function: ${funcName}`);

      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 800));

      return { data: fallbackLogic(data) };

      /* 
      // Original Logic (Disabled for Credit Saving)
      try {
        console.log(`Calling cloud function: ${funcName}`);
        return await cloudFunc(data);
      } catch (error) {
        console.warn(`Cloud function ${funcName} failed:`, error);
        if (error.code === 'unavailable' || error.code === 'internal' || error.message.includes('Failed to fetch') || error.message.includes('CONNECTION_REFUSED')) {
          console.log(`Using local fallback for ${funcName}`);
          return { data: fallbackLogic(data) };
        }
        throw error;
      }
      */
    };
  };

  const negotiateWithAI = wrapCloudFunction('negotiateWithAI', (data) => ({
    reply: "I'm currently offline but I've noted your message. Please proceed with the standard offer form."
  }));

  const generateContract = wrapCloudFunction('generateContract', (data) => ({
    clauses: {
      "Payment Terms": "Standard 30 days",
      "Liability": "Carrier responsible for goods in transit"
    },
    penaltyRules: "500 per day delay",
    sla: data.terms.sla || 24
  }));

  const analyzeRisk = wrapCloudFunction('analyzeRisk', (data) => ({
    riskScore: 0.25,
    level: 'low',
    recommendations: [
      "Standard cargo insurance recommended",
      "Verify driver credentials before pickup",
      "Monitor weather conditions on route"
    ]
  }));

  const checkWeather = wrapCloudFunction('checkWeather', (data) => ({
    condition: 'Sunny',
    temperature: 28,
    alert: null
  }));

  const analyzeRouteWithWeather = wrapCloudFunction('analyzeRouteWithWeather', (data) => ({
    success: true,
    analysis: {
      carrierInsights: {
        profitabilityScore: 75,
        suitabilityScore: 80,
        recommendation: 'accept',
        reasoning: 'Offline mode - based on typical market rates'
      },
      routeAnalysis: {
        suggestedRoutes: [{ name: 'NH44', distance: '350km' }],
        bestRoute: 'NH44',
        alternativeRoutes: []
      },
      riskAssessment: {
        overallRisk: 30,
        top3Risks: ['Minor Traffic', 'Weather Variability']
      },
      delayPrediction: {
        likelyDelays: [],
        recommendedBufferTime: '2 hours'
      },
      recommendations: {
        pricing: 'Standard market rate',
        slaAdjustment: 'No adjustment needed',
        specialConditions: []
      }
    },
    weatherData: { temp: 30, condition: 'Clear' }
  }));

  const submitDelayNotification = wrapCloudFunction('submitDelayNotification', (data) => ({
    success: true,
    notificationId: 'offline_' + Date.now(),
    message: 'Delay notification submitted successfully (Offline Mode)',
    // Fix: Use simple ISO string instead of serverTimestamp for client-side local response
    timestamp: new Date().toISOString()
  }));

  const respondToDelayNotification = wrapCloudFunction('respondToDelayNotification', (data) => ({
    success: true,
    approved: data.approved,
    message: 'Response recorded (Offline Mode)',
    timestamp: new Date().toISOString()
  }));

  // Create new load
  const createLoad = async (loadData) => {
    try {
      setLoading(true);
      const docRef = await addDoc(collection(db, 'loads'), {
        ...loadData,
        shipperId: currentUser.uid,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      return docRef.id;
    } catch (error) {
      console.error('Error creating load:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Start negotiation
  const startNegotiation = async (loadId, shipperId) => {
    try {
      setLoading(true);
      console.log('Creating negotiation:', { loadId, shipperId, carrierId: currentUser.uid });

      const negotiationData = {
        loadId,
        shipperId,
        carrierId: currentUser.uid,
        status: 'active',
        messages: {},
        offers: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'negotiations'), negotiationData);
      console.log('Negotiation created with ID:', docRef.id);

      // Add initial system message
      const initialMessage = {
        message: `Negotiation started between carrier and shipper for this load. AI assistant is ready to help with terms and pricing.`,
        sender: 'system',
        senderRole: 'system',
        timestamp: serverTimestamp(),
        isAI: true
      };

      await updateDoc(doc(db, 'negotiations', docRef.id), {
        [`messages.${Date.now()}`]: initialMessage
      });

      return docRef.id;
    } catch (error) {
      console.error('Error starting negotiation:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Send message in negotiation
  const sendMessage = async (negotiationId, message, isOffer = false) => {
    try {
      const messageData = {
        negotiationId,
        message,
        isOffer,
        sender: currentUser.uid,
        senderRole: userProfile.role,
        timestamp: serverTimestamp()
      };

      // Add message to negotiation
      const negotiationRef = doc(db, 'negotiations', negotiationId);
      await updateDoc(negotiationRef, {
        [`messages.${Date.now()}`]: messageData,
        updatedAt: serverTimestamp()
      });

      // Trigger AI response if needed
      if (userProfile.role === 'shipper') {
        const result = await negotiateWithAI({
          negotiationId,
          message,
          context: 'carrier_response'
        });
        console.log('AI Response:', result.data);
      }

    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
  };

  // Generate smart contract
  const createContract = async (negotiationId, terms) => {
    try {
      setLoading(true);
      const result = await generateContract({
        negotiationId,
        terms
      });

      const contractData = {
        negotiationId,
        terms,
        clauses: result.data.clauses,
        penaltyRules: result.data.penaltyRules,
        sla: result.data.sla,
        status: 'draft',
        createdAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'contracts'), contractData);
      return docRef.id;
    } catch (error) {
      console.error('Error creating contract:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Real-time listeners
  useEffect(() => {
    if (!currentUser) return;

    const unsubscribes = [];

    // Listen to loads
    const loadsQuery = userProfile?.role === 'shipper'
      ? query(collection(db, 'loads'), where('shipperId', '==', currentUser.uid), orderBy('createdAt', 'desc'))
      : query(collection(db, 'loads'), where('status', '==', 'open'), orderBy('createdAt', 'desc'));

    const unsubscribeLoads = onSnapshot(loadsQuery, (snapshot) => {
      const loadsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setLoads(loadsData);
    });
    unsubscribes.push(unsubscribeLoads);

    // Listen to negotiations
    const negotiationsQuery = query(
      collection(db, 'negotiations'),
      where(userProfile?.role === 'shipper' ? 'shipperId' : 'carrierId', '==', currentUser.uid),
      orderBy('updatedAt', 'desc')
    );

    const unsubscribeNegotiations = onSnapshot(negotiationsQuery, (snapshot) => {
      const negotiationsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setNegotiations(negotiationsData);
    });
    unsubscribes.push(unsubscribeNegotiations);

    // Listen to contracts
    const contractsQuery = query(
      collection(db, 'contracts'),
      where(userProfile?.role === 'shipper' ? 'shipperId' : 'carrierId', '==', currentUser.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeContracts = onSnapshot(contractsQuery, (snapshot) => {
      const contractsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setContracts(contractsData);
    });
    unsubscribes.push(unsubscribeContracts);

    return () => {
      unsubscribes.forEach(unsubscribe => unsubscribe());
    };
  }, [currentUser, userProfile]);

  const value = {
    loads,
    negotiations,
    contracts,
    shipments,
    loading,
    createLoad,
    startNegotiation,
    sendMessage,
    createContract,
    negotiateWithAI,
    generateContract,
    analyzeRisk,
    checkWeather,
    analyzeRouteWithWeather,
    submitDelayNotification,
    respondToDelayNotification
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
};