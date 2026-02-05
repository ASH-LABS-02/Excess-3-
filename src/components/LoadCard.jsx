import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Clock,
  DollarSign,
  Package,
  Calendar,
  MessageSquare,
  Eye,
  AlertTriangle
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import DelayNotificationCard from './DelayNotificationCard';

const LoadCard = ({ load, showActions = false, delayNotification }) => {
  const { userProfile } = useAuth();
  const { startNegotiation } = useData();
  const [showDelayReview, setShowDelayReview] = useState(false);

  const handleStartNegotiation = async () => {
    try {
      console.log('Starting negotiation for load:', load.id);
      const negotiationId = await startNegotiation(load.id, load.shipperId);
      console.log('Negotiation started:', negotiationId);

      // Navigate to negotiation page
      window.location.href = `/negotiation/${negotiationId}`;
    } catch (error) {
      console.error('Error starting negotiation:', error);
      alert(`Failed to start negotiation: ${error.message}`);
    }
  };

  const handleDelayResponse = (id, approved) => {
    console.log(`Delay ${id} was ${approved ? 'approved' : 'rejected'}`);
    // In a real app, you might want to refresh data here
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString();
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'open': return 'bg-green-100 text-green-800';
      case 'in_negotiation': return 'bg-yellow-100 text-yellow-800';
      case 'assigned': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className={`card p-6 hover:shadow-lg transition-shadow border-2 ${delayNotification ? 'border-orange-300' : 'border-transparent'}`}>

      {/* Delay Alert Banner */}
      {/* Delay Alert Banner */}
      {delayNotification && (
        <div className="mb-4 p-4 bg-red-50 border-2 border-red-500 rounded-lg animate-pulse flex items-center justify-between">
          <div className="flex items-center text-red-800">
            <AlertTriangle className="h-6 w-6 mr-3 text-red-600" />
            <div className="flex flex-col">
              <span className="font-bold text-lg">⚠️ HIGH RISK: DELAY REPORTED</span>
              <span className="text-sm font-medium">Carrier has flagged this shipment as delayed. Immediate attention required.</span>
            </div>
          </div>
          <button
            onClick={() => setShowDelayReview(!showDelayReview)}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded shadow-sm"
          >
            {showDelayReview ? 'Hide Review' : 'REVIEW RISK'}
          </button>
        </div>
      )}

      {/* Embedded Delay Review Card */}
      {showDelayReview && delayNotification && (
        <div className="mb-6">
          <DelayNotificationCard
            notification={delayNotification}
            onResponse={handleDelayResponse}
          />
        </div>
      )}

      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center space-x-3">
          <div className="bg-primary-100 p-2 rounded-lg">
            <Package className="h-5 w-5 text-primary-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">
              {load.title || `Load #${load.id?.slice(-6)}`}
            </h3>
            <span className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(load.status)}`}>
              {load.status?.replace('_', ' ').toUpperCase()}
            </span>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold text-gray-900">
            ₹{load.budget?.toLocaleString() || 'N/A'}
          </div>
          <div className="text-sm text-gray-500">Budget</div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <div className="space-y-2">
          <div className="flex items-center text-sm text-gray-600">
            <MapPin className="h-4 w-4 mr-2 text-green-500" />
            <span className="font-medium">Pickup:</span>
            <span className="ml-1">{load.pickup || 'Not specified'}</span>
          </div>
          <div className="flex items-center text-sm text-gray-600">
            <MapPin className="h-4 w-4 mr-2 text-red-500" />
            <span className="font-medium">Delivery:</span>
            <span className="ml-1">{load.delivery || 'Not specified'}</span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center text-sm text-gray-600">
            <Calendar className="h-4 w-4 mr-2" />
            <span className="font-medium">Pickup Date:</span>
            <span className="ml-1">{formatDate(load.pickupDate)}</span>
          </div>
          <div className="flex items-center text-sm text-gray-600">
            <Clock className="h-4 w-4 mr-2" />
            <span className="font-medium">SLA:</span>
            <span className="ml-1">{load.sla || 'N/A'} hours</span>
          </div>
        </div>
      </div>

      {load.description && (
        <div className="mb-4">
          <p className="text-sm text-gray-600 line-clamp-2">
            {load.description}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4 text-sm text-gray-500">
          <span>Weight: {load.weight || 'N/A'} kg</span>
          <span>Type: {load.cargoType || 'General'}</span>
        </div>

        <div className="flex items-center space-x-2">
          <Link
            to={`/load/${load.id}`}
            className="btn-secondary text-sm flex items-center"
          >
            <Eye className="h-4 w-4 mr-1" />
            View Details
          </Link>

          {showActions && userProfile?.role === 'carrier' && load.status === 'open' && (
            <button
              onClick={handleStartNegotiation}
              className="btn-primary text-sm flex items-center"
            >
              <MessageSquare className="h-4 w-4 mr-1" />
              Start Negotiation
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoadCard;