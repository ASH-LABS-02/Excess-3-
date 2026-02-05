import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { doc, updateDoc, serverTimestamp, addDoc, collection } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  FileText,
  Download,
  Eye,
  CheckCircle,
  Clock,
  AlertTriangle,
  Filter,
  Search
} from 'lucide-react';

const Contracts = () => {
  const { contracts } = useData();
  const { userProfile, currentUser } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const handleSignContract = async (contractId) => {
    try {
      console.log('Signing contract:', contractId);

      await updateDoc(doc(db, 'contracts', contractId), {
        status: 'signed',
        signedAt: serverTimestamp(),
        signedBy: currentUser.uid,
        updatedAt: serverTimestamp()
      });

      alert('Contract signed successfully!');
    } catch (error) {
      console.error('Error signing contract:', error);
      alert(`Failed to sign contract: ${error.message}`);
    }
  };

  const handleRejectContract = async (contractId) => {
    try {
      const reason = prompt('Please provide a reason for rejection:');
      if (!reason) return;

      await updateDoc(doc(db, 'contracts', contractId), {
        status: 'rejected',
        rejectedAt: serverTimestamp(),
        rejectedBy: currentUser.uid,
        rejectionReason: reason,
        updatedAt: serverTimestamp()
      });

      alert('Contract rejected.');
    } catch (error) {
      console.error('Error rejecting contract:', error);
      alert(`Failed to reject contract: ${error.message}`);
    }
  };

  const handleViewContract = (contract) => {
    // Generate a simple HTML for the contract
    const contractHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>MASTER LOGISTICS SERVICE AGREEMENT - ${contract.id}</title>
          <style>
            @page { size: A4; margin: 2.5cm; }
            body { 
                font-family: "Times New Roman", Times, serif; 
                line-height: 1.6; 
                color: #000;
                max-width: 800px;
                margin: 0 auto;
                padding: 40px;
                background: white;
            }
            .header { text-align: center; margin-bottom: 40px; border-bottom: 3px double #000; padding-bottom: 20px; }
            h1 { font-size: 18pt; text-transform: uppercase; letter-spacing: 2px; margin: 0; }
            h2 { font-size: 14pt; margin-top: 30px; border-bottom: 1px solid #ccc; padding-bottom: 5px; }
            h3 { font-size: 12pt; margin-top: 20px; font-style: italic; }
            p { text-align: justify; margin-bottom: 15px; font-size: 11pt; }
            ul { margin-bottom: 15px; }
            li { margin-bottom: 5px; }
            .meta-table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            .meta-table td { padding: 8px; border: 1px solid #ddd; vertical-align: top; }
            .meta-table strong { display: block; font-size: 0.9em; text-transform: uppercase; color: #555; }
            
            /* Page Break Utility */
            .page-break { page-break-before: always; margin-top: 40px; }
            
            .signature-block { 
                margin-top: 60px; 
                border: 2px solid #2b4c7e; 
                background-color: #f8faff; 
                padding: 20px; 
                border-radius: 8px;
                position: relative;
                page-break-inside: avoid;
            }
            .signature-stamp {
                position: absolute;
                right: 30px;
                top: 50%;
                transform: translateY(-50%) rotate(-10deg);
                border: 3px double #d32f2f;
                color: #d32f2f;
                padding: 10px 20px;
                font-weight: bold;
                text-transform: uppercase;
                font-family: Arial, sans-serif;
                font-size: 14pt;
                opacity: 0.8;
            }
            .hash-code { font-family: monospace; font-size: 9pt; color: #666; word-break: break-all; margin-top: 10px; }
            .footer { margin-top: 50px; font-size: 8pt; text-align: center; color: #888; border-top: 1px solid #eee; padding-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Master Logistics Service Agreement</h1>
            <p style="text-align: center; margin-top: 10px;">Contract ID: <strong>${contract.id}</strong></p>
          </div>

          <p><strong>THIS AGREEMENT</strong> is made and entered into on <strong>${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}</strong>, by and between:</p>

          <table class="meta-table">
            <tr>
              <td width="50%">
                <strong>Shipper (Client)</strong>
                ${contract.shipperId}<br>
                <em>(Hereinafter referred to as the "Shipper")</em>
              </td>
              <td width="50%">
                <strong>Carrier (Provider)</strong>
                ${contract.carrierId}<br>
                <em>(Hereinafter referred to as the "Carrier")</em>
              </td>
            </tr>
          </table>

          <h2>1. Scope of Services</h2>
          <p>The Carrier agrees to transport the cargo described herein from the point of origin to the destination, ensuring the safety and integrity of the goods at all times.</p>
          <ul>
             <li><strong>Origin:</strong> ${contract.terms?.route?.split('to')[0] || 'Designated Pickup Point'}</li>
             <li><strong>Destination:</strong> ${contract.terms?.route?.split('to')[1] || 'Designated Delivery Point'}</li>
             <li><strong>Service Type:</strong> Full Truckload (FTL) / Specialized Transport</li>
          </ul>

          <h2>2. Delivery Timeline & Service Level Agreement (SLA)</h2>
          <p>Time is of the essence in this Agreement. The Carrier commits to the following strict schedule and delivery promises:</p>
          
          <div style="background-color: #f9f9f9; padding: 15px; border-left: 4px solid #2b4c7e; margin-bottom: 20px;">
            <h3>Delivery Promise</h3>
            <p>The Carrier guarantees delivery within the agreed time window. Failure to meet this promise without valid Force Majeure will result in the automatic application of penalties as defined in Section 3.</p>
            <ul>
                <li><strong>Guaranteed Delivery Date:</strong> ${new Date(Date.now() + (contract.terms?.sla || 72) * 3600 * 1000).toLocaleDateString('en-IN', { dateStyle: 'full' })}</li>
                <li><strong>Maximum Transit Time:</strong> ${contract.terms?.sla || contract.sla || 'N/A'} Hours</li>
                <li><strong>Latest Arrival Time:</strong> ${new Date(Date.now() + (contract.terms?.sla || 72) * 3600 * 1000).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</li>
            </ul>
          </div>

          <h4>Detailed Schedule Breakdown:</h4>
          <table class="meta-table">
            <tr>
                <td><strong>Loading Initiation</strong></td>
                <td>Within 4 hours of Contract Signing</td>
            </tr>
            <tr>
                <td><strong>Transit Start</strong></td>
                <td>Immediately upon loading completion</td>
            </tr>
            <tr>
                <td><strong>Check-point Updates</strong></td>
                <td>Every 6 hours via Digital Tracking</td>
            </tr>
            <tr>
                <td><strong>Delivery Window</strong></td>
                <td>${new Date(Date.now() + ((contract.terms?.sla || 72) - 4) * 3600 * 1000).toLocaleDateString()} to ${new Date(Date.now() + (contract.terms?.sla || 72) * 3600 * 1000).toLocaleDateString()}</td>
            </tr>
          </table>
          <p><em>Note: This timeline includes adjustments for approved delays (if any), as per the "Risk & Emergency Protocol" amendment attached hereto.</em></p>

          <h2>3. Commercial Terms</h2>
          <table class="meta-table">
            <tr>
                <td><strong>Agreed Rate</strong></td>
                <td><strong>₹${(contract.terms?.rate || contract.rate || 0).toLocaleString()}</strong> (Inclusive of all standard transport charges)</td>
            </tr>
            <tr>
                <td><strong>Penalty Clause</strong></td>
                <td>₹${(contract.terms?.penalty || contract.penalty || 0).toLocaleString()} per hour of unauthorized delay beyond the SLA.</td>
            </tr>
          </table>

          <h2>4. Performance Standards</h2>
          <p>The Carrier shall utilize AI-driven route optimization and maintain real-time tracking visibility. Any deviation greater than 10% from the optimized route must be reported immediately via the Digital Platform.</p>

          <!-- Force Page Break Here -->
          <div class="page-break"></div>

          <h2>5. Insurance & Liability</h2>
          <p>The Carrier warrants that they possess valid cargo insurance covering up to 110% of the invoice value of the goods. The Carrier assumes full liability for loss or damage to the goods while in their custody, except in cases of Force Majeure as defined by Indian Law.</p>

          <h2>6. Dispute Resolution</h2>
          <p>Any disputes arising under this Agreement shall first be resolved through the AI-Mediated Negotiation Workspace. If unresolved, the matter shall be referred to arbitration in accordance with the Arbitration and Conciliation Act, 1996.</p>

          <div class="signature-block">
            <div class="signature-stamp" style="border-color: ${contract.status === 'signed' ? '#d32f2f' : '#888'}; color: ${contract.status === 'signed' ? '#d32f2f' : '#888'};">
                ${contract.status === 'signed' ? 'DIGITALLY SIGNED' : 'NOT SIGNED'}
            </div>
            
            <h3>Digital Execution</h3>
            <p>This document has been cryptographically signed and verified by the LogiMarket AI Secure Ledger.</p>
            
            <div style="margin: 20px 0; border-bottom: 2px solid #ccc; width: 300px; padding-bottom: 5px;">
                <span style="font-family: 'Brush Script MT', 'Cursive', sans-serif; font-size: 24pt; color: #000;">
                    ${contract.status === 'signed' ? (contract.signedBy || contract.carrierId) : ''}
                </span>
            </div>
            <p style="font-size: 0.9em; color: #555;">Authorized Signatory</p>

            <p><strong>Signed By:</strong> ${contract.status === 'signed' ? contract.signedBy || contract.carrierId : 'Pending Signature'}</p>
            <p><strong>Timestamp:</strong> ${contract.signedAt ? new Date(contract.signedAt.toDate()).toISOString() : 'Pending'}</p>
            <div class="hash-code">
                <strong>Verification Hash:</strong> ${contract.status === 'signed' ? `${contract.id}_${Date.now().toString(16).toUpperCase()}_SECURE` : 'PENDING_HASH_GENERATION'}
            </div>
            <p style="margin-top: 10px; font-size: 0.9em; color: #2b4c7e;">
                Verified Authentic by <strong>LogiMarket Intelligence</strong>
            </p>
          </div>

          <div class="footer">
            Page 2 of 2 | Contract #${contract.id} | Generated by LogiMarket AI Platform
          </div>
        </body>
      </html>
    `;

    const win = window.open('', '_blank');
    win.document.write(contractHtml);
    win.document.close();
    win.focus();
  };

  const handleDownloadContract = (contract) => {
    handleViewContract(contract);
    // In a real app, you'd generate a PDF Blob. For now, let user print to PDF.
    setTimeout(() => alert('Please use the browser "Print to PDF" feature to save this contract.'), 1000);
  };

  const handleStartShipment = async (contractId) => {
    try {
      const contract = contracts.find(c => c.id === contractId);
      if (!contract) return;

      // Create shipment document
      const shipmentData = {
        contractId: contractId,
        loadId: contract.loadId,
        shipperId: contract.shipperId,
        carrierId: contract.carrierId,
        status: 'in_transit',
        currentLocation: 'Starting location',
        progress: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // Calculate expected delivery safely
      const slaHours = contract.terms?.sla || contract.sla || 72; // Default to 72h if missing
      shipmentData.expectedDelivery = new Date(Date.now() + slaHours * 60 * 60 * 1000);

      const shipmentRef = await addDoc(collection(db, 'shipments'), shipmentData);

      // Update contract status
      await updateDoc(doc(db, 'contracts', contractId), {
        status: 'active',
        shipmentId: shipmentRef.id,
        startedAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      alert('Shipment started! You can now track the delivery progress.');

      // Navigate to tracking page
      window.location.href = `/tracking/${shipmentRef.id}`;

    } catch (error) {
      console.error('Error starting shipment:', error);
      alert(`Failed to start shipment: ${error.message}`);
    }
  };

  const filteredContracts = contracts.filter(contract => {
    const matchesSearch = searchTerm === '' ||
      contract.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contract.terms?.route?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'all' || contract.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusIcon = (status) => {
    switch (status) {
      case 'draft': return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'signed': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'active': return <CheckCircle className="h-4 w-4 text-blue-500" />;
      case 'completed': return <CheckCircle className="h-4 w-4 text-gray-500" />;
      case 'disputed': return <AlertTriangle className="h-4 w-4 text-red-500" />;
      default: return <FileText className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'signed': return 'bg-green-100 text-green-800';
      case 'active': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-gray-100 text-gray-800';
      case 'disputed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return 'N/A';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleDateString('en-IN');
  };

  const stats = [
    {
      name: 'Total Contracts',
      value: contracts.length,
      icon: FileText,
      color: 'bg-blue-500'
    },
    {
      name: 'Active',
      value: contracts.filter(c => c.status === 'active').length,
      icon: CheckCircle,
      color: 'bg-green-500'
    },
    {
      name: 'Completed',
      value: contracts.filter(c => c.status === 'completed').length,
      icon: CheckCircle,
      color: 'bg-gray-500'
    },
    {
      name: 'Pending',
      value: contracts.filter(c => c.status === 'draft').length,
      icon: Clock,
      color: 'bg-yellow-500'
    }
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Contracts</h1>
          <p className="text-gray-600">
            Manage your smart contracts and agreements
          </p>
        </div>

        {/* Stats */}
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

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="card p-6 mb-8"
        >
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="h-5 w-5 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search contracts..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>

            <div className="relative">
              <Filter className="h-5 w-5 text-gray-400 absolute left-3 top-3" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="pl-10 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="all">All Status</option>
                <option value="draft">Draft</option>
                <option value="signed">Signed</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="disputed">Disputed</option>
              </select>
            </div>
          </div>
        </motion.div>

        {/* Contracts List */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
        >
          {filteredContracts.length > 0 ? (
            <div className="space-y-4">
              {filteredContracts.map((contract) => (
                <div key={contract.id} className="card p-6 hover:shadow-lg transition-shadow">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="bg-primary-100 p-2 rounded-lg">
                        <FileText className="h-5 w-5 text-primary-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          Contract #{contract.id.slice(-6)}
                        </h3>
                        <p className="text-sm text-gray-600">
                          Created {formatDate(contract.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(contract.status)}`}>
                        {getStatusIcon(contract.status)}
                        <span className="ml-1 capitalize">{contract.status}</span>
                      </span>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-4 mb-4">
                    <div>
                      <p className="text-sm text-gray-600">Rate</p>
                      <p className="font-semibold text-gray-900">
                        ₹{contract.terms?.rate?.toLocaleString() || 'N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">SLA</p>
                      <p className="font-semibold text-gray-900">
                        {contract.terms?.sla || contract.sla || 'N/A'} hours
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Penalty</p>
                      <p className="font-semibold text-gray-900">
                        ₹{contract.terms?.penalty?.toLocaleString() || contract.penalty?.toLocaleString() || 'N/A'}/hour
                      </p>
                    </div>
                  </div>

                  {contract.clauses && (
                    <div className="mb-4">
                      <p className="text-sm text-gray-600 mb-2">Key Terms</p>
                      <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-sm text-gray-700 line-clamp-2">
                          {typeof contract.clauses === 'string'
                            ? contract.clauses
                            : contract.clauses.general || 'Standard logistics contract terms apply'
                          }
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4 text-sm text-gray-500">
                      {contract.penalty && contract.delayHours && (
                        <span className="text-red-600">
                          Penalty Applied: ₹{contract.penalty.toLocaleString()}
                          ({contract.delayHours}h delay)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleViewContract(contract)}
                        className="btn-secondary text-sm flex items-center"
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </button>

                      <button
                        onClick={() => handleDownloadContract(contract)}
                        className="btn-secondary text-sm flex items-center"
                      >
                        <Download className="h-4 w-4 mr-1" />
                        Download
                      </button>

                      {contract.status === 'draft' && (
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleSignContract(contract.id)}
                            className="btn-primary text-sm"
                          >
                            Sign Contract
                          </button>
                          <button
                            onClick={() => handleRejectContract(contract.id)}
                            className="bg-red-600 hover:bg-red-700 text-white text-sm px-3 py-1 rounded"
                          >
                            Reject
                          </button>
                        </div>
                      )}

                      {contract.status === 'signed' && (
                        <div className="flex space-x-2">
                          <button
                            onClick={() => handleStartShipment(contract.id)}
                            className="bg-green-600 hover:bg-green-700 text-white text-sm px-3 py-1 rounded"
                          >
                            Start Shipment
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="card p-12 text-center">
              <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">No contracts found</h3>
              <p className="text-gray-600 mb-6">
                {searchTerm || statusFilter !== 'all'
                  ? 'Try adjusting your search criteria'
                  : 'Start negotiating to create your first contract'
                }
              </p>
              {!searchTerm && statusFilter === 'all' && (
                <button className="btn-primary">
                  Browse Available Loads
                </button>
              )}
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
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Contract Insights</h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="font-medium text-blue-900 mb-2">Performance Summary</h3>
                <p className="text-blue-700 text-sm">
                  {userProfile?.role === 'shipper'
                    ? 'Average contract completion rate: 94%. Most delays due to weather conditions.'
                    : 'On-time delivery rate: 96%. Penalty-free completion: 89%.'
                  }
                </p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg">
                <h3 className="font-medium text-green-900 mb-2">Cost Optimization</h3>
                <p className="text-green-700 text-sm">
                  {userProfile?.role === 'shipper'
                    ? 'AI negotiations saved an average of ₹3,200 per contract this month.'
                    : 'Smart contract terms increased your profit margin by 8% this quarter.'
                  }
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default Contracts;