import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import aiService from '../services/aiService';
import {
    X,
    MessageSquare,
    Check,
    AlertCircle,
    ArrowRight,
    Brain,
    Loader,
    Calendar,
    MapPin,
    DollarSign,
    Package,
    Send,
    Sparkles,
    Edit2,
    Truck,
    Clock
} from 'lucide-react';

const AIChatLoadCreator = ({ isOpen, onClose, onCreateLoad }) => {
    const [messages, setMessages] = useState([]);
    const [inputValue, setInputValue] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    // Load State
    const [loadData, setLoadData] = useState({
        pickup: '',
        delivery: '',
        budget: null,
        cargoType: '',
        sla: 24,
        weight: '',
        quantity: 1,
        penalty: '',
        gracePeriod: '',
        title: ''
    });

    // Conversation State
    const [editingField, setEditingField] = useState(null);
    const [waitingForField, setWaitingForField] = useState(null); // New state for context
    const [isConfirmed, setIsConfirmed] = useState(false);
    const messagesEndRef = useRef(null);

    const REQUIRED_FIELDS = ['pickup', 'delivery', 'budget', 'cargoType'];

    // Initialize Chat
    useEffect(() => {
        if (isOpen) {
            setMessages([
                {
                    id: 1,
                    sender: 'ai',
                    text: "Hi! I'm your logistics AI. Describe your load (e.g., '5 trucks from Chennai to Bangalore, ₹50k')",
                    type: 'text'
                }
            ]);
            setLoadData({
                pickup: '',
                delivery: '',
                budget: null,
                cargoType: '',
                sla: 24,
                weight: '',
                quantity: 1,
                penalty: '',
                gracePeriod: '',
                title: ''
            });
            setEditingField(null);
            setWaitingForField(null);
            setIsConfirmed(false);
            setInputValue('');
        }
    }, [isOpen]);

    // Auto-scroll
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isTyping]);


    const processAIResponse = async (userText) => {
        setIsTyping(true);

        // Prepare history for AI
        const history = messages.map(m => ({
            role: m.sender === 'user' ? 'user' : 'assistant',
            content: m.text
        }));
        history.push({ role: 'user', content: userText });

        try {
            // Call AI Service
            // Pass context if we were waiting for a specific field explanation, 
            // though the LLM usually infers this from history.
            const result = await aiService.parseLoadDetails(history, loadData);

            setLoadData(result.extractedData);

            // AI Response
            const responseMsg = {
                text: result.message,
                type: result.missingFields.length === 0 ? 'summary' : 'question',
                sender: 'ai',
                data: result.missingFields.length === 0 ? result.extractedData : null,
                suggestions: result.suggestions
            };

            setMessages(prev => [...prev, { id: Date.now(), ...responseMsg }]);

        } catch (error) {
            console.error("AI Error", error);
            setMessages(prev => [...prev, {
                id: Date.now(),
                sender: 'ai',
                text: "I'm having trouble connecting to the brain. Please try again.",
                type: 'text'
            }]);
        }

        setIsTyping(false);
    };

    const handleSendMessage = (text = inputValue) => {
        if (!text.trim()) return;

        // Check for confirmation commands
        const lowerText = text.toLowerCase().trim();
        if ((lowerText === 'create' || lowerText === 'confirm' || lowerText === 'post') &&
            loadData.pickup && loadData.delivery && loadData.budget) { // Basic validation check
            handleConfirm();
            return;
        }

        setMessages(prev => [...prev, { id: Date.now(), sender: 'user', text }]);
        setInputValue('');
        processAIResponse(text);
    };

    const handleEditField = (field) => {
        setEditingField(field);
        setMessages(prev => [...prev, {
            id: Date.now(),
            sender: 'ai',
            text: `Okay, what should be the new ${field === 'cargoType' ? 'Cargo Type' : field}?`,
            type: 'text'
        }]);
    };

    const handleConfirm = () => {
        onCreateLoad(loadData);
        onClose();
    };

    const handleSuggestionClick = (suggestion) => {
        // Special logic for validation suggestions
        if (suggestion === 'Change to 24h') {
            setLoadData(prev => ({ ...prev, sla: 24 }));
            handleSendMessage("Change SLA to 24 hours"); // Simulate user confirming
        } else if (suggestion === 'Keep 20h') {
            handleSendMessage("Keep it as is");
        } else if (suggestion.toLowerCase() === 'create') {
            handleConfirm();
        } else {
            handleSendMessage(suggestion);
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-50 overflow-y-auto">
                <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:block sm:p-0">
                    <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75" onClick={onClose} />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="inline-block w-full max-w-2xl bg-white shadow-xl rounded-2xl relative flex flex-col h-[650px] overflow-hidden"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white z-10">
                            <div className="flex items-center">
                                <div className="p-2 bg-purple-100 rounded-full mr-3">
                                    <Brain className="h-6 w-6 text-purple-600" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900">AI Assistant</h3>
                                    <p className="text-sm text-gray-500">Conversational Load Creation</p>
                                </div>
                            </div>
                            <button onClick={onClose} className="text-gray-400 hover:text-gray-500 focus:outline-none">
                                <X className="w-6 h-6" />
                            </button>
                        </div>

                        {/* Chat Area */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
                            {messages.map((msg) => (
                                <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>

                                    {/* Avatar for AI */}
                                    {msg.sender === 'ai' && (
                                        <div className="flex-shrink-0 mr-3 mt-1">
                                            <div className="h-8 w-8 bg-purple-100 rounded-full flex items-center justify-center">
                                                <Sparkles className="h-4 w-4 text-purple-600" />
                                            </div>
                                        </div>
                                    )}

                                    <div className={`max-w-[85%] space-y-2`}>
                                        {/* Text Bubble */}
                                        {(msg.type === 'text' || msg.type === 'question' || msg.type === 'validation' || !msg.type) && (
                                            <div className={`rounded-2xl px-5 py-3 shadow-sm ${msg.sender === 'user'
                                                ? 'bg-purple-600 text-white rounded-br-none'
                                                : 'bg-white border border-gray-200 text-gray-800 rounded-bl-none'
                                                }`}>
                                                <p className="text-sm leading-relaxed">{msg.text}</p>
                                            </div>
                                        )}

                                        {/* Summary Card */}
                                        {msg.type === 'summary' && (
                                            <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden w-80">
                                                <div className="bg-purple-50 px-4 py-3 border-b border-purple-100 flex justify-between items-center">
                                                    <span className="font-semibold text-purple-900 text-sm">Load Summary</span>
                                                    <span className="text-xs text-purple-600 bg-purple-100 px-2 py-0.5 rounded-full">Ready</span>
                                                </div>
                                                <div className="p-4 space-y-3">
                                                    <div className="flex justify-between items-center group cursor-pointer hover:bg-gray-50 p-1 rounded" onClick={() => handleEditField('pickup')}>
                                                        <div className="flex items-center text-sm text-gray-700">
                                                            <MapPin className="h-4 w-4 mr-2 text-gray-400" />
                                                            <span className="font-medium">{msg.data.pickup}</span>
                                                        </div>
                                                        <Edit2 className="h-3 w-3 text-gray-300 group-hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-all" />
                                                    </div>
                                                    <div className="flex justify-between items-center group cursor-pointer hover:bg-gray-50 p-1 rounded" onClick={() => handleEditField('delivery')}>
                                                        <div className="flex items-center text-sm text-gray-700">
                                                            <MapPin className="h-4 w-4 mr-2 text-gray-400" />
                                                            <span className="font-medium">{msg.data.delivery}</span>
                                                        </div>
                                                        <Edit2 className="h-3 w-3 text-gray-300 group-hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-all" />
                                                    </div>
                                                    <div className="flex justify-between items-center group cursor-pointer hover:bg-gray-50 p-1 rounded" onClick={() => handleEditField('budget')}>
                                                        <div className="flex items-center text-sm text-gray-700">
                                                            <DollarSign className="h-4 w-4 mr-2 text-gray-400" />
                                                            <span className="font-medium">₹{msg.data.budget?.toLocaleString()}</span>
                                                        </div>
                                                        <Edit2 className="h-3 w-3 text-gray-300 group-hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-all" />
                                                    </div>
                                                    <div className="flex justify-between items-center group cursor-pointer hover:bg-gray-50 p-1 rounded" onClick={() => handleEditField('cargoType')}>
                                                        <div className="flex items-center text-sm text-gray-700">
                                                            <Package className="h-4 w-4 mr-2 text-gray-400" />
                                                            <span className="font-medium">{msg.data.quantity}x {msg.data.cargoType}</span>
                                                        </div>
                                                        <Edit2 className="h-3 w-3 text-gray-300 group-hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-all" />
                                                    </div>
                                                    <div className="flex justify-between items-center group cursor-pointer hover:bg-gray-50 p-1 rounded" onClick={() => handleEditField('sla')}>
                                                        <div className="flex items-center text-sm text-gray-700">
                                                            <Clock className="h-4 w-4 mr-2 text-gray-400" />
                                                            <span className="font-medium">{msg.data.sla} Hours</span>
                                                        </div>
                                                        <Edit2 className="h-3 w-3 text-gray-300 group-hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-all" />
                                                    </div>
                                                    {msg.data.penalty && (
                                                        <div className="flex justify-between items-center group cursor-pointer hover:bg-gray-50 p-1 rounded" onClick={() => handleEditField('penalty')}>
                                                            <div className="flex items-center text-sm text-gray-700">
                                                                <AlertCircle className="h-4 w-4 mr-2 text-gray-400" />
                                                                <span className="font-medium">Penalty: {msg.data.penalty}</span>
                                                            </div>
                                                            <Edit2 className="h-3 w-3 text-gray-300 group-hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-all" />
                                                        </div>
                                                    )}
                                                    {msg.data.gracePeriod && (
                                                        <div className="flex justify-between items-center group cursor-pointer hover:bg-gray-50 p-1 rounded" onClick={() => handleEditField('gracePeriod')}>
                                                            <div className="flex items-center text-sm text-gray-700">
                                                                <Clock className="h-4 w-4 mr-2 text-gray-400" />
                                                                <span className="font-medium">Grace: {msg.data.gracePeriod}</span>
                                                            </div>
                                                            <Edit2 className="h-3 w-3 text-gray-300 group-hover:text-purple-500 opacity-0 group-hover:opacity-100 transition-all" />
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="p-3 bg-gray-50 border-t border-gray-100">
                                                    <button
                                                        onClick={handleConfirm}
                                                        className="w-full bg-purple-600 hover:bg-purple-700 text-white font-medium py-2 rounded-lg flex items-center justify-center transition-colors shadow-sm"
                                                    >
                                                        <Check className="h-4 w-4 mr-2" />
                                                        Confirm & Create
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {/* Suggestions Area within Message */}
                                        {msg.suggestions && (
                                            <div className="flex flex-wrap gap-2 mt-2">
                                                {msg.suggestions.map((sug, idx) => (
                                                    <button
                                                        key={idx}
                                                        onClick={() => handleSuggestionClick(sug)}
                                                        className="text-xs bg-white border border-purple-200 text-purple-700 px-3 py-1.5 rounded-full hover:bg-purple-50 transition-colors"
                                                    >
                                                        {sug}
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                    </div>
                                </div>
                            ))}

                            {isTyping && (
                                <div className="flex justify-start">
                                    <div className="flex-shrink-0 mr-3 mt-1">
                                        <div className="h-8 w-8 bg-purple-100 rounded-full flex items-center justify-center">
                                            <Sparkles className="h-4 w-4 text-purple-600" />
                                        </div>
                                    </div>
                                    <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-none px-4 py-3 shadow-sm">
                                        <Loader className="h-4 w-4 text-purple-600 animate-spin" />
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Input Area */}
                        <div className="p-4 bg-white border-t border-gray-200">
                            <div className="flex items-center gap-2">
                                <input
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                                    placeholder={editingField ? `Enter new ${editingField}...` : "Type your message..."}
                                    className="flex-1 border-gray-300 rounded-full focus:ring-purple-500 focus:border-purple-500 px-4 py-2"
                                    disabled={isTyping}
                                    autoFocus
                                />
                                <button
                                    onClick={() => handleSendMessage()}
                                    disabled={!inputValue.trim() || isTyping}
                                    className="p-2 bg-purple-600 text-white rounded-full hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                                >
                                    <Send className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </div>
        </AnimatePresence>
    );
};

export default AIChatLoadCreator;
