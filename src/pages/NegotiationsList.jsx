import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import {
    Search,
    Filter,
    MessageSquare,
    Clock,
    CheckCircle,
    AlertCircle,
    ChevronRight
} from 'lucide-react';

const NegotiationsList = () => {
    const { negotiations, loads } = useData();
    const { userProfile } = useAuth();
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');

    // Helper to get load details for a negotiation
    const getLoadDetails = (loadId) => {
        return loads.find(load => load.id === loadId) || {};
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'active': return 'bg-green-100 text-green-800';
            case 'completed': return 'bg-blue-100 text-blue-800';
            case 'cancelled': return 'bg-red-100 text-red-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const formatTime = (timestamp) => {
        if (!timestamp) return '';
        const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
        // Return relative time or formatted date
        const now = new Date();
        const diff = now - date;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));

        if (days === 0) {
            return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } else if (days < 7) {
            return `${days}d ago`;
        }
        return date.toLocaleDateString();
    };

    const filteredNegotiations = negotiations.filter(negotiation => {
        const load = getLoadDetails(negotiation.loadId);
        const matchesSearch = (load.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (load.pickup || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (load.delivery || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = filterStatus === 'all' || negotiation.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Your Negotiations</h1>
                    <p className="text-gray-600 mt-2">Manage ongoing and past discussions</p>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-200 mb-6 flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
                    <input
                        type="text"
                        placeholder="Search by load, pickup, or delivery..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                </div>
                <div className="flex items-center space-x-4">
                    <div className="relative">
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="pl-4 pr-10 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 appearance-none bg-white"
                        >
                            <option value="all">All Statuses</option>
                            <option value="active">Active</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                        </select>
                        <Filter className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4 pointer-events-none" />
                    </div>
                </div>
            </div>

            {/* List */}
            <div className="space-y-4">
                {filteredNegotiations.length > 0 ? (
                    filteredNegotiations.map((negotiation) => {
                        const load = getLoadDetails(negotiation.loadId);
                        const lastMessageKey = Object.keys(negotiation.messages || {}).sort().pop();
                        const lastMessage = negotiation.messages?.[lastMessageKey];

                        return (
                            <motion.div
                                key={negotiation.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow p-6"
                            >
                                <Link to={`/negotiation/${negotiation.id}`} className="block">
                                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center space-x-3 mb-1">
                                                <h3 className="text-lg font-semibold text-gray-900 truncate">
                                                    {load.title || `Load #${load.id?.slice(-6) || 'Unknown'}`}
                                                </h3>
                                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(negotiation.status)}`}>
                                                    {negotiation.status?.toUpperCase() || 'UNKNOWN'}
                                                </span>
                                            </div>
                                            <div className="flex items-center text-sm text-gray-500 mb-2">
                                                <span>{load.pickup || 'N/A'}</span>
                                                <span className="mx-2">→</span>
                                                <span>{load.delivery || 'N/A'}</span>
                                            </div>
                                            {lastMessage && (
                                                <div className="flex items-center text-sm text-gray-600 bg-gray-50 p-2 rounded max-w-2xl">
                                                    <MessageSquare className="h-4 w-4 mr-2 text-gray-400 flex-shrink-0" />
                                                    <span className="truncate">
                                                        <span className="font-medium mr-1">
                                                            {lastMessage.sender === userProfile?.uid ? 'You' : 'Counterparty'}:
                                                        </span>
                                                        {lastMessage.message}
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="mt-4 md:mt-0 flex flex-col items-end space-y-2 ml-4">
                                            <div className="flex items-center text-xs text-gray-500">
                                                <Clock className="h-3 w-3 mr-1" />
                                                {formatTime(negotiation.updatedAt)}
                                            </div>
                                            <ChevronRight className="h-5 w-5 text-gray-400" />
                                        </div>
                                    </div>
                                </Link>
                            </motion.div>
                        );
                    })
                ) : (
                    <div className="text-center py-12 bg-white rounded-lg border border-gray-200 border-dashed">
                        <MessageSquare className="mx-auto h-12 w-12 text-gray-300" />
                        <h3 className="mt-2 text-sm font-medium text-gray-900">No negotiations found</h3>
                        <p className="mt-1 text-sm text-gray-500">
                            {searchTerm || filterStatus !== 'all'
                                ? 'Try adjusting your search or filters'
                                : 'Start a negotiation from the Load Board'}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default NegotiationsList;
