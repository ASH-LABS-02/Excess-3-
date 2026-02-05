import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../config/firebase';

export const createTestLoads = async (shipperId) => {
  const testLoads = [
    {
      title: 'Electronics Shipment to Bangalore',
      pickup: 'Mumbai, Maharashtra',
      delivery: 'Bangalore, Karnataka',
      pickupDate: new Date(Date.now() + 24 * 60 * 60 * 1000), // Tomorrow
      deliveryDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
      weight: 1500,
      cargoType: 'electronics',
      budget: 45000,
      sla: 48,
      description: 'Fragile electronics equipment. Handle with care.',
      requirements: 'Temperature controlled transport required',
      shipperId: shipperId,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    {
      title: 'Textile Goods to Chennai',
      pickup: 'Pune, Maharashtra',
      delivery: 'Chennai, Tamil Nadu',
      pickupDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // Day after tomorrow
      deliveryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days from now
      weight: 2500,
      cargoType: 'textiles',
      budget: 35000,
      sla: 72,
      description: 'Cotton textiles for retail distribution.',
      requirements: 'Waterproof covering needed',
      shipperId: shipperId,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    {
      title: 'Food Products to Hyderabad',
      pickup: 'Mumbai, Maharashtra',
      delivery: 'Hyderabad, Telangana',
      pickupDate: new Date(Date.now() + 12 * 60 * 60 * 1000), // 12 hours from now
      deliveryDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // 2 days from now
      weight: 800,
      cargoType: 'food',
      budget: 25000,
      sla: 36,
      description: 'Packaged food items for supermarket chain.',
      requirements: 'Refrigerated transport required',
      shipperId: shipperId,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }
  ];

  try {
    const createdLoads = [];
    for (const load of testLoads) {
      const docRef = await addDoc(collection(db, 'loads'), load);
      createdLoads.push({ id: docRef.id, ...load });
      console.log('Created test load:', docRef.id);
    }

    // Create a delay notification for the first load
    if (createdLoads.length > 0) {
      const delayedLoad = createdLoads[0];
      await addDoc(collection(db, 'delayNotifications'), {
        loadId: delayedLoad.id,
        shipperId: shipperId,
        status: 'pending_approval',
        estimatedDelay: '4',
        submittedAt: serverTimestamp(),
        delayReasons: [
          { reason: 'Check-post Delays', estimatedDelay: '2', probability: 80 },
          { reason: 'Vehicle Breakdown', estimatedDelay: '2', probability: 50 }
        ],
        carrierExplanation: 'Unexpected engine trouble at border checkpost. Mechanic on site.',
        reason: 'Vehicle Breakdown', // Added for dashboard compatibility
        originalDeliveryDate: delayedLoad.deliveryDate.toISOString().split('T')[0],
        newDeliveryDate: new Date(delayedLoad.deliveryDate.getTime() + 48 * 60 * 60 * 1000).toISOString().split('T')[0] // +2 days
      });
      console.log('Created test delay notification for load:', delayedLoad.id);
    }

    return createdLoads;
  } catch (error) {
    console.error('Error creating test loads:', error);
    throw error;
  }
};