import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { doc, getDoc, collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import RouteAnalysisModal from '../components/RouteAnalysisModal';
import DelayNotificationCard from '../components/DelayNotificationCard';
import { 
  MapPin, 
  Calendar, 
  Package, 
  DollarSign, 
  Clock, 
  User,
  MessageSquare,
  AlertTriangle,
  CheckCircle,
  Brain,
  Route,
  Cloud,
  Info,
  XCircle
} from 'lucide-react';

const LoadDetails = () => {
  const { id } = useParams();
  const { userProfile } = useAuth();
  const { startNegotiation, analyzeRisk, submitDelayNotification } = useData();
  const [load, setLoad] = useState(null);
  const [shipper, setShipper] = useState(null);
  const [riskAnalysis, setRiskAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showRouteAnalysis, setShowRouteAnalysis] = useState(false);
  const [delayNotifications, setDelayNotifications] = useState([]);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);

  useEffect(() => {
    const fetchLoadDetails = async () => {
      try {
        const loadDoc = await getDoc(doc(db, 'loads', id));
        if (loadDoc.exists()) {
          const loadData = { id: loadDoc.id, ...loadDoc.data() };
          setLoad(loadData);

          // Fetch shipper details
          const shipperDoc = await getDoc(doc(db, 'users', loadData.shipperId));
          if (shipperDoc.exists()) {
            setShipper(shipperDoc.data());
          }

          // Perform AI analysis automatically for carriers
          if (userProfile?.role === 'carrier') {
            fetchAIAnalysis(loadData, userProfile);
          }
        }
      } catch (error) {
        console.error('Error fetching load details:', error);
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchLoadDetails();
    }
  }, [id, userProfile]);

  const fetchAIAnalysis = async (loadData, carrierProfile) => {
    setAnalysisLoading(true);
    try {
      const { httpsCallable } = await import('firebase/functions');
      const { functions } = await import('../config/firebase');
      
      const analyzeRoute = httpsCallable(functions, 'analyzeRouteWithWeather');
      const result = await analyzeRoute({ 
        load: loadData, 
        carrierProfile 
      });
      
      setAiAnalysis(result.data);
    } catch (error) {
      console.error('Error fetching AI analysis:', error);
      // Set fallback analysis
      setAiAnalysis({
        success: false,
        error: 'Unable to fetch AI analysis. Please try again later.'
      });
    } finally {
      setAnalysisLoading(false);
    }
  };

  // Listen to delay notifications
  useEffect(() => {
    if (!id || !userProfile) return;

    const notificationsQuery = query(
      collection(db, 'delayNotifications'),
      where('loadId', '==', id)
    );

    const unsubscribe = onSnapshot(notificationsQuery, (snapshot) => {
      const notifications = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setDelayNotifications(notifications);
    });

    return () => unsubscribe();
  }, [id, userProfile]);

  const handleStartNegotiation = async () => {
    try {
      const negotiationId = await startNegotiation(load.id, load.shipperId);
      // Redirect to negotiation page
      window.location.href = `/negotiation/${negotiationId}`;
    } catch (error) {
      console.error('Error starting negotiation:', error);
    }
  };

  const handleSubmitDelay = async (delayData) => {
    try {
      await submitDelayNotification({
        loadId: id,
        negotiationId: null, // Can be set if negotiation exists
        ...delayData
      });
      alert('Delay notification sent to shipper successfully!');
    } catch (error) {
      console.error('Error submitting delay:', error);
      alert('Failed to submit delay notification');
    }
  };

  const handleDelayResponse = (notificationId, approved) => {
    console.log('Delay response:', notificationId, approved);
    // Notification will update via real-time listener
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getRiskColor = (score) => {
    if (score < 0.3) return 'text-green-600 bg-green-100';
    if (score < 0.6) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getRiskLabel = (score) => {
    if (score < 0.3) return 'Low Risk';
    if (score < 0.6) return 'Medium Risk';
    return 'High Risk';
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-64 bg-gray-200 rounded mb-4"></div>
          <div className="h-32 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (!load) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Load Not Found</h1>
        <p className="text-gray-600">The requested load could not be found.</p>
        <Link to="/" className="btn-primary mt-4">
          Go Back Home
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="mb-8">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {load.title || `Load #${load.id.slice(-6)}`}
              </h1>
              <div className="flex items-center space-x-4">
                <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                  load.status === 'open' ? 'bg-green-100 text-green-800' :
                  load.status === 'in_negotiation' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {load.status.replace('_', ' ').toUpperCase()}
                </span>
                <span className="text-gray-500">
                  Posted {formatDate(load.createdAt)}
                </span>
              </div>
            </div>
            
            {userProfile?.role === 'carrier' && load.status === 'open' && (
              <button
                onClick={handleStartNegotiation}
                className="btn-primary flex items-center"
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                Start Negotiation
              </button>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Load Details */}
            <div className="card p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Load Details</h2>
              
              <div className="grid md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <MapPin className="h-5 w-5 text-green-500 mt-0.5" />
                    <div>
                      <div className="font-medium text-gray-900">Pickup Location</div>
                      <div className="text-gray-600">{load.pickup}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <Calendar className="h-5 w-5 text-blue-500 mt-0.5" />
                    <div>
                      <div className="font-medium text-gray-900">Pickup Date</div>
                      <div className="text-gray-600">{formatDate(load.pickupDate)}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <Package className="h-5 w-5 text-purple-500 mt-0.5" />
                    <div>
                      <div className="font-medium text-gray-900">Weight</div>
                      <div className="text-gray-600">{load.weight} kg</div>
                    </div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-start space-x-3">
                    <MapPin className="h-5 w-5 text-red-500 mt-0.5" />
                    <div>
                      <div className="font-medium text-gray-900">Delivery Location</div>
                      <div className="text-gray-600">{load.delivery}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <Calendar className="h-5 w-5 text-blue-500 mt-0.5" />
                    <div>
                      <div className="font-medium text-gray-900">Delivery Date</div>
                      <div className="text-gray-600">{formatDate(load.deliveryDate)}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-start space-x-3">
                    <Clock className="h-5 w-5 text-orange-500 mt-0.5" />
                    <div>
                      <div className="font-medium text-gray-900">SLA</div>
                      <div className="text-gray-600">{load.sla} hours</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <DollarSign className="h-5 w-5 text-green-500" />
                    <div>
                      <div className="font-medium text-gray-900">Budget</div>
                      <div className="text-2xl font-bold text-green-600">
                        ₹{load.budget?.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className="font-medium text-gray-900">Cargo Type</div>
                    <div className="text-gray-600 capitalize">{load.cargoType}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Description */}
            {load.description && (
              <div className="card p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Description</h2>
                <p className="text-gray-600 leading-relaxed">{load.description}</p>
              </div>
            )}

            {/* Requirements */}
            {load.requirements && (
              <div className="card p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">Special Requirements</h2>
                <p className="text-gray-600 leading-relaxed">{load.requirements}</p>
              </div>
            )}

            {/* AI Analysis for Carriers - Automatic */}
            {userProfile?.role === 'carrier' && (
              <div className="card p-6 bg-gradient-to-br from-blue-50 to-purple-50 border-2 border-blue-200">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                    <Brain className="h-6 w-6 mr-2 text-blue-600" />
                    AI Risk Analysis
                  </h2>
                  {analysisLoading && (
                    <div className="flex items-center text-blue-600">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600 mr-2"></div>
                      Analyzing...
                    </div>
                  )}
                </div>

                {analysisLoading ? (
                  <div className="space-y-4">
                    <div className="animate-pulse">
                      <div className="h-4 bg-blue-200 rounded w-3/4 mb-3"></div>
                      <div className="h-4 bg-blue-200 rounded w-1/2 mb-3"></div>
                      <div className="h-32 bg-blue-200 rounded mb-3"></div>
                    </div>
                  </div>
                ) : aiAnalysis?.success ? (
                  <div className="space-y-6">
                    {/* Quick Insights */}
                    <div className="grid md:grid-cols-3 gap-4">
                      <div className="bg-white p-4 rounded-lg shadow-sm border border-blue-200">
                        <div className="text-sm text-blue-600 font-medium mb-1">Profitability</div>
                        <div className="text-3xl font-bold text-blue-700">
                          {aiAnalysis.analysis.carrierInsights.profitabilityScore}%
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          {aiAnalysis.analysis.carrierInsights.profitabilityScore >= 70 ? '🟢 Excellent' : 
                           aiAnalysis.analysis.carrierInsights.profitabilityScore >= 50 ? '🟡 Good' : '🔴 Low'}
                        </div>
                      </div>
                      <div className="bg-white p-4 rounded-lg shadow-sm border border-green-200">
                        <div className="text-sm text-green-600 font-medium mb-1">Suitability</div>
                        <div className="text-3xl font-bold text-green-700">
                          {aiAnalysis.analysis.carrierInsights.suitabilityScore}%
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          {aiAnalysis.analysis.carrierInsights.suitabilityScore >= 70 ? '🟢 Great Match' : 
                           aiAnalysis.analysis.carrierInsights.suitabilityScore >= 50 ? '🟡 Fair Match' : '🔴 Poor Match'}
                        </div>
                      </div>
                      <div className="bg-white p-4 rounded-lg shadow-sm border border-purple-200">
                        <div className="text-sm text-purple-600 font-medium mb-1">AI Recommendation</div>
                        <div className="text-2xl font-bold text-purple-700 capitalize">
                          {aiAnalysis.analysis.carrierInsights.recommendation}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          {aiAnalysis.analysis.carrierInsights.recommendation === 'accept' ? '🟢 Take this load' : 
                           aiAnalysis.analysis.carrierInsights.recommendation === 'negotiate' ? '🟡 Negotiate terms' : '🔴 Consider declining'}
                        </div>
                      </div>
                    </div>

                    {/* AI Reasoning */}
                    <div className="bg-white p-4 rounded-lg border border-blue-200">
                      <div className="flex items-start space-x-2">
                        <Info className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                        <div>
                          <div className="font-medium text-gray-900 mb-1">AI Analysis</div>
                          <p className="text-gray-700 text-sm leading-relaxed">
                            {aiAnalysis.analysis.carrierInsights.reasoning}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Weather Conditions */}
                    {aiAnalysis.weatherData && (aiAnalysis.weatherData.pickup || aiAnalysis.weatherData.delivery) && (
                      <div className="bg-white p-4 rounded-lg border border-blue-200">
                        <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                          <Cloud className="h-5 w-5 mr-2 text-blue-600" />
                          Weather Conditions
                        </h3>
                        <div className="grid md:grid-cols-2 gap-4">
                          {aiAnalysis.weatherData.pickup && (
                            <div className="bg-blue-50 p-3 rounded-lg">
                              <div className="font-medium text-gray-900 mb-2 text-sm">
                                📍 Pickup: {load.pickup}
                              </div>
                              <div className="space-y-1 text-sm text-gray-700">
                                <div className="flex justify-between">
                                  <span>Conditions:</span>
                                  <span className="font-medium">{aiAnalysis.weatherData.pickup.conditions}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Temperature:</span>
                                  <span className="font-medium">{aiAnalysis.weatherData.pickup.temperature}°C</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Wind Speed:</span>
                                  <span className="font-medium">{aiAnalysis.weatherData.pickup.windSpeed} m/s</span>
                                </div>
                                <div className="flex justify-between items-center mt-2 pt-2 border-t border-blue-200">
                                  <span>Weather Risk:</span>
                                  <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskColor(aiAnalysis.weatherData.pickup.risk * 100)}`}>
                                    {(aiAnalysis.weatherData.pickup.risk * 100).toFixed(0)}%
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                          {aiAnalysis.weatherData.delivery && (
                            <div className="bg-green-50 p-3 rounded-lg">
                              <div className="font-medium text-gray-900 mb-2 text-sm">
                                📍 Delivery: {load.delivery}
                              </div>
                              <div className="space-y-1 text-sm text-gray-700">
                                <div className="flex justify-between">
                                  <span>Conditions:</span>
                                  <span className="font-medium">{aiAnalysis.weatherData.delivery.conditions}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Temperature:</span>
                                  <span className="font-medium">{aiAnalysis.weatherData.delivery.temperature}°C</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Wind Speed:</span>
                                  <span className="font-medium">{aiAnalysis.weatherData.delivery.windSpeed} m/s</span>
                                </div>
                                <div className="flex justify-between items-center mt-2 pt-2 border-t border-green-200">
                                  <span>Weather Risk:</span>
                                  <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskColor(aiAnalysis.weatherData.delivery.risk * 100)}`}>
                                    {(aiAnalysis.weatherData.delivery.risk * 100).toFixed(0)}%
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Top 3 Risk Factors */}
                    <div className="bg-white p-4 rounded-lg border border-red-200">
                      <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                        <AlertTriangle className="h-5 w-5 mr-2 text-red-600" />
                        Top Risk Factors
                      </h3>
                      <div className="space-y-3">
                        {aiAnalysis.analysis.riskAssessment.top3Risks.map((risk, index) => (
                          <div key={index} className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex items-center space-x-2">
                                <span className="text-lg font-bold text-gray-400">#{index + 1}</span>
                                <span className="font-medium text-gray-900">{risk.risk}</span>
                              </div>
                              <div className="flex items-center space-x-2">
                                <span className={`px-2 py-1 rounded text-xs font-medium ${
                                  risk.severity === 'low' ? 'bg-green-100 text-green-800' :
                                  risk.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                  'bg-red-100 text-red-800'
                                }`}>
                                  {risk.severity.toUpperCase()}
                                </span>
                                <span className="text-xs text-gray-600">{risk.probability}% likely</span>
                              </div>
                            </div>
                            <div className="text-sm text-gray-700 mb-2">
                              <Clock className="h-3 w-3 inline mr-1" />
                              Potential delay: <span className="font-medium text-orange-600">{risk.potentialDelay}</span>
                            </div>
                            <div className="text-sm text-gray-600 bg-blue-50 p-2 rounded">
                              <strong className="text-blue-700">Mitigation:</strong> {risk.mitigation}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Best Route Recommendation */}
                    {aiAnalysis.analysis.routeAnalysis.suggestedRoutes.length > 0 && (
                      <div className="bg-white p-4 rounded-lg border border-green-200">
                        <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                          <Route className="h-5 w-5 mr-2 text-green-600" />
                          Recommended Route
                        </h3>
                        {aiAnalysis.analysis.routeAnalysis.suggestedRoutes.slice(0, 1).map((route, index) => (
                          <div key={index} className="bg-green-50 p-4 rounded-lg border-2 border-green-500">
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <div className="flex items-center space-x-2 mb-1">
                                  <span className="font-semibold text-lg text-gray-900">{route.name}</span>
                                  <span className="px-2 py-1 bg-green-600 text-white text-xs rounded-full">
                                    BEST ROUTE
                                  </span>
                                </div>
                                <div className="text-sm text-gray-600">
                                  {route.distance} • {route.estimatedTime}
                                </div>
                              </div>
                              <div className={`px-3 py-1 rounded-full text-sm font-medium ${
                                route.weatherImpact === 'low' ? 'bg-green-100 text-green-800' :
                                route.weatherImpact === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {route.weatherImpact} weather impact
                              </div>
                            </div>
                            <div className="grid md:grid-cols-2 gap-3">
                              <div>
                                <div className="text-sm font-medium text-green-700 mb-2">✅ Advantages:</div>
                                <ul className="text-sm text-gray-700 space-y-1">
                                  {route.advantages.map((adv, i) => (
                                    <li key={i} className="flex items-start">
                                      <span className="text-green-500 mr-1">•</span>
                                      {adv}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                              <div>
                                <div className="text-sm font-medium text-red-700 mb-2">⚠️ Disadvantages:</div>
                                <ul className="text-sm text-gray-700 space-y-1">
                                  {route.disadvantages.map((dis, i) => (
                                    <li key={i} className="flex items-start">
                                      <span className="text-red-500 mr-1">•</span>
                                      {dis}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </div>
                        ))}
                        {aiAnalysis.analysis.routeAnalysis.suggestedRoutes.length > 1 && (
                          <button
                            onClick={() => setShowRouteAnalysis(true)}
                            className="mt-3 text-sm text-blue-600 hover:text-blue-700 font-medium"
                          >
                            View all {aiAnalysis.analysis.routeAnalysis.suggestedRoutes.length} route options →
                          </button>
                        )}
                      </div>
                    )}

                    {/* Delay Predictions */}
                    {aiAnalysis.analysis.delayPrediction.likelyDelays.length > 0 && (
                      <div className="bg-yellow-50 p-4 rounded-lg border-2 border-yellow-300">
                        <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                          <Clock className="h-5 w-5 mr-2 text-yellow-600" />
                          Potential Delays
                        </h3>
                        <div className="space-y-2 mb-3">
                          {aiAnalysis.analysis.delayPrediction.likelyDelays.map((delay, index) => (
                            <div key={index} className="bg-white p-3 rounded-lg flex items-start justify-between">
                              <div className="flex-1">
                                <div className="font-medium text-gray-900">{delay.reason}</div>
                                <div className="text-sm text-gray-600 mt-1">
                                  Estimated: <span className="font-medium text-orange-600">{delay.estimatedDelay}</span> • 
                                  {' '}{delay.probability}% probability
                                </div>
                              </div>
                              <div className={`px-2 py-1 rounded text-xs font-medium ${
                                delay.preventable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {delay.preventable ? 'Preventable' : 'Unavoidable'}
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="bg-yellow-100 p-3 rounded-lg">
                          <div className="text-sm font-medium text-yellow-800">
                            💡 Recommended Buffer Time: {aiAnalysis.analysis.delayPrediction.recommendedBufferTime}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* AI Recommendations */}
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                      <h3 className="font-semibold text-gray-900 mb-3">💡 AI Recommendations</h3>
                      <div className="space-y-3">
                        <div className="bg-white p-3 rounded-lg">
                          <div className="text-sm font-medium text-blue-700 mb-1">Pricing Strategy:</div>
                          <div className="text-sm text-gray-900">{aiAnalysis.analysis.recommendations.pricing}</div>
                        </div>
                        <div className="bg-white p-3 rounded-lg">
                          <div className="text-sm font-medium text-blue-700 mb-1">SLA Adjustment:</div>
                          <div className="text-sm text-gray-900">{aiAnalysis.analysis.recommendations.slaAdjustment}</div>
                        </div>
                        {aiAnalysis.analysis.recommendations.specialConditions.length > 0 && (
                          <div className="bg-white p-3 rounded-lg">
                            <div className="text-sm font-medium text-blue-700 mb-2">Special Conditions to Negotiate:</div>
                            <ul className="space-y-1">
                              {aiAnalysis.analysis.recommendations.specialConditions.map((condition, index) => (
                                <li key={index} className="text-sm text-gray-900 flex items-start">
                                  <CheckCircle className="h-4 w-4 text-blue-600 mr-2 mt-0.5 flex-shrink-0" />
                                  {condition}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex space-x-3">
                      <button
                        onClick={() => setShowRouteAnalysis(true)}
                        className="btn-secondary flex items-center"
                      >
                        <Route className="h-4 w-4 mr-2" />
                        View Detailed Analysis
                      </button>
                      {aiAnalysis.analysis.delayPrediction.likelyDelays.length > 0 && (
                        <button
                          onClick={() => setShowRouteAnalysis(true)}
                          className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors flex items-center"
                        >
                          <AlertTriangle className="h-4 w-4 mr-2" />
                          Submit Delay Notification
                        </button>
                      )}
                    </div>
                  </div>
                ) : aiAnalysis?.error ? (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-start space-x-2">
                      <XCircle className="h-5 w-5 text-red-600 mt-0.5" />
                      <div>
                        <div className="font-medium text-red-800">Unable to load AI analysis</div>
                        <div className="text-sm text-red-700 mt-1">{aiAnalysis.error}</div>
                        <button
                          onClick={() => fetchAIAnalysis(load, userProfile)}
                          className="mt-3 text-sm text-red-600 hover:text-red-700 font-medium"
                        >
                          Try again →
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}

            {/* Delay Notifications */}
            {delayNotifications.length > 0 && (
              <div className="card p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                  <Clock className="h-5 w-5 mr-2 text-orange-600" />
                  Delay Notifications
                </h2>
                <div className="space-y-4">
                  {delayNotifications.map((notification) => (
                    <DelayNotificationCard
                      key={notification.id}
                      notification={notification}
                      onResponse={handleDelayResponse}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Shipper Info */}
            {shipper && (
              <div className="card p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Shipper Information</h3>
                
                <div className="flex items-center space-x-3 mb-4">
                  <div className="bg-primary-100 p-2 rounded-full">
                    <User className="h-5 w-5 text-primary-600" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">{shipper.name}</div>
                    <div className="text-gray-600 text-sm">{shipper.company}</div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Trust Score</span>
                    <div className="flex items-center space-x-2">
                      <span className="font-medium">{shipper.trustScore}/100</span>
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    </div>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-gray-600">Member Since</span>
                    <span className="font-medium">
                      {formatDate(shipper.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Quick Actions */}
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              
              <div className="space-y-3">
                {userProfile?.role === 'carrier' && load.status === 'open' && (
                  <button
                    onClick={handleStartNegotiation}
                    className="w-full btn-primary flex items-center justify-center"
                  >
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Start Negotiation
                  </button>
                )}
                
                <button className="w-full btn-secondary flex items-center justify-center">
                  <Package className="h-4 w-4 mr-2" />
                  Save Load
                </button>
                
                <button className="w-full btn-secondary flex items-center justify-center">
                  Share Load
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Route Analysis Modal */}
      {userProfile?.role === 'carrier' && (
        <RouteAnalysisModal
          isOpen={showRouteAnalysis}
          onClose={() => setShowRouteAnalysis(false)}
          load={load}
          carrierProfile={userProfile}
          onSubmitDelay={handleSubmitDelay}
        />
      )}
    </div>
  );
};

export default LoadDetails;