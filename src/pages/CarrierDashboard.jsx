import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { signInAnonymously } from 'firebase/auth';
import { auth, db } from '../config/firebase';
import { doc, setDoc, query, collection, where, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import aiService from '../services/aiService';
import {
  Search,
  Truck,
  MessageSquare,
  FileText,
  Star,
  MapPin,
  Clock,
  DollarSign,
  Filter,
  User,
  LogIn,
  Brain,
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Lightbulb
} from 'lucide-react';
import LoadCard from '../components/LoadCard';
import LoadAnalysisModal from '../components/LoadAnalysisModal';

const CarrierDashboard = () => {
  const { userProfile, currentUser } = useAuth();
  const { loads, negotiations, contracts } = useData();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLocation, setFilterLocation] = useState('');
  const [aiSuggestions, setAiSuggestions] = useState(null);
  const [loadingAI, setLoadingAI] = useState(false);
  const [selectedLoadAnalysis, setSelectedLoadAnalysis] = useState({});
  const [analysisModalOpen, setAnalysisModalOpen] = useState(false);
  const [selectedLoadForAnalysis, setSelectedLoadForAnalysis] = useState(null);

  const availableLoads = loads.filter(load =>
    load.status === 'open' &&
    (searchTerm === '' ||
      (load.pickup || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (load.delivery || '').toLowerCase().includes(searchTerm.toLowerCase())) &&
    (filterLocation === '' ||
      (load.pickup || '').toLowerCase().includes(filterLocation.toLowerCase()))
  );

  // Debug authentication status
  console.log('Carrier Dashboard Debug:', {
    currentUser: currentUser,
    userProfile: userProfile,
    isAuthenticated: !!currentUser,
    userRole: userProfile?.role,
    totalLoads: loads.length,
    loads: loads
  });

  // Get AI suggestions when user is authenticated and loads are available
  useEffect(() => {
    if (currentUser && userProfile && loads.length > 0 && !aiSuggestions) {
      getAISuggestions();
    }
  }, [currentUser, userProfile, loads]);

  const getAISuggestions = async () => {
    try {
      setLoadingAI(true);
      console.log('Getting AI suggestions...');

      const carrierProfile = {
        ...userProfile,
        trucks: userProfile.trucks || ['Default Truck'],
        serviceRegions: userProfile.serviceRegions || ['Maharashtra', 'Karnataka'],
        ratings: userProfile.ratings || 4.5,
        onTimeScore: userProfile.onTimeScore || 95
      };

      const suggestions = await aiService.getCarrierSuggestions(carrierProfile, availableLoads);
      setAiSuggestions(suggestions);
      console.log('AI suggestions received:', suggestions);
    } catch (error) {
      console.error('Error getting AI suggestions:', error);
    } finally {
      setLoadingAI(false);
    }
  };

  const [emergencyAlert, setEmergencyAlert] = useState(null);

  // Listen for Emergency Delay Updates
  useEffect(() => {
    if (!currentUser) return;

    // FOR DEMO: Fetch all approved/rejected notifications (since test data might lack carrierId)
    // In production, you would keep the carrierId filter
    const q = query(
      collection(db, 'delayNotifications'),
      where('status', 'in', ['approved', 'rejected'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'modified' || change.type === 'added') {
          const data = change.doc.data();

          // Filter client-side for "My Data" OR "Test Data" (missing carrierId)
          if (data.carrierId && data.carrierId !== currentUser.uid) return;

          // Show alert if update happened recently (last 60 mins for demo)
          const updateTime = data.shipperResponseAt?.toDate();
          if (updateTime && (new Date() - updateTime) < 60 * 60 * 1000) {
            setEmergencyAlert({ id: change.doc.id, ...data });
          }
        }
      });
    });

    return () => unsubscribe();
  }, [currentUser]);

  const analyzeLoadProfitability = async (load) => {
    try {
      setLoadingAI(true);
      console.log('Analyzing load profitability:', load.id);

      const carrierProfile = {
        ...userProfile,
        trucks: userProfile.trucks || ['Default Truck'],
        serviceRegions: userProfile.serviceRegions || ['Maharashtra', 'Karnataka']
      };

      const analysis = await aiService.analyzeLoadProfitability(load, carrierProfile);
      setSelectedLoadAnalysis({
        ...selectedLoadAnalysis,
        [load.id]: analysis
      });

      // Open analysis modal
      setSelectedLoadForAnalysis(load);
      setAnalysisModalOpen(true);

      console.log('Load analysis received:', analysis);
    } catch (error) {
      console.error('Error analyzing load:', error);
    } finally {
      setLoadingAI(false);
    }
  };

  const handleProceedToContract = async () => {
    if (!emergencyAlert) return;

    try {
      // Create a new contract amendment
      const amendmentData = {
        type: 'amendment',
        loadId: emergencyAlert.loadId,
        carrierId: currentUser.uid,
        shipperId: emergencyAlert.shipperId,
        status: 'draft',
        delayNotificationId: emergencyAlert.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        clauses: {
          general: `Amendment to SLA due to approved delay. New estimated delivery: ${new Date(Date.now() + 48 * 60 * 60 * 1000).toLocaleDateString()}`,
          delayReason: emergencyAlert.carrierExplanation
        },
        terms: {
          rate: 45000, // Should come from original contract/load
          sla: 48 + parseInt(emergencyAlert.estimatedDelay || 0),
          penalty: 0 // Waived due to approval
        }
      };

      await addDoc(collection(db, 'contracts'), amendmentData);
      setEmergencyAlert(null);
      window.location.href = `/contracts`;
    } catch (error) {
      console.error('Error creating contract:', error);
      alert('Failed to generate contract: ' + error.message);
    }
  };

  if (emergencyAlert) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75 p-4">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-white rounded-xl max-w-lg w-full p-6 border-l-8 border-red-600 shadow-2xl"
        >
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center text-red-600">
              <AlertTriangle className="h-8 w-8 mr-3 animate-bounce" />
              <h2 className="text-2xl font-bold">EMERGENCY UPDATE</h2>
            </div>
            <button onClick={() => setEmergencyAlert(null)} className="text-gray-400 hover:text-gray-600">×</button>
          </div>

          <div className="bg-red-50 p-4 rounded-lg mb-6 border border-red-100">
            <h3 className="font-bold text-lg text-gray-900 mb-2">
              Delay Request {emergencyAlert.status.toUpperCase()}
            </h3>
            <p className="text-gray-700 mb-4">
              Shipper has reviewed your delay request. Please initiate emergency protocol immediately.
            </p>
            {emergencyAlert.shipperComments && (
              <div className="bg-white p-3 rounded border border-gray-200 text-sm italic text-gray-600">
                "{emergencyAlert.shipperComments}"
              </div>
            )}
          </div>

          <div className="flex space-x-3">
            <button
              onClick={handleProceedToContract}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-4 rounded-lg shadow-md hover:shadow-lg transition-all flex items-center justify-center"
            >
              <FileText className="h-5 w-5 mr-2" />
              PROCEED TO CONTRACT
            </button>
            <button
              onClick={() => setEmergencyAlert(null)}
              className="flex-1 bg-white border-2 border-gray-300 text-gray-700 font-semibold py-3 px-4 rounded-lg hover:bg-gray-50"
            >
              Dismiss
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const handleQuickLogin = async () => {
    try {
      console.log('Creating anonymous carrier user...');

      // Sign in anonymously
      const result = await signInAnonymously(auth);
      console.log('Anonymous user created:', result.user.uid);

      // Create user profile
      const userData = {
        uid: result.user.uid,
        email: 'carrier@example.com',
        name: 'Test Carrier',
        role: 'carrier',
        company: 'Fast Transport Ltd',
        phone: '+91 9876543210',
        createdAt: new Date(),
        trustScore: 88,
        isActive: true
      };

      await setDoc(doc(db, 'users', result.user.uid), userData);
      console.log('Carrier user profile created');

      // Create carrier profile
      await setDoc(doc(db, 'carriers', result.user.uid), {
        userId: result.user.uid,
        trucks: ['MH 12 AB 1234', 'MH 12 CD 5678'],
        serviceRegions: ['Maharashtra', 'Karnataka', 'Tamil Nadu'],
        ratings: 4.8,
        onTimeScore: 96,
        insurance: 'Valid till 2025',
        createdAt: new Date()
      });

      console.log('Carrier profile created');
      alert('Successfully logged in as test carrier!');

    } catch (error) {
      console.error('Quick login failed:', error);
      alert(`Login failed: ${error.message}`);
    }
  };

  const stats = [
    {
      name: 'Available Loads',
      value: loads.filter(load => load.status === 'open').length,
      icon: Truck,
      color: 'bg-blue-500'
    },
    {
      name: 'Active Negotiations',
      value: negotiations.filter(neg => neg.status === 'active').length,
      icon: MessageSquare,
      color: 'bg-green-500'
    },
    {
      name: 'Completed Jobs',
      value: contracts.filter(contract => contract.status === 'completed').length,
      icon: FileText,
      color: 'bg-purple-500'
    },
    {
      name: 'Rating',
      value: '4.8',
      icon: Star,
      color: 'bg-yellow-500'
    }
  ];



  const recommendedLoads = availableLoads.slice(0, 3);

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
            Welcome back, {userProfile?.name || 'Carrier'}
          </h1>
          <p className="text-gray-600 mt-2">
            Find loads and manage your fleet operations
          </p>

          {/* Authentication Status */}
          {!currentUser ? (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-red-800 mb-1">🔒 Not Authenticated</h3>
                  <p className="text-sm text-red-700">
                    You need to log in to view available loads and access features.
                  </p>
                </div>
                <button
                  onClick={handleQuickLogin}
                  className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded flex items-center"
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  Login as Carrier
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <User className="h-5 w-5 text-green-600 mr-2" />
                  <div>
                    <h3 className="font-medium text-green-800">✅ Authenticated as Carrier</h3>
                    <p className="text-sm text-green-700">
                      {userProfile?.name || 'Anonymous Carrier'} - {userProfile?.company || 'No company'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm text-green-700">Available Loads: {availableLoads.length}</p>
                  <p className="text-xs text-green-600">Total in system: {loads.length}</p>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </div>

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

      {/* Search and Filters */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="card p-6 mb-8"
      >
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Find Loads</h2>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="h-5 w-5 text-gray-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Search by pickup or delivery location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <div className="relative">
            <MapPin className="h-5 w-5 text-gray-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Filter by location..."
              value={filterLocation}
              onChange={(e) => setFilterLocation(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <button className="btn-secondary flex items-center">
            <Filter className="h-4 w-4 mr-2" />
            More Filters
          </button>
        </div>
      </motion.div>

      {/* AI Recommendations */}
      {currentUser && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="mb-8"
        >
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-gray-900 flex items-center">
              <Brain className="h-6 w-6 text-purple-600 mr-2" />
              AI-Powered Recommendations
            </h2>
            <button
              onClick={getAISuggestions}
              disabled={loadingAI}
              className="btn-secondary text-sm flex items-center"
            >
              {loadingAI ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600 mr-2"></div>
                  Analyzing...
                </>
              ) : (
                <>
                  <Brain className="h-4 w-4 mr-2" />
                  Refresh AI Insights
                </>
              )}
            </button>
          </div>

          {aiSuggestions && Array.isArray(aiSuggestions.suggestions) ? (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {aiSuggestions.suggestions.map((suggestion, index) => (
                <div key={index} className={`card p-4 border-l-4 ${suggestion.type === 'high_priority' ? 'border-green-500 bg-green-50' :
                  suggestion.type === 'moderate_priority' ? 'border-yellow-500 bg-yellow-50' :
                    'border-blue-500 bg-blue-50'
                  }`}>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center">
                      {suggestion.type === 'high_priority' && <TrendingUp className="h-5 w-5 text-green-600 mr-2" />}
                      {suggestion.type === 'moderate_priority' && <AlertTriangle className="h-5 w-5 text-yellow-600 mr-2" />}
                      {suggestion.type === 'market_insight' && <Lightbulb className="h-5 w-5 text-blue-600 mr-2" />}
                      <h3 className="font-semibold text-gray-900 text-sm">{suggestion.title}</h3>
                    </div>
                    {suggestion.confidence && (
                      <span className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded">
                        {Math.round(suggestion.confidence * 100)}% confidence
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-gray-700 mb-3">{suggestion.reason}</p>

                  {suggestion.estimatedProfit && (
                    <div className="flex justify-between text-xs text-gray-600 mb-2">
                      <span>Est. Profit:</span>
                      <span className="font-medium text-green-600">₹{suggestion.estimatedProfit.toLocaleString()}</span>
                    </div>
                  )}

                  {suggestion.riskLevel && (
                    <div className="flex justify-between text-xs text-gray-600 mb-3">
                      <span>Risk Level:</span>
                      <span className={`font-medium ${suggestion.riskLevel === 'low' ? 'text-green-600' :
                        suggestion.riskLevel === 'medium' ? 'text-yellow-600' : 'text-red-600'
                        }`}>
                        {suggestion.riskLevel.toUpperCase()}
                      </span>
                    </div>
                  )}

                  <div className="bg-white p-2 rounded text-xs">
                    <strong>Suggested Action:</strong>
                    <p className="mt-1">{suggestion.suggestedAction}</p>
                  </div>

                  {suggestion.loadId && (
                    <div className="mt-3 flex space-x-2">
                      <button
                        onClick={() => analyzeLoadProfitability(loads.find(l => l.id === suggestion.loadId))}
                        className="text-xs bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded"
                      >
                        Deep Analysis
                      </button>
                      <button
                        onClick={() => window.location.href = `/load/${suggestion.loadId}`}
                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded"
                      >
                        View Load
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : loadingAI ? (
            <div className="card p-8 text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
              <p className="text-gray-600">AI is analyzing available loads and market conditions...</p>
            </div>
          ) : (
            <div className="card p-6 text-center">
              <Brain className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">AI Recommendations</h3>
              <p className="text-gray-600 mb-4">
                Get personalized load recommendations and market insights powered by AI
              </p>
              <button
                onClick={getAISuggestions}
                className="btn-primary flex items-center mx-auto"
              >
                <Brain className="h-4 w-4 mr-2" />
                Get AI Insights
              </button>
            </div>
          )}
        </motion.div>
      )}

      {/* All Available Loads */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.6 }}
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-semibold text-gray-900">All Available Loads</h2>
          <span className="text-sm text-gray-500">
            {availableLoads.length} loads found
          </span>
        </div>

        {availableLoads.length > 0 ? (
          <div className="space-y-4">
            {availableLoads.map((load) => (
              <LoadCard key={load.id} load={load} showActions={true} />
            ))}
          </div>
        ) : (
          <div className="card p-8 text-center">
            <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No loads found</h3>
            <p className="text-gray-600 mb-4">
              {!currentUser
                ? 'Please log in to view available loads'
                : loads.length === 0
                  ? 'No loads have been posted yet. Ask shippers to post some loads!'
                  : 'Try adjusting your search criteria or check back later for new loads'
              }
            </p>

            {/* Debug Info */}
            <div className="mt-4 p-3 bg-gray-50 rounded-lg text-left">
              <h4 className="font-medium text-gray-700 mb-2">🐛 Debug Info:</h4>
              <div className="text-sm text-gray-600 space-y-1">
                <p>• Authenticated: {currentUser ? 'Yes' : 'No'}</p>
                <p>• Total loads in system: {loads.length}</p>
                <p>• Available loads for carriers: {availableLoads.length}</p>
                <p>• Search term: "{searchTerm || 'none'}"</p>
                <p>• Location filter: "{filterLocation || 'none'}"</p>
                {loads.length > 0 && (
                  <div className="mt-2">
                    <p className="font-medium">Load statuses:</p>
                    {loads.map((load, index) => (
                      <p key={index} className="ml-2">
                        • Load {index + 1}: {load.status || 'no status'}
                        {load.title ? ` - ${load.title}` : ''}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Performance Insights */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.7 }}
        className="mt-8"
      >
        <div className="card p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Performance Insights</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">98%</div>
              <div className="text-sm text-gray-600">On-time Delivery</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">₹45,000</div>
              <div className="text-sm text-gray-600">Avg Monthly Earnings</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">24</div>
              <div className="text-sm text-gray-600">Completed Jobs</div>
            </div>
          </div>
        </div>
      </motion.div>
      {/* Load Analysis Modal */}
      <LoadAnalysisModal
        isOpen={analysisModalOpen}
        onClose={() => setAnalysisModalOpen(false)}
        load={selectedLoadForAnalysis}
        analysis={selectedLoadForAnalysis ? selectedLoadAnalysis[selectedLoadForAnalysis.id] : null}
      />
    </div>
  );
};

export default CarrierDashboard;