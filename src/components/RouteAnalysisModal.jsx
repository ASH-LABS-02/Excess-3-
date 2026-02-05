import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  MapPin,
  Cloud,
  AlertTriangle,
  TrendingUp,
  Clock,
  Route,
  CheckCircle,
  XCircle,
  Info,
  Send
} from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';

const RouteAnalysisModal = ({ isOpen, onClose, load, carrierProfile, onSubmitDelay }) => {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showDelayForm, setShowDelayForm] = useState(false);
  const [selectedReasons, setSelectedReasons] = useState([]);
  const [carrierExplanation, setCarrierExplanation] = useState('');

  useEffect(() => {
    if (isOpen && load && carrierProfile) {
      fetchRouteAnalysis();
    }
  }, [isOpen, load, carrierProfile]);

  const fetchRouteAnalysis = async () => {
    setLoading(true);
    try {
      const analyzeRoute = httpsCallable(functions, 'analyzeRouteWithWeather');
      const result = await analyzeRoute({ load, carrierProfile });
      setAnalysis(result.data);
    } catch (error) {
      console.error('Error fetching route analysis:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReasonToggle = (reason) => {
    setSelectedReasons(prev => {
      const exists = prev.find(r => r.reason === reason.reason);
      if (exists) {
        return prev.filter(r => r.reason !== reason.reason);
      } else {
        return [...prev, reason];
      }
    });
  };

  const handleSubmitDelayNotification = () => {
    if (selectedReasons.length === 0) {
      alert('Please select at least one delay reason');
      return;
    }
    
    const totalDelay = selectedReasons.reduce((sum, r) => sum + parseInt(r.estimatedDelay), 0);
    
    onSubmitDelay({
      delayReasons: selectedReasons,
      estimatedDelay: totalDelay,
      carrierExplanation
    });
    
    setShowDelayForm(false);
    onClose();
  };

  const getRiskColor = (risk) => {
    if (risk < 30) return 'text-green-600 bg-green-100';
    if (risk < 60) return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  const getSeverityColor = (severity) => {
    if (severity === 'low') return 'text-green-600 bg-green-100';
    if (severity === 'medium') return 'text-yellow-600 bg-yellow-100';
    return 'text-red-600 bg-red-100';
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">AI Route Analysis</h2>
              <p className="text-gray-600 mt-1">
                {load?.pickup} → {load?.delivery}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full transition-colors"
            >
              <X className="h-6 w-6 text-gray-500" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
              </div>
            ) : analysis ? (
              <div className="space-y-6">
                {/* Carrier Insights */}
                <div className="card p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                    <TrendingUp className="h-5 w-5 mr-2 text-primary-600" />
                    Carrier Insights
                  </h3>
                  <div className="grid md:grid-cols-3 gap-4 mb-4">
                    <div className="bg-blue-50 p-4 rounded-lg">
                      <div className="text-sm text-blue-600 font-medium">Profitability</div>
                      <div className="text-2xl font-bold text-blue-700">
                        {analysis.analysis.carrierInsights.profitabilityScore}%
                      </div>
                    </div>
                    <div className="bg-green-50 p-4 rounded-lg">
                      <div className="text-sm text-green-600 font-medium">Suitability</div>
                      <div className="text-2xl font-bold text-green-700">
                        {analysis.analysis.carrierInsights.suitabilityScore}%
                      </div>
                    </div>
                    <div className="bg-purple-50 p-4 rounded-lg">
                      <div className="text-sm text-purple-600 font-medium">Recommendation</div>
                      <div className="text-lg font-bold text-purple-700 capitalize">
                        {analysis.analysis.carrierInsights.recommendation}
                      </div>
                    </div>
                  </div>
                  <p className="text-gray-700">{analysis.analysis.carrierInsights.reasoning}</p>
                </div>

                {/* Weather Conditions */}
                {analysis.weatherData && (
                  <div className="card p-6">
                    <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                      <Cloud className="h-5 w-5 mr-2 text-blue-600" />
                      Weather Conditions
                    </h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      {analysis.weatherData.pickup && (
                        <div className="bg-blue-50 p-4 rounded-lg">
                          <div className="font-medium text-gray-900 mb-2">
                            <MapPin className="h-4 w-4 inline mr-1" />
                            Pickup: {load.pickup}
                          </div>
                          <div className="text-sm text-gray-700 space-y-1">
                            <div>Conditions: {analysis.weatherData.pickup.conditions}</div>
                            <div>Temperature: {analysis.weatherData.pickup.temperature}°C</div>
                            <div>Wind: {analysis.weatherData.pickup.windSpeed} m/s</div>
                            <div className={`inline-block px-2 py-1 rounded text-xs font-medium ${getRiskColor(analysis.weatherData.pickup.risk * 100)}`}>
                              Risk: {(analysis.weatherData.pickup.risk * 100).toFixed(0)}%
                            </div>
                          </div>
                        </div>
                      )}
                      {analysis.weatherData.delivery && (
                        <div className="bg-green-50 p-4 rounded-lg">
                          <div className="font-medium text-gray-900 mb-2">
                            <MapPin className="h-4 w-4 inline mr-1" />
                            Delivery: {load.delivery}
                          </div>
                          <div className="text-sm text-gray-700 space-y-1">
                            <div>Conditions: {analysis.weatherData.delivery.conditions}</div>
                            <div>Temperature: {analysis.weatherData.delivery.temperature}°C</div>
                            <div>Wind: {analysis.weatherData.delivery.windSpeed} m/s</div>
                            <div className={`inline-block px-2 py-1 rounded text-xs font-medium ${getRiskColor(analysis.weatherData.delivery.risk * 100)}`}>
                              Risk: {(analysis.weatherData.delivery.risk * 100).toFixed(0)}%
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Suggested Routes */}
                <div className="card p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                    <Route className="h-5 w-5 mr-2 text-green-600" />
                    Top 3 Suggested Routes
                  </h3>
                  <div className="space-y-4">
                    {analysis.analysis.routeAnalysis.suggestedRoutes.map((route, index) => (
                      <div
                        key={index}
                        className={`p-4 rounded-lg border-2 ${
                          index === 0 ? 'border-green-500 bg-green-50' : 'border-gray-200 bg-gray-50'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-semibold text-lg text-gray-900">
                                {route.name}
                              </span>
                              {index === 0 && (
                                <span className="px-2 py-1 bg-green-600 text-white text-xs rounded-full">
                                  Best Route
                                </span>
                              )}
                            </div>
                            <div className="text-sm text-gray-600 mt-1">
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
                        <div className="grid md:grid-cols-2 gap-4 mt-3">
                          <div>
                            <div className="text-sm font-medium text-green-700 mb-1">Advantages:</div>
                            <ul className="text-sm text-gray-700 space-y-1">
                              {route.advantages.map((adv, i) => (
                                <li key={i} className="flex items-start">
                                  <CheckCircle className="h-4 w-4 text-green-500 mr-1 mt-0.5 flex-shrink-0" />
                                  {adv}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <div className="text-sm font-medium text-red-700 mb-1">Disadvantages:</div>
                            <ul className="text-sm text-gray-700 space-y-1">
                              {route.disadvantages.map((dis, i) => (
                                <li key={i} className="flex items-start">
                                  <XCircle className="h-4 w-4 text-red-500 mr-1 mt-0.5 flex-shrink-0" />
                                  {dis}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Risk Assessment */}
                <div className="card p-6">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                    <AlertTriangle className="h-5 w-5 mr-2 text-red-600" />
                    Top 3 Risk Factors
                  </h3>
                  <div className="space-y-3">
                    {analysis.analysis.riskAssessment.top3Risks.map((risk, index) => (
                      <div key={index} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <div className="flex items-start justify-between mb-2">
                          <div className="font-medium text-gray-900">{risk.risk}</div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded text-xs font-medium ${getSeverityColor(risk.severity)}`}>
                              {risk.severity}
                            </span>
                            <span className="text-sm text-gray-600">{risk.probability}% probability</span>
                          </div>
                        </div>
                        <div className="text-sm text-gray-700 mb-2">
                          <Clock className="h-4 w-4 inline mr-1" />
                          Potential delay: {risk.potentialDelay}
                        </div>
                        <div className="text-sm text-gray-600">
                          <strong>Mitigation:</strong> {risk.mitigation}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Delay Prediction */}
                {analysis.analysis.delayPrediction.likelyDelays.length > 0 && (
                  <div className="card p-6 bg-yellow-50 border border-yellow-200">
                    <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                      <Info className="h-5 w-5 mr-2 text-yellow-600" />
                      Potential Delays
                    </h3>
                    <div className="space-y-3 mb-4">
                      {analysis.analysis.delayPrediction.likelyDelays.map((delay, index) => (
                        <div key={index} className="flex items-start justify-between p-3 bg-white rounded-lg">
                          <div className="flex-1">
                            <div className="font-medium text-gray-900">{delay.reason}</div>
                            <div className="text-sm text-gray-600 mt-1">
                              Estimated: {delay.estimatedDelay} • {delay.probability}% probability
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
                        Recommended Buffer Time: {analysis.analysis.delayPrediction.recommendedBufferTime}
                      </div>
                    </div>
                  </div>
                )}

                {/* Recommendations */}
                <div className="card p-6 bg-blue-50 border border-blue-200">
                  <h3 className="text-xl font-semibold text-gray-900 mb-4">AI Recommendations</h3>
                  <div className="space-y-3">
                    <div>
                      <div className="text-sm font-medium text-gray-700">Pricing Strategy:</div>
                      <div className="text-gray-900">{analysis.analysis.recommendations.pricing}</div>
                    </div>
                    <div>
                      <div className="text-sm font-medium text-gray-700">SLA Adjustment:</div>
                      <div className="text-gray-900">{analysis.analysis.recommendations.slaAdjustment}</div>
                    </div>
                    {analysis.analysis.recommendations.specialConditions.length > 0 && (
                      <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">Special Conditions to Negotiate:</div>
                        <ul className="space-y-1">
                          {analysis.analysis.recommendations.specialConditions.map((condition, index) => (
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

                {/* Delay Notification Section */}
                {!showDelayForm ? (
                  <div className="card p-6 bg-orange-50 border border-orange-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">Expect Delays?</h3>
                    <p className="text-gray-700 mb-4">
                      If you anticipate delays based on this analysis, notify the shipper with reasons and get approval.
                    </p>
                    <button
                      onClick={() => setShowDelayForm(true)}
                      className="btn-primary"
                    >
                      Submit Delay Notification
                    </button>
                  </div>
                ) : (
                  <div className="card p-6 bg-orange-50 border border-orange-200">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Submit Delay Notification</h3>
                    
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Select Delay Reasons:
                      </label>
                      <div className="space-y-2">
                        {analysis.analysis.delayPrediction.likelyDelays.map((delay, index) => (
                          <label key={index} className="flex items-start p-3 bg-white rounded-lg cursor-pointer hover:bg-gray-50">
                            <input
                              type="checkbox"
                              checked={selectedReasons.some(r => r.reason === delay.reason)}
                              onChange={() => handleReasonToggle(delay)}
                              className="mt-1 mr-3"
                            />
                            <div className="flex-1">
                              <div className="font-medium text-gray-900">{delay.reason}</div>
                              <div className="text-sm text-gray-600">
                                Estimated delay: {delay.estimatedDelay} • {delay.probability}% probability
                              </div>
                            </div>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Additional Explanation:
                      </label>
                      <textarea
                        value={carrierExplanation}
                        onChange={(e) => setCarrierExplanation(e.target.value)}
                        rows={4}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                        placeholder="Provide additional context for the shipper..."
                      />
                    </div>

                    {selectedReasons.length > 0 && (
                      <div className="mb-4 p-3 bg-yellow-100 rounded-lg">
                        <div className="text-sm font-medium text-yellow-800">
                          Total Estimated Delay: {selectedReasons.reduce((sum, r) => sum + parseInt(r.estimatedDelay), 0)} hours
                        </div>
                      </div>
                    )}

                    <div className="flex space-x-3">
                      <button
                        onClick={handleSubmitDelayNotification}
                        className="btn-primary flex items-center"
                        disabled={selectedReasons.length === 0}
                      >
                        <Send className="h-4 w-4 mr-2" />
                        Send to Shipper
                      </button>
                      <button
                        onClick={() => setShowDelayForm(false)}
                        className="btn-secondary"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                No analysis available
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end space-x-3 p-6 border-t bg-gray-50">
            <button onClick={onClose} className="btn-secondary">
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default RouteAnalysisModal;
