// Complete test workflow for negotiation and contracts
import { signInAnonymously } from 'firebase/auth';
import { collection, addDoc, doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../config/firebase';

export const runCompleteTestWorkflow = async () => {
  try {
    console.log('🚀 Starting complete test workflow...');

    // Step 1: Create Shipper User
    console.log('1️⃣ Creating shipper user...');
    const shipperResult = await signInAnonymously(auth);
    const shipperId = shipperResult.user.uid;

    await setDoc(doc(db, 'users', shipperId), {
      uid: shipperId,
      email: 'shipper@test.com',
      name: 'Test Shipper',
      role: 'shipper',
      company: 'Logistics Corp',
      phone: '+91 9876543210',
      createdAt: new Date(),
      trustScore: 95,
      isActive: true
    });

    await setDoc(doc(db, 'shippers', shipperId), {
      userId: shipperId,
      budget: 200000,
      slaStrictness: 'medium',
      riskTolerance: 'medium',
      weatherRules: {},
      createdAt: new Date()
    });

    // Step 2: Create Test Load
    console.log('2️⃣ Creating test load...');
    const loadData = {
      title: 'Urgent Electronics Shipment',
      pickup: 'Mumbai, Maharashtra',
      delivery: 'Bangalore, Karnataka',
      pickupDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      deliveryDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      weight: 1200,
      cargoType: 'electronics',
      budget: 50000,
      sla: 48,
      description: 'High-value electronics requiring careful handling.',
      requirements: 'Temperature controlled, GPS tracking required',
      shipperId: shipperId,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const loadRef = await addDoc(collection(db, 'loads'), loadData);
    const loadId = loadRef.id;

    // Step 3: Create Carrier User (simulate different session)
    console.log('3️⃣ Creating carrier user...');
    const carrierResult = await signInAnonymously(auth);
    const carrierId = carrierResult.user.uid;

    await setDoc(doc(db, 'users', carrierId), {
      uid: carrierId,
      email: 'carrier@test.com',
      name: 'Test Carrier',
      role: 'carrier',
      company: 'Fast Transport Ltd',
      phone: '+91 9876543211',
      createdAt: new Date(),
      trustScore: 88,
      isActive: true
    });

    await setDoc(doc(db, 'carriers', carrierId), {
      userId: carrierId,
      trucks: ['MH 12 AB 1234'],
      serviceRegions: ['Maharashtra', 'Karnataka'],
      ratings: 4.7,
      onTimeScore: 94,
      insurance: 'Valid till 2025',
      createdAt: new Date()
    });

    // Step 4: Start Negotiation
    console.log('4️⃣ Starting negotiation...');
    const negotiationData = {
      loadId: loadId,
      shipperId: shipperId,
      carrierId: carrierId,
      status: 'active',
      messages: {
        [Date.now()]: {
          message: 'Hello! I\'m interested in this load. Can we discuss the terms?',
          sender: carrierId,
          senderRole: 'carrier',
          timestamp: serverTimestamp(),
          isOffer: false,
          isAI: false
        }
      },
      offers: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const negotiationRef = await addDoc(collection(db, 'negotiations'), negotiationData);
    const negotiationId = negotiationRef.id;

    // Step 5: Add Sample Messages
    console.log('5️⃣ Adding sample negotiation messages...');
    const sampleMessages = [
      {
        message: 'I can offer ₹45,000 for this shipment with 48-hour delivery.',
        sender: carrierId,
        senderRole: 'carrier',
        isOffer: true,
        isAI: false
      },
      {
        message: 'Thank you for the offer. The rate looks good, but can we reduce the SLA to 36 hours?',
        sender: shipperId,
        senderRole: 'shipper',
        isOffer: false,
        isAI: false
      },
      {
        message: 'I can do 40 hours with ₹500 per hour penalty for delays. Final offer: ₹47,000.',
        sender: carrierId,
        senderRole: 'carrier',
        isOffer: true,
        isAI: false
      }
    ];

    for (let i = 0; i < sampleMessages.length; i++) {
      const message = sampleMessages[i];
      await new Promise(resolve => setTimeout(resolve, 1000)); // Small delay
      
      const messageData = {
        ...message,
        timestamp: serverTimestamp()
      };

      await updateDoc(doc(db, 'negotiations', negotiationId), {
        [`messages.${Date.now() + i}`]: messageData,
        updatedAt: serverTimestamp()
      });
    }

    // Step 6: Create Contract
    console.log('6️⃣ Creating contract...');
    const contractData = {
      negotiationId: negotiationId,
      loadId: loadId,
      shipperId: shipperId,
      carrierId: carrierId,
      terms: {
        rate: 47000,
        sla: 40,
        penalty: 500
      },
      status: 'draft',
      clauses: {
        general: 'This logistics service agreement is between Test Shipper and Test Carrier for electronics transportation.',
        rate: 'The agreed transportation rate is ₹47,000 for the complete shipment of 1200kg.',
        sla: 'Delivery must be completed within 40 hours from pickup time.',
        penalty: 'Late delivery penalty is ₹500 per hour of delay beyond the agreed SLA.',
        cargo: 'Cargo type: electronics. Special requirements: Temperature controlled, GPS tracking required.',
        insurance: 'Carrier maintains comprehensive cargo insurance.',
        weather: 'Weather-related delays exceeding 2 hours will be considered for SLA extension.'
      },
      penaltyRules: {
        delayPenalty: 500,
        maxPenalty: 4700,
        gracePeriod: 1,
        weatherException: true,
        forceMajeure: true
      },
      sla: 40,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    const contractRef = await addDoc(collection(db, 'contracts'), contractData);

    console.log('✅ Test workflow completed successfully!');
    console.log('📊 Created:');
    console.log(`   - Shipper: ${shipperId}`);
    console.log(`   - Carrier: ${carrierId}`);
    console.log(`   - Load: ${loadId}`);
    console.log(`   - Negotiation: ${negotiationId}`);
    console.log(`   - Contract: ${contractRef.id}`);

    return {
      shipperId,
      carrierId,
      loadId,
      negotiationId,
      contractId: contractRef.id
    };

  } catch (error) {
    console.error('❌ Test workflow failed:', error);
    throw error;
  }
};