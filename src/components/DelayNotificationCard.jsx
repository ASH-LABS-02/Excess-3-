import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, AlertTriangle, CheckCircle, XCircle, MessageSquare } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';

const DelayNotificationCard = ({ notification, onResponse }) => {
  const [showResponseForm, setShowResponseForm] = useState(false);
  const [shipperComments, setShipperComments] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleResponse = async (approved) => {
    if (!shipperComments.trim() && !approved) {
      alert('Please provide comments when rejecting a delay notification');
      return;
    }

    setSubmitting(true);
    try {
      const respondToDelay = httpsCallable(functions, 'respondToDelayNotification');
      await respondToDelay({
        notificationId: notification.id,
        approved,
        shipperComments
      });

      onResponse(notification.id, approved);
      setShowResponseForm(false);
    } catch (error) {
      console.error('Error responding to delay:', error);
      alert('Failed to submit response. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalDelay = notification.delayReasons.reduce(
    (sum, r) => sum + parseInt(r.estimatedDelay || 0),
    0
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`card p-6 border-2 ${notification.status === 'pending_approval'
        ? 'border-orange-300 bg-orange-50'
        : notification.status === 'approved'
          ? 'border-green-300 bg-green-50'
          : 'border-red-300 bg-red-50'
        }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className={`p-2 rounded-full ${notification.status === 'pending_approval'
            ? 'bg-orange-200'
            : notification.status === 'approved'
              ? 'bg-green-200'
              : 'bg-red-200'
            }`}>
            <Clock className={`h-5 w-5 ${notification.status === 'pending_approval'
              ? 'text-orange-700'
              : notification.status === 'approved'
                ? 'text-green-700'
                : 'text-red-700'
              }`} />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Delay Notification</h3>
            <p className="text-sm text-gray-600">
              {notification.submittedAt?.toDate?.().toLocaleString() || 'Just now'}
            </p>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-sm font-medium ${notification.status === 'pending_approval'
          ? 'bg-orange-200 text-orange-800'
          : notification.status === 'approved'
            ? 'bg-green-200 text-green-800'
            : 'bg-red-200 text-red-800'
          }`}>
          {notification.status.replace('_', ' ').toUpperCase()}
        </div>
      </div>

      {/* Delay Summary */}
      <div className="mb-4 p-4 bg-white rounded-lg">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-medium text-gray-700">Total Estimated Delay:</span>
          <span className="text-2xl font-bold text-orange-600">{totalDelay} hours</span>
        </div>

        {/* Delay Reasons */}
        <div className="space-y-2">
          <div className="text-sm font-medium text-gray-700 mb-2">Reasons:</div>
          {notification.delayReasons.map((reason, index) => (
            <div key={index} className="flex items-start p-2 bg-gray-50 rounded">
              <AlertTriangle className="h-4 w-4 text-orange-500 mr-2 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <div className="text-sm font-medium text-gray-900">{reason.reason}</div>
                <div className="text-xs text-gray-600">
                  Delay: {reason.estimatedDelay} • Probability: {reason.probability}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Carrier Explanation */}
      {notification.carrierExplanation && (
        <div className="mb-4 p-4 bg-white rounded-lg">
          <div className="flex items-start space-x-2">
            <MessageSquare className="h-4 w-4 text-gray-500 mt-0.5" />
            <div>
              <div className="text-sm font-medium text-gray-700 mb-1">Carrier's Explanation:</div>
              <p className="text-sm text-gray-900">{notification.carrierExplanation}</p>
            </div>
          </div>
        </div>
      )}

      {/* Response Section */}
      {notification.status === 'pending_approval' && (
        <div className="mt-4">
          {!showResponseForm ? (
            <div className="flex space-x-3">
              <button
                onClick={() => setShowResponseForm(true)}
                className="flex-1 btn-primary flex items-center justify-center"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Approve
              </button>
              <button
                onClick={() => setShowResponseForm(true)}
                className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Reject
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Your Comments:
                </label>
                <textarea
                  value={shipperComments}
                  onChange={(e) => setShipperComments(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  placeholder="Provide feedback to the carrier..."
                />
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={() => handleResponse(true)}
                  disabled={submitting}
                  className="flex-1 btn-primary flex items-center justify-center"
                >
                  <CheckCircle className="h-4 w-4 mr-2" />
                  {submitting ? 'Submitting...' : 'Approve Delay'}
                </button>
                <button
                  onClick={() => handleResponse(false)}
                  disabled={submitting}
                  className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center"
                >
                  <XCircle className="h-4 w-4 mr-2" />
                  {submitting ? 'Submitting...' : 'Reject Delay'}
                </button>
                <button
                  onClick={() => setShowResponseForm(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Shipper Response (if already responded) */}
      {notification.status !== 'pending_approval' && notification.shipperComments && (
        <div className="mt-4 p-4 bg-white rounded-lg border-l-4 border-gray-300">
          <div className="text-sm font-medium text-gray-700 mb-1">Your Response:</div>
          <p className="text-sm text-gray-900">{notification.shipperComments}</p>
          <p className="text-xs text-gray-500 mt-2">
            Responded: {notification.shipperResponseAt?.toDate?.().toLocaleString()}
          </p>
        </div>
      )}
    </motion.div>
  );
};

export default DelayNotificationCard;
