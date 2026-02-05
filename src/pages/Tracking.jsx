import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  MapPin, 
  Truck, 
  Clock, 
  AlertTriangle, 
  CheckCircle,
  Cloud,
  Navigation,
  Phone,
  MessageSquare
} from 'lucide-react';

const Tracking = () => {
  const { id } = useParams();
  const [shipment, setShipment] = useState(null);
  const [loading, setLoading] = useState(true);

  // Mock data - in real app, fetch from Firebase
  useEffect(() => {
    const mockShipment = {
      id: id,
      contractId: 'contract_123',
      status: 'in_transit',
      currentLocation: 'Pune, Maharashtra',
      progress: 65,
      estimatedArrival: new Date(Date.now() + 6 * 60 * 60 * 1000), // 6 hours from now
      route: {
        origin: 'Mumbai, Maharashtra',
        destination: 'Bangalore, Karnataka',
        distance: 840,
        estimatedDuration: 12
      },
      driver: {
        name: 'Rajesh Kumar',
        phone: '+91 98765 43210',
        rating: 4.8,
        vehicleNumber: 'MH 12 AB 1234'
      },
      timeline: [
        {
          status: 'picked_up',
          location: 'Mumbai, Maharashtra',
          timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000),
          description: 'Shipment picked up from origin'
        },
        {
          status: 'in_transit',
          location: 'Pune, Maharashtra',
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
          description: 'Passed through Pune checkpoint'
        },
        {
          status: 'estimated',
          location: 'Bangalore, Karnataka',
          timestamp: new Date(Date.now() + 6 * 60 * 60 * 1000),
          description: 'Expected delivery'
        }
      ],
      weather: {
        current: 'Clear',
        risk: 'low',
        temperature: 28,
        conditions: 'Sunny with light winds'
      },
      alerts: [
        {
          type: 'info',
          message: 'Traffic is light on current route',
          timestamp: new Date(Date.now() - 30 * 60 * 1000)
        }
      ]
    };

    setTimeout(() => {
      setShipment(mockShipment);
      setLoading(false);
    }, 1000);
  }, [id]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'picked_up': return 'bg-blue-100 text-blue-800';
      case 'in_transit': return 'bg-yellow-100 text-yellow-800';
      case 'delivered': return 'bg-green-100 text-green-800';
      case 'delayed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'picked_up': return <CheckCircle className="h-4 w-4 text-blue-500" />;
      case 'in_transit': return <Truck className="h-4 w-4 text-yellow-500" />;
      case 'delivered': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'delayed': return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default: return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  const formatTime = (date) => {
    return date.toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-6"></div>
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 h-96 bg-gray-200 rounded"></div>
            <div className="h-96 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!shipment) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Shipment Not Found</h1>
        <p className="text-gray-600">The requested shipment could not be found.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Shipment Tracking
          </h1>
          <div className="flex items-center space-x-4">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(shipment.status)}`}>
              {getStatusIcon(shipment.status)}
              <span className="ml-1 capitalize">{shipment.status.replace('_', ' ')}</span>
            </span>
            <span className="text-gray-600">ID: {shipment.id}</span>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Tracking Area */}
          <div className="lg:col-span-2 space-y-6">
            {/* Progress Bar */}
            <div className="card p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Route Progress</h2>
                <span className="text-sm text-gray-600">{shipment.progress}% Complete</span>
              </div>
              
              <div className="relative">
                <div className="flex justify-between text-sm text-gray-600 mb-2">
                  <span>{shipment.route.origin}</span>
                  <span>{shipment.route.destination}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div 
                    className="bg-primary-600 h-3 rounded-full transition-all duration-500"
                    style={{ width: `${shipment.progress}%` }}
                  ></div>
                </div>
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>0 km</span>
                  <span>{shipment.route.distance} km</span>
                </div>
              </div>

              <div className="mt-4 grid md:grid-cols-2 gap-4">
                <div className="flex items-center space-x-2">
                  <MapPin className="h-4 w-4 text-blue-500" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">Current Location</p>
                    <p className="text-sm text-gray-600">{shipment.currentLocation}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Clock className="h-4 w-4 text-green-500" />
                  <div>
                    <p className="text-sm font-medium text-gray-900">ETA</p>
                    <p className="text-sm text-gray-600">{formatTime(shipment.estimatedArrival)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Map Placeholder */}
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Live Map</h2>
              <div className="bg-gray-100 rounded-lg h-64 flex items-center justify-center">
                <div className="text-center">
                  <Navigation className="h-12 w-12 text-gray-400 mx-auto mb-2" />
                  <p className="text-gray-600">Interactive map would be integrated here</p>
                  <p className="text-sm text-gray-500">Google Maps / Mapbox integration</p>
                </div>
              </div>
            </div>

            {/* Timeline */}
            <div className="card p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Shipment Timeline</h2>
              <div className="space-y-4">
                {shipment.timeline.map((event, index) => (
                  <div key={index} className="flex items-start space-x-3">
                    <div className={`p-2 rounded-full ${
                      event.status === 'estimated' ? 'bg-gray-100' : 'bg-primary-100'
                    }`}>
                      {getStatusIcon(event.status)}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-gray-900">{event.description}</p>
                          <p className="text-sm text-gray-600">{event.location}</p>
                        </div>
                        <span className="text-sm text-gray-500">
                          {formatTime(event.timestamp)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Driver Info */}
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Driver Information</h3>
              <div className="space-y-4">
                <div className="flex items-center space-x-3">
                  <div className="bg-primary-100 p-2 rounded-full">
                    <Truck className="h-5 w-5 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{shipment.driver.name}</p>
                    <p className="text-sm text-gray-600">Rating: {shipment.driver.rating}/5</p>
                  </div>
                </div>
                
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Vehicle:</span>
                    <span className="font-medium">{shipment.driver.vehicleNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Phone:</span>
                    <span className="font-medium">{shipment.driver.phone}</span>
                  </div>
                </div>

                <div className="flex space-x-2">
                  <button className="flex-1 btn-primary text-sm flex items-center justify-center">
                    <Phone className="h-4 w-4 mr-1" />
                    Call
                  </button>
                  <button className="flex-1 btn-secondary text-sm flex items-center justify-center">
                    <MessageSquare className="h-4 w-4 mr-1" />
                    Message
                  </button>
                </div>
              </div>
            </div>

            {/* Weather Info */}
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Weather Conditions</h3>
              <div className="space-y-3">
                <div className="flex items-center space-x-3">
                  <Cloud className="h-5 w-5 text-blue-500" />
                  <div>
                    <p className="font-medium text-gray-900">{shipment.weather.current}</p>
                    <p className="text-sm text-gray-600">{shipment.weather.temperature}°C</p>
                  </div>
                </div>
                
                <p className="text-sm text-gray-600">{shipment.weather.conditions}</p>
                
                <div className={`px-3 py-2 rounded-lg ${
                  shipment.weather.risk === 'low' ? 'bg-green-50 text-green-800' :
                  shipment.weather.risk === 'medium' ? 'bg-yellow-50 text-yellow-800' :
                  'bg-red-50 text-red-800'
                }`}>
                  <p className="text-sm font-medium">
                    {shipment.weather.risk === 'low' ? 'Low' :
                     shipment.weather.risk === 'medium' ? 'Medium' : 'High'} Weather Risk
                  </p>
                </div>
              </div>
            </div>

            {/* Alerts */}
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Alerts & Updates</h3>
              <div className="space-y-3">
                {shipment.alerts.map((alert, index) => (
                  <div key={index} className={`p-3 rounded-lg ${
                    alert.type === 'info' ? 'bg-blue-50 text-blue-800' :
                    alert.type === 'warning' ? 'bg-yellow-50 text-yellow-800' :
                    'bg-red-50 text-red-800'
                  }`}>
                    <p className="text-sm">{alert.message}</p>
                    <p className="text-xs opacity-75 mt-1">
                      {formatTime(alert.timestamp)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="card p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="space-y-2">
                <button className="w-full btn-secondary text-sm">
                  Download POD
                </button>
                <button className="w-full btn-secondary text-sm">
                  Share Tracking Link
                </button>
                <button className="w-full btn-secondary text-sm">
                  Report Issue
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Tracking;