import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from '../config/firebase';
import { doc, setDoc, query, collection, where, onSnapshot } from 'firebase/firestore';
import { createTestLoads } from '../utils/createTestLoads';
import { runCompleteTestWorkflow } from '../utils/testWorkflow';
import {
  Plus,
  Package,
  MessageSquare,
  FileText,
  TrendingUp,
  MapPin,
  Clock,
  DollarSign,
  User,
  LogIn,
  Database,
  PlayCircle,
  Brain,
  AlertTriangle
} from 'lucide-react';

import AIChatLoadCreator from '../components/AIChatLoadCreator';
import LoadCard from '../components/LoadCard';
import CreateLoadModal from '../components/CreateLoadModal';

const ShipperDashboard = () => {
  const { userProfile, currentUser } = useAuth();
  const { loads, negotiations, contracts, createLoad } = useData();

  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [isCreateLoadModalOpen, setIsCreateLoadModalOpen] = useState(false);
  const [initialLoadData, setInitialLoadData] = useState(null);

  // Debug authentication status
  console.log('Authentication Debug:', {
    currentUser: currentUser,
    userProfile: userProfile,
    isAuthenticated: !!currentUser,
    userRole: userProfile?.role
  });

  const handleQuickLogin = async () => {
    try {
      console.log('Creating anonymous user...');

      // Sign in anonymously
      const result = await signInAnonymously(auth);
      console.log('Anonymous user created:', result.user.uid);

      // Create user profile
      const userData = {
        uid: result.user.uid,
        email: 'anonymous@example.com',
        name: 'Test Shipper',
        role: 'shipper',
        company: 'Test Company',
        phone: '+91 9876543210',
        createdAt: new Date(),
        trustScore: 100,
        isActive: true
      };

      await setDoc(doc(db, 'users', result.user.uid), userData);
      console.log('User profile created');

      // Create shipper profile
      await setDoc(doc(db, 'shippers', result.user.uid), {
        userId: result.user.uid,
        budget: 100000,
        slaStrictness: 'medium',
        riskTolerance: 'medium',
        weatherRules: {},
        createdAt: new Date()
      });

      console.log('Shipper profile created');
      alert('Successfully logged in as test user!');

    } catch (error) {
      console.error('Quick login failed:', error);
      alert(`Login failed: ${error.message}`);
    }
  };

  const handleAICompletion = (data) => {
    setIsAIChatOpen(false);
    setInitialLoadData(data);
    setIsCreateLoadModalOpen(true);
  };

  const handleCreateLoad = async (loadData) => {
    try {
      await createLoad(loadData);
      setIsCreateLoadModalOpen(false);
      setInitialLoadData(null);
      alert('Load posted successfully!');
    } catch (error) {
      console.error("Error creating load", error);
      alert(error.message);
    }
  };

  const handleCreateTestLoads = async () => {
    if (!currentUser) {
      alert('Please log in first!');
      return;
    }

    try {
      console.log('Creating test loads...');
      const testLoads = await createTestLoads(currentUser.uid);
      console.log('Test loads created:', testLoads);
      alert(`Successfully created ${testLoads.length} test loads! Check the carrier dashboard to see them.`);
    } catch (error) {
      console.error('Error creating test loads:', error);
      alert(`Failed to create test loads: ${error.message}`);
    }
  };

  const handleRunCompleteWorkflow = async () => {
    try {
      console.log('Running complete test workflow...');
      const result = await runCompleteTestWorkflow();
      console.log('Workflow completed:', result);
      alert(`Complete workflow created! 
      
✅ Created:
• Shipper and Carrier users
• Test load
• Negotiation with sample messages  
• Draft contract

Check the negotiation and contracts pages to see the results!`);
    } catch (error) {
      console.error('Error running workflow:', error);
      alert(`Failed to run workflow: ${error.message}`);
    }
  };

  const stats = [
    {
      name: 'Active Loads',
      value: loads.filter(load => load.status === 'open').length,
      icon: Package,
      color: 'bg-blue-500'
    },
    {
      name: 'Negotiations',
      value: negotiations.filter(neg => neg.status === 'active').length,
      icon: MessageSquare,
      color: 'bg-green-500'
    },
    {
      name: 'Contracts',
      value: contracts.length,
      icon: FileText,
      color: 'bg-purple-500'
    },
    {
      name: 'Total Savings',
      value: '₹2.4L',
      icon: TrendingUp,
      color: 'bg-yellow-500'
    }
  ];

  const recentLoads = loads.slice(0, 5);

  const [delayNotifications, setDelayNotifications] = useState([]);

  // Fetch real delay notifications
  useEffect(() => {
    if (!currentUser) return;

    // Listen for pending notifications for this shipper
    const q = query(
      collection(db, 'delayNotifications'),
      where('shipperId', '==', currentUser.uid),
      where('status', '==', 'pending_approval')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifications = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setDelayNotifications(notifications);
    });

    return () => unsubscribe();
  }, [currentUser]);

  const getNotificationForLoad = (loadId) => {
    return delayNotifications.find(n => n.loadId === loadId);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1 className="text-3xl font-bold text-gray-900">
            Welcome back, {userProfile?.name || 'User'}
          </h1>
          <p className="text-gray-600 mt-2">
            Manage your shipments and track negotiations
          </p>

          {/* Authentication Status */}
          {!currentUser ? (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-red-800 mb-1">🔒 Not Authenticated</h3>
                  <p className="text-sm text-red-700">
                    You need to log in to create loads and access features.
                  </p>
                </div>
                <button
                  onClick={handleQuickLogin}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded flex items-center"
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  Quick Login
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <User className="h-5 w-5 text-green-600 mr-2" />
                  <div>
                    <h3 className="font-medium text-green-800">✅ Authenticated</h3>
                    <p className="text-sm text-green-700">
                      Logged in as: {userProfile?.name || currentUser.email || 'Anonymous User'}
                      ({userProfile?.role || 'No role'})
                    </p>
                  </div>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={handleCreateTestLoads}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm flex items-center"
                  >
                    <Database className="h-4 w-4 mr-1" />
                    Create Test Loads
                  </button>
                  <button
                    onClick={handleRunCompleteWorkflow}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded text-sm flex items-center"
                  >
                    <PlayCircle className="h-4 w-4 mr-1" />
                    Full Demo
                  </button>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Delay / Emergency Alerts */}
      <AnimatePresence>
        {delayNotifications.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-8 bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg shadow-sm"
          >
            <div className="flex items-start">
              <AlertTriangle className="h-6 w-6 text-red-600 mr-3 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h3 className="text-lg font-bold text-red-800 flex items-center">
                  Action Required: {delayNotifications.length} Delay Request{delayNotifications.length > 1 ? 's' : ''}
                  <span className="ml-2 px-2 py-0.5 text-xs bg-red-200 text-red-800 rounded-full animate-pulse">URGENT</span>
                </h3>
                <div className="mt-2 space-y-2">
                  {delayNotifications.map(notification => (
                    <div key={notification.id} className="bg-white p-3 rounded border border-red-100 flex justify-between items-center">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          Load #{notification.loadId.slice(0, 6)}: {notification.reason}
                        </p>
                        <p className="text-xs text-gray-500">
                          Requested Delay: {notification.newDeliveryDate} (Original: {notification.originalDeliveryDate})
                        </p>
                      </div>
                      <button
                        className="px-3 py-1 bg-red-600 text-white text-sm font-medium rounded hover:bg-red-700 transition-colors"
                        onClick={() => {/* Scroll to load or open modal - for now finding the load */ }}
                      >
                        Review
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            className="card p-6"
          >
            <div className="flex items-center">
              <div className={`${stat.color} p-3 rounded-lg`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">{stat.name}</p>
                <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="mb-8"
      >
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="flex flex-wrap gap-4">
            <button
              onClick={() => setIsAIChatOpen(true)}
              className="btn-primary flex items-center"
            >
              <Plus className="h-4 w-4 mr-2" />
              Post New Load
            </button>

            <Link to="/negotiations" className="btn-secondary flex items-center">
              <MessageSquare className="h-4 w-4 mr-2" />
              View Negotiations
            </Link>
            <button className="btn-secondary flex items-center">
              <FileText className="h-4 w-4 mr-2" />
              Manage Contracts
            </button>
          </div>
        </div>
      </motion.div>

      {/* Recent Loads */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.5 }}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Recent Loads</h2>
          <button className="text-primary-600 hover:text-primary-700 font-medium">
            View All
          </button>
        </div>

        {recentLoads.length > 0 ? (
          <div className="space-y-4">
            {recentLoads.map((load) => (
              <LoadCard
                key={load.id}
                load={load}
                delayNotification={getNotificationForLoad(load.id)}
              />
            ))}
          </div>
        ) : (
          <div className="card p-8 text-center">
            <Package className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No loads yet</h3>
            <p className="text-gray-600 mb-4">
              Start by posting your first load to connect with carriers
            </p>
            <button
              onClick={() => setIsAIChatOpen(true)}
              className="btn-primary"
            >
              Post Your First Load
            </button>
          </div>
        )}
      </motion.div>

      {/* AI Insights */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.6 }}
        className="mt-8"
      >
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">AI Insights</h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-medium text-blue-900 mb-2">Market Trends</h3>
              <p className="text-blue-700 text-sm">
                Freight rates are 12% lower this week. Good time to negotiate better deals.
              </p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <h3 className="font-medium text-green-900 mb-2">Weather Alert</h3>
              <p className="text-green-700 text-sm">
                Clear weather expected for next 7 days. Ideal for time-sensitive shipments.
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Create Load Modal */}
      {/* Modals */}


      <AIChatLoadCreator
        isOpen={isAIChatOpen}
        onClose={() => setIsAIChatOpen(false)}
        onCreateLoad={handleCreateLoad}
      />

      <CreateLoadModal
        isOpen={isCreateLoadModalOpen}
        onClose={() => setIsCreateLoadModalOpen(false)}
        initialData={initialLoadData}
      />
    </div>
  );
};

export default ShipperDashboard;