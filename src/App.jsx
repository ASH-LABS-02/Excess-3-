import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import ShipperDashboard from './pages/ShipperDashboard';
import CarrierDashboard from './pages/CarrierDashboard';
import LoadDetails from './pages/LoadDetails';
import Negotiation from './pages/Negotiation';
import NegotiationsList from './pages/NegotiationsList';
import Contracts from './pages/Contracts';
import Tracking from './pages/Tracking';

function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <Router future={{ v7_relativeSplatPath: true }}>
          <div className="min-h-screen bg-gray-50">
            <Navbar />
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route
                path="/shipper/dashboard"
                element={
                  <ProtectedRoute role="shipper">
                    <ShipperDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/carrier/dashboard"
                element={
                  <ProtectedRoute role="carrier">
                    <CarrierDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/load/:id"
                element={
                  <ProtectedRoute>
                    <LoadDetails />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/negotiation/:id"
                element={
                  <ProtectedRoute>
                    <Negotiation />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/negotiations"
                element={
                  <ProtectedRoute>
                    <NegotiationsList />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/contracts"
                element={
                  <ProtectedRoute>
                    <Contracts />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/tracking/:id"
                element={
                  <ProtectedRoute>
                    <Tracking />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </div>
        </Router>
      </DataProvider>
    </AuthProvider>
  );
}

export default App;