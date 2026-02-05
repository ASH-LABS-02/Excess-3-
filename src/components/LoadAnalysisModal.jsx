import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, TrendingUp, AlertTriangle, DollarSign, Clock, Truck } from 'lucide-react';

const LoadAnalysisModal = ({ isOpen, onClose, load, analysis }) => {
  if (!isOpen || !analysis) return null;

  const formatCurrency = (amount) => `₹${amount?.toLocaleString() || 0}`;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-y-auto">
        <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="inline-block w-full max-w-4xl p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-lg"
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-semibold text-gray-900 flex items-center">
                <TrendingUp className="h-6 w-6 text-blue-600 mr-2" />
                AI Load Analysis: {load?.title}
              </h3>
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Load Summary */}
              <div className="card p-4">
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <Truck className="h-5 w-5 text-blue-600 mr-2" />
                  Load Summary
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Route:</span>
                    <span className="font-medium">{load?.pickup} → {load?.delivery}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Cargo:</span>
                    <span className="font-medium">{load?.cargoType} ({load?.weight}kg)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Budget:</span>
                    <span className="font-medium text-green-600">{formatCurrency(load?.budget)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">SLA:</span>
                    <span className="font-medium">{load?.sla} hours</span>
                  </div>
                </div>
              </div>

              {/* Profitability Analysis */}
              <div className="card p-4">
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <DollarSign className="h-5 w-5 text-green-600 mr-2" />
                  Profitability Analysis
                </h4>
                {analysis.estimatedProfit !== undefined ? (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Estimated Profit:</span>
                      <span className={`font-bold ${analysis.estimatedProfit > 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(analysis.estimatedProfit)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Profit Margin:</span>
                      <span className={`font-medium ${analysis.margin > 15 ? 'text-green-600' : analysis.margin > 5 ? 'text-yellow-600' : 'text-red-600'}`}>
                        {analysis.margin}%
                      </span>
                    </div>
                    {analysis.breakdown && (
                      <div className="mt-3 pt-3 border-t">
                        <p className="font-medium text-gray-700 mb-2">Cost Breakdown:</p>
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span>Fuel:</span>
                            <span>{formatCurrency(analysis.breakdown.fuel)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Toll:</span>
                            <span>{formatCurrency(analysis.breakdown.toll)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Driver:</span>
                            <span>{formatCurrency(analysis.breakdown.driver)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Maintenance:</span>
                            <span>{formatCurrency(analysis.breakdown.maintenance)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-blue-50 p-3 rounded-lg">
                    <p className="text-blue-800 text-sm">{analysis.analysis || 'Detailed analysis in progress...'}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Risk Assessment */}
            {analysis.riskLevel && (
              <div className="mt-6 card p-4">
                <h4 className="font-semibold text-gray-900 mb-3 flex items-center">
                  <AlertTriangle className="h-5 w-5 text-yellow-600 mr-2" />
                  Risk Assessment
                </h4>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-gray-600">Risk Level:</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    analysis.riskLevel === 'low' ? 'bg-green-100 text-green-800' :
                    analysis.riskLevel === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {analysis.riskLevel.toUpperCase()}
                  </span>
                </div>
                {analysis.factors && analysis.factors.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-gray-700 mb-2">Risk Factors:</p>
                    <ul className="text-sm text-gray-600 space-y-1">
                      {analysis.factors.map((factor, index) => (
                        <li key={index} className="flex items-center">
                          <span className="w-2 h-2 bg-yellow-400 rounded-full mr-2"></span>
                          {factor}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* AI Insights */}
            {typeof analysis.analysis === 'string' && (
              <div className="mt-6 card p-4">
                <h4 className="font-semibold text-gray-900 mb-3">AI Insights</h4>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <p className="text-blue-800 text-sm whitespace-pre-line">{analysis.analysis}</p>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={onClose}
                className="btn-secondary"
              >
                Close Analysis
              </button>
              <button
                onClick={() => window.location.href = `/load/${load.id}`}
                className="btn-primary"
              >
                View Full Load Details
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </AnimatePresence>
  );
};

export default LoadAnalysisModal;