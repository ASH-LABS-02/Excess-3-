import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { doc, getDoc, onSnapshot, updateDoc, serverTimestamp, addDoc, collection } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import {
  Send,
  Bot,
  User,
  DollarSign,
  Clock,
  FileText,
  CheckCircle,
  AlertCircle
} from 'lucide-react';

const Negotiation = () => {
  const { id } = useParams();
  const { currentUser, userProfile } = useAuth();
  const { sendMessage, createContract } = useData();
  const [negotiation, setNegotiation] = useState(null);
  const [load, setLoad] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [isOffer, setIsOffer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [offerDetails, setOfferDetails] = useState({
    rate: '',
    sla: '',
    penalty: '',
    conditions: ''
  });
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [activeOffer, setActiveOffer] = useState(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!id) return;

    const unsubscribe = onSnapshot(doc(db, 'negotiations', id), async (snapshot) => {
      if (snapshot.exists()) {
        const negotiationData = { id: snapshot.id, ...snapshot.data() };
        setNegotiation(negotiationData);

        // Convert messages object to array and sort by timestamp
        const messagesArray = Object.entries(negotiationData.messages || {})
          .map(([key, message]) => ({ id: key, ...message }))
          .sort((a, b) => {
            const aTime = a.timestamp?.toDate?.() || new Date(a.timestamp);
            const bTime = b.timestamp?.toDate?.() || new Date(b.timestamp);
            return aTime - bTime;
          });

        setMessages(messagesArray);

        // Find active offer (most recent offer that hasn't expired or been responded to)
        const latestOffer = messagesArray
          .filter(msg => msg.isOffer && !msg.responded)
          .pop();

        if (latestOffer) {
          const offerTime = latestOffer.timestamp?.toDate?.() || new Date(latestOffer.timestamp);
          const expiryTime = new Date(offerTime.getTime() + (latestOffer.expiryHours || 24) * 60 * 60 * 1000);

          if (new Date() < expiryTime) {
            setActiveOffer({
              ...latestOffer,
              expiryTime
            });
          }
        }

        // Fetch load details if not already loaded
        if (!load && negotiationData.loadId) {
          const loadDoc = await getDoc(doc(db, 'loads', negotiationData.loadId));
          if (loadDoc.exists()) {
            setLoad({ id: loadDoc.id, ...loadDoc.data() });
          }
        }
      }
    });

    return () => unsubscribe();
  }, [id, load]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || loading) return;

    // Debounce: verify last message wasn't identical and sent < 2s ago
    const lastMsg = messages[messages.length - 1];
    if (lastMsg && lastMsg.sender === currentUser.uid && lastMsg.message === newMessage && (Date.now() - new Date(lastMsg.timestamp.toDate()).getTime() < 2000)) {
      return;
    }

    try {
      setLoading(true);

      const messageData = {
        message: newMessage,
        sender: currentUser.uid,
        senderRole: userProfile.role,
        timestamp: serverTimestamp(),
        isOffer: isOffer,
        isAI: false
      };

      // Add message to negotiation
      const negotiationRef = doc(db, 'negotiations', id);
      await updateDoc(negotiationRef, {
        [`messages.${Date.now()}`]: messageData,
        updatedAt: serverTimestamp()
      });

      console.log('Message sent:', messageData);

      // Clear form
      setNewMessage('');
      setIsOffer(false);

      if (userProfile.role === 'carrier') {
        const lowerMsg = newMessage.toLowerCase();

        // Check for Feasibility Intent (e.g., "Start tomorrow", "reach by")
        // and if it looks like a time proposal
        const timeIntent = lowerMsg.match(/(start|leave|depart|reach|deliver|arrive).*?(\d{1,2}|tomorrow|today)/i);

        if (timeIntent) {
          // New Feature: Feasibility Analysis
          setTimeout(async () => {
            try {
              // Extract times (basic heuristic for demo)
              let startStr = "Tomorrow 9am";
              let endStr = "Tomorrow 9pm";

              if (lowerMsg.includes('start') || lowerMsg.includes('leave')) {
                startStr = newMessage;
                if (lowerMsg.includes('deliver') || lowerMsg.includes('reach')) {
                  // Try to split
                  const parts = newMessage.split(/deliver|reach|arrive/i);
                  if (parts[1]) endStr = parts[1];
                }
              }

              const feasibility = aiService.analyzeDeliveryFeasibility(
                load.pickup,
                load.delivery,
                startStr,
                endStr
              );

              const aiMessageData = {
                message: "I've analyzed your proposed schedule:",
                sender: 'ai',
                senderRole: 'assistant',
                timestamp: serverTimestamp(),
                isOffer: false,
                isAI: true,
                type: 'feasibility_report', // New Type
                data: feasibility
              };

              await updateDoc(negotiationRef, {
                [`messages.${Date.now() + 1}`]: aiMessageData,
                updatedAt: serverTimestamp()
              });

            } catch (error) {
              console.error('Feasibility error', error);
            }
          }, 1500);
        } else {
          // Standard AI Chat Response
          setTimeout(async () => {
            try {
              const aiResponse = generateAIResponse(newMessage, load, isOffer);
              const aiMessageData = {
                message: aiResponse,
                sender: 'ai',
                senderRole: 'assistant',
                timestamp: serverTimestamp(),
                isOffer: false,
                isAI: true
              };

              await updateDoc(negotiationRef, {
                [`messages.${Date.now() + 1}`]: aiMessageData,
                updatedAt: serverTimestamp()
              });
            } catch (error) {
              console.error('Error sending AI response:', error);
            }
          }, 2000);
        }
      }

    } catch (error) {
      console.error('Error sending message:', error);
      alert(`Failed to send message: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Submit structured offer
  const handleSubmitOffer = async () => {
    if (!offerDetails.rate || !offerDetails.sla) {
      alert('Please fill in rate and SLA');
      return;
    }

    try {
      setLoading(true);

      const offerMessage = `
📋 FORMAL OFFER

💰 Rate: ₹${parseInt(offerDetails.rate).toLocaleString()}
⏱️ SLA: ${offerDetails.sla} hours
⚠️ Penalty: ₹${offerDetails.penalty || 500}/hour delay
${offerDetails.conditions ? `📝 Conditions: ${offerDetails.conditions}` : ''}

⏰ Valid for 24 hours
      `.trim();

      const messageData = {
        message: offerMessage,
        sender: currentUser.uid,
        senderRole: userProfile.role,
        timestamp: serverTimestamp(),
        isOffer: true,
        isAI: false,
        offerDetails: {
          rate: parseInt(offerDetails.rate),
          sla: parseInt(offerDetails.sla),
          penalty: parseInt(offerDetails.penalty) || 500,
          conditions: offerDetails.conditions
        },
        expiryHours: 24,
        responded: false
      };

      const negotiationRef = doc(db, 'negotiations', id);
      await updateDoc(negotiationRef, {
        [`messages.${Date.now()}`]: messageData,
        lastOfferRate: parseInt(offerDetails.rate),
        updatedAt: serverTimestamp()
      });

      // Clear form
      setOfferDetails({ rate: '', sla: '', penalty: '', conditions: '' });
      setShowOfferForm(false);

    } catch (error) {
      console.error('Error submitting offer:', error);
      alert(`Failed to submit offer: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Accept active offer
  const handleAcceptOffer = async () => {
    if (!activeOffer) return;

    try {
      setLoading(true);

      const acceptMessage = `✅ OFFER ACCEPTED\n\nI accept the terms of your offer. Let's proceed with the contract.`;

      const messageData = {
        message: acceptMessage,
        sender: currentUser.uid,
        senderRole: userProfile.role,
        timestamp: serverTimestamp(),
        isOffer: false,
        isAI: false,
        acceptedOfferId: activeOffer.id
      };

      const negotiationRef = doc(db, 'negotiations', id);
      await updateDoc(negotiationRef, {
        [`messages.${Date.now()}`]: messageData,
        [`messages.${activeOffer.id}.responded`]: true,
        [`messages.${activeOffer.id}.responseType`]: 'accepted',
        status: 'agreed',
        agreedTerms: activeOffer.offerDetails,
        updatedAt: serverTimestamp()
      });

      setActiveOffer(null);

      // Auto-create contract
      setTimeout(() => {
        handleCreateContract();
      }, 1000);

    } catch (error) {
      console.error('Error accepting offer:', error);
      alert(`Failed to accept offer: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Reject active offer
  const handleRejectOffer = async (reason = '') => {
    if (!activeOffer) return;

    try {
      setLoading(true);

      const rejectMessage = `❌ OFFER REJECTED\n\n${reason || 'I cannot accept these terms. Let me make a counter-offer.'}`;

      const messageData = {
        message: rejectMessage,
        sender: currentUser.uid,
        senderRole: userProfile.role,
        timestamp: serverTimestamp(),
        isOffer: false,
        isAI: false,
        rejectedOfferId: activeOffer.id
      };

      const negotiationRef = doc(db, 'negotiations', id);
      await updateDoc(negotiationRef, {
        [`messages.${Date.now()}`]: messageData,
        [`messages.${activeOffer.id}.responded`]: true,
        [`messages.${activeOffer.id}.responseType`]: 'rejected',
        updatedAt: serverTimestamp()
      });

      setActiveOffer(null);
      setShowOfferForm(true); // Show counter-offer form

    } catch (error) {
      console.error('Error rejecting offer:', error);
      alert(`Failed to reject offer: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Generate AI response based on message context
  const generateAIResponse = (message, load, isOffer) => {
    const lowerMessage = message.toLowerCase();

    // 1. Handle Offers
    if (isOffer) {
      return `Offer received. Analyzing... Rate slightly ${Math.random() > 0.5 ? 'competitive' : 'high'}. Can we adjust SLA to ${load.sla + 12}h for better pricing?`;
    }

    // 2. Handle Greetings
    if (lowerMessage.match(/^(hi|hello|hey|greetings|hai)/)) {
      return `Hello. AI Assistant ready. Load: ${load.pickup} -> ${load.delivery}. How can I help?`;
    }

    // 3. Handle Safety / Route
    if (lowerMessage.includes('safe') || lowerMessage.includes('route') || lowerMessage.includes('road')) {
      return `Route: NH44 (Safest). Status: Minor roadworks near border. Rec: Day-time driving.`;
    }

    // 4. Handle Urgency
    if (lowerMessage.includes('urgent') || lowerMessage.includes('fast') || lowerMessage.includes('immediate')) {
      return `Urgent Delivery: <${load.sla - 4}h possible with double-driver. Cost: +15-20%. Proceed?`;
    }

    // 5. Handle Rate/Price
    if (lowerMessage.includes('price') || lowerMessage.includes('rate') || lowerMessage.includes('₹') || lowerMessage.includes('money') || lowerMessage.includes('cost') || lowerMessage.includes('budget')) {
      if (lowerMessage.includes('how') || lowerMessage.includes('why') || lowerMessage.includes('calc') || lowerMessage.includes('breakdown')) {
        const baseRate = Math.floor(load.budget * 0.7);
        const fuel = Math.floor(load.budget * 0.1);
        const difficulty = Math.floor(load.budget * 0.05);
        return `Cost Breakdown:\nBase: ₹${baseRate}\nFuel: ₹${fuel}\nDifficulty: ₹${difficulty}\nTotal: ₹${baseRate + fuel + difficulty}`;
      }
      // Handle requests for lower/higher price
      if (lowerMessage.includes('reduce') || lowerMessage.includes('lower') || lowerMessage.includes('less') || lowerMessage.includes('discount')) {
        return `We can consider a slight reduction if you can improve the SLA. Can you do ${load.sla - 4} hours?`;
      }
      const suggestedRate = Math.floor(load.budget * (0.85 + Math.random() * 0.1));
      return `Market rate: ₹${suggestedRate.toLocaleString()}. Includes fuel & route difficulty. Thoughts?`;
    }

    // 6. Handle Dissatisfaction / Counter
    if (lowerMessage.includes('no') || lowerMessage.includes('not satisfied') || lowerMessage.includes('bad') || lowerMessage.includes('unfair') || lowerMessage.includes('high') || lowerMessage.includes('counter')) {
      if (lowerMessage.includes('counter') || lowerMessage.includes('offer')) {
        return "Please submit your formal counter-offer using the 'Make Offer' button above. We will review it immediately.";
      }
      return `Apologies. usage: Please propose a fair rate using the Offer tool.`;
    }

    // 7. Handle SLA/Time
    if (lowerMessage.includes('sla') || lowerMessage.includes('time') || lowerMessage.includes('delivery') || lowerMessage.includes('when')) {
      return `SLA: ${load.sla + 6}-${load.sla + 12} hrs. Accounts for traffic/weather.`;
    }

    // 8. Handle Weather
    if (lowerMessage.includes('weather') || lowerMessage.includes('rain') || lowerMessage.includes('storm')) {
      if (lowerMessage.includes('where') || lowerMessage.includes('which area') || lowerMessage.includes('location') || lowerMessage.includes('exact') || lowerMessage.includes('extra') || lowerMessage.includes('detail')) {
        return `Rain Risks:\n1) Industrial belt (50km from delivery)\n2) Ghat section (20km)\nVisibility: 500m. Caution advised.`;
      }
      return `Forecast: Scattered showers. Rec: +2hr SLA buffer.`;
    }

    // 9. Handle Load Details
    if (lowerMessage.includes('weight') || lowerMessage.includes('cargo') || lowerMessage.includes('load') || lowerMessage.includes('what')) {
      return `Load: ${load.cargoType}, ${load.weight}kg.\nReq: ${load.requirements || 'Standard'}.\nBudget: ₹${load.budget?.toLocaleString()}.`;
    }

    // Default Fallback
    return `I understand. To move forward, please use the "Make Offer" button to set your terms formally.`;
  };

  const handleCreateContract = async () => {
    try {
      setLoading(true);

      // Extract terms from the latest offer or use default terms
      const latestOffer = messages
        .filter(msg => msg.isOffer)
        .pop();

      let terms;
      if (latestOffer) {
        terms = {
          rate: extractRateFromMessage(latestOffer.message),
          sla: extractSLAFromMessage(latestOffer.message),
          penalty: extractPenaltyFromMessage(latestOffer.message)
        };
      } else {
        // Use default terms based on load
        terms = {
          rate: Math.floor(load.budget * 0.9),
          sla: load.sla + 6,
          penalty: 500
        };
      }

      console.log('Creating contract with terms:', terms);

      // Create contract document
      const contractData = {
        negotiationId: id,
        loadId: load.id,
        shipperId: negotiation.shipperId,
        carrierId: negotiation.carrierId,
        terms: terms,
        status: 'draft',
        clauses: generateContractClauses(terms, load),
        penaltyRules: generatePenaltyRules(terms),
        sla: terms.sla,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const contractRef = await addDoc(collection(db, 'contracts'), contractData);
      console.log('Contract created:', contractRef.id);

      // Update negotiation status
      await updateDoc(doc(db, 'negotiations', id), {
        status: 'contract_created',
        contractId: contractRef.id,
        updatedAt: serverTimestamp()
      });

      alert('Contract created successfully! Both parties can now review and sign.');

      // Navigate to contracts page
      window.location.href = '/contracts';

    } catch (error) {
      console.error('Error creating contract:', error);
      alert(`Failed to create contract: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Delay Workflow Handlers
  const handleSendDelayRequest = async (feasibilityData) => {
    try {
      setLoading(true);
      const requestMsg = {
        message: `⚠️ DELAY REQUEST\n\nReason: ${feasibilityData.reason}\nRecommended: Start ${feasibilityData.suggestions[0]}\nEst. Time: ${feasibilityData.estimatedTime} hours`,
        sender: currentUser.uid,
        senderRole: userProfile.role,
        timestamp: serverTimestamp(),
        isOffer: false,
        isAI: false,
        type: 'delay_request',
        data: feasibilityData,
        responded: false
      };

      const negotiationRef = doc(db, 'negotiations', id);
      await updateDoc(negotiationRef, {
        [`messages.${Date.now()}`]: requestMsg,
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      console.error("Error sending delay request", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelayResponse = async (messageId, status) => {
    try {
      setLoading(true);
      const negotiationRef = doc(db, 'negotiations', id);

      // 1. Mark request as responded
      await updateDoc(negotiationRef, {
        [`messages.${messageId}.responded`]: true,
        [`messages.${messageId}.responseStatus`]: status,
        updatedAt: serverTimestamp()
      });

      // 2. Send System Confirmation
      const confirmMsg = status === 'approved'
        ? `✅ Delay Approved by Shipper. SLA updated to reflect new timeline.`
        : `❌ Delay Request Rejected. Please adhere to original schedule or negotiate terms.`;

      await updateDoc(negotiationRef, {
        [`messages.${Date.now()}`]: {
          message: confirmMsg,
          sender: 'system',
          senderRole: 'system',
          timestamp: serverTimestamp(),
          type: 'system_notification'
        }
      });

    } catch (error) {
      console.error("Error responding to delay", error);
    } finally {
      setLoading(false);
    }
  };

  // Generate contract clauses

  // Generate contract clauses
  const generateContractClauses = (terms, load) => {
    return {
      general: `This logistics service agreement is between the Shipper and Carrier for the transportation of ${load.cargoType} cargo from ${load.pickup} to ${load.delivery}.`,
      rate: `The agreed transportation rate is ₹${terms.rate.toLocaleString()} for the complete shipment of ${load.weight}kg.`,
      sla: `Delivery must be completed within ${terms.sla} hours from pickup time. Any delay beyond this timeframe will incur penalties.`,
      penalty: `Late delivery penalty is ₹${terms.penalty} per hour of delay beyond the agreed SLA.`,
      cargo: `Cargo type: ${load.cargoType}. Special requirements: ${load.requirements || 'Standard handling procedures apply'}.`,
      insurance: `Carrier maintains comprehensive cargo insurance. Any damage or loss will be compensated as per insurance terms.`,
      weather: `Weather-related delays exceeding 2 hours will be considered for SLA extension upon mutual agreement.`
    };
  };

  // Generate penalty rules
  const generatePenaltyRules = (terms) => {
    return {
      delayPenalty: terms.penalty,
      maxPenalty: terms.rate * 0.1, // Max 10% of total rate
      gracePeriod: 1, // 1 hour grace period
      weatherException: true,
      forceMajeure: true
    };
  };


  const extractRateFromMessage = (message) => {
    const rateMatch = message.match(/₹([\d,]+)/);
    return rateMatch ? parseInt(rateMatch[1].replace(/,/g, '')) : load?.budget || 0;
  };

  const extractSLAFromMessage = (message) => {
    const slaMatch = message.match(/(\d+)\s*hours?/i);
    return slaMatch ? parseInt(slaMatch[1]) : load?.sla || 24;
  };

  const extractPenaltyFromMessage = (message) => {
    const penaltyMatch = message.match(/penalty.*?₹([\d,]+)/i);
    return penaltyMatch ? parseInt(penaltyMatch[1].replace(/,/g, '')) : 500;
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getSenderIcon = (sender, senderRole) => {
    if (sender === 'ai') return <Bot className="h-5 w-5 text-blue-500" />;
    if (senderRole === 'shipper') return <User className="h-5 w-5 text-green-500" />;
    return <User className="h-5 w-5 text-purple-500" />;
  };

  const getSenderName = (sender, senderRole) => {
    if (sender === 'ai') return 'AI Assistant';
    if (senderRole === 'shipper') return 'Shipper';
    return 'Carrier';
  };

  if (!negotiation || !load) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="h-96 bg-gray-200 rounded"></div>
        </div>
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
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Negotiation: {load.title || `Load #${load.id.slice(-6)}`}
          </h1>
          <div className="flex items-center space-x-4 text-sm text-gray-600">
            <span>Status: {negotiation.status}</span>
            <span>•</span>
            <span>{load.pickup} → {load.delivery}</span>
            <span>•</span>
            <span>Budget: ₹{load.budget?.toLocaleString()}</span>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Chat Area */}
          <div className="lg:col-span-3">
            <div className="card h-96 flex flex-col">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.sender === currentUser.uid ? 'justify-end' : 'justify-start'
                      }`}
                  >
                    <div
                      className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${message.sender === currentUser.uid
                        ? 'bg-primary-600 text-white'
                        : message.sender === 'ai'
                          ? 'bg-blue-100 text-blue-900'
                          : 'bg-gray-100 text-gray-900'
                        } ${message.isOffer ? 'border-2 border-yellow-400' : ''}`}
                    >
                      <div className="flex items-center space-x-2 mb-1">
                        {getSenderIcon(message.sender, message.senderRole)}
                        <span className="text-xs font-medium">
                          {getSenderName(message.sender, message.senderRole)}
                        </span>
                        {message.isOffer && (
                          <span className="bg-yellow-500 text-white text-xs px-2 py-0.5 rounded-full">
                            OFFER
                          </span>
                        )}
                      </div>
                      {message.type === 'feasibility_report' && message.data ? (
                        <div className="bg-white p-3 rounded-lg border border-gray-200 mt-2 shadow-sm w-full max-w-sm">
                          <div className={`flex items-center justify-between mb-2 pb-2 border-b ${message.data.status === 'green' ? 'border-green-100' :
                            message.data.status === 'red' ? 'border-red-100' : 'border-yellow-100'
                            }`}>
                            <div className="flex items-center">
                              {message.data.status === 'green' ? <CheckCircle className="h-5 w-5 text-green-500 mr-2" /> :
                                message.data.status === 'red' ? <AlertCircle className="h-5 w-5 text-red-500 mr-2" /> :
                                  <AlertCircle className="h-5 w-5 text-yellow-500 mr-2" />}
                              <span className={`font-bold ${message.data.status === 'green' ? 'text-green-700' :
                                message.data.status === 'red' ? 'text-red-700' : 'text-yellow-700'
                                }`}>
                                {message.data.status === 'green' ? 'Feasible Plan' :
                                  message.data.status === 'red' ? 'Not Feasible' : 'Moderate Risk'}
                              </span>
                            </div>
                            <span className="text-xs text-gray-500">{message.data.distance} km</span>
                          </div>

                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Route:</span>
                              <span className="font-semibold text-xs">{message.data.meta?.route || 'Standard'}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Est. Time:</span>
                              <span className="font-semibold">{message.data.estimatedTime} hours</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Window:</span>
                              <span className="font-semibold">{message.data.availableWindow} hours</span>
                            </div>

                            {/* Enhanced Weather Badges */}
                            <div className="flex gap-2">
                              <span className="text-xs px-2 py-0.5 bg-gray-100 rounded text-gray-600">
                                Start: {message.data.meta?.weatherStart || 'Unknown'}
                              </span>
                              <span className="text-xs px-2 py-0.5 bg-gray-100 rounded text-gray-600">
                                End: {message.data.meta?.weatherEnd || 'Unknown'}
                              </span>
                            </div>

                            {/* Risks */}
                            {message.data.risks.length > 0 && (
                              <div className="mt-2 pt-2 border-t border-gray-100">
                                <p className="text-xs font-semibold text-gray-500 mb-1">Detected Risks:</p>
                                {message.data.risks.map((risk, i) => (
                                  <div key={i} className="flex items-start text-xs text-red-600 mb-1">
                                    <span className="mr-1">•</span>
                                    {risk.text}
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="bg-gray-50 p-2 rounded text-xs text-gray-700 mt-2">
                              "{message.data.reason}"
                            </div>

                            {/* Actions */}
                            <div className="flex flex-wrap gap-2 mt-2">
                              {message.data.suggestions.map((sug, i) => (
                                <button key={i} className="text-xs bg-white border border-gray-300 px-2 py-1 rounded hover:bg-gray-50">
                                  {sug}
                                </button>
                              ))}
                              {/* Delay Request Action */}
                              {message.data.status !== 'green' && currentUser.uid === negotiation.carrierId && (
                                <button
                                  onClick={() => handleSendDelayRequest(message.data)}
                                  className="text-xs bg-red-100 text-red-700 border border-red-200 px-3 py-1 rounded hover:bg-red-200 font-medium w-full mt-1"
                                >
                                  ⚠️ Send Delay Approval Request
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : message.type === 'delay_request' ? (
                        <div className="bg-red-50 p-3 rounded-lg border border-red-200 mt-2 shadow-sm w-full max-w-sm">
                          <div className="flex items-center mb-2">
                            <Clock className="h-5 w-5 text-red-600 mr-2" />
                            <h4 className="font-bold text-red-900">Delay Approval Request</h4>
                          </div>
                          <p className="text-sm text-red-800 mb-2 whitespace-pre-line">{message.message}</p>

                          {message.responded ? (
                            <div className={`mt-2 p-2 rounded text-center text-sm font-bold ${message.responseStatus === 'approved' ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-800'
                              }`}>
                              {message.responseStatus === 'approved' ? '✅ Request Approved' : '❌ Request Rejected'}
                            </div>
                          ) : (
                            userProfile.role === 'shipper' ? (
                              <div className="flex gap-2 mt-3">
                                <button
                                  onClick={() => handleDelayResponse(message.id, 'approved')}
                                  className="flex-1 bg-green-600 text-white text-xs py-2 rounded hover:bg-green-700 font-bold"
                                >
                                  Approve Delay
                                </button>
                                <button
                                  onClick={() => handleDelayResponse(message.id, 'rejected')}
                                  className="flex-1 bg-white border border-red-300 text-red-700 text-xs py-2 rounded hover:bg-red-50"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <div className="mt-2 text-xs text-center text-gray-500 italic">
                                Waiting for shipper approval...
                              </div>
                            )
                          )}
                        </div>
                      ) : (
                        <p className="text-sm">{message.message}</p>
                      )}

                      <p className="text-xs opacity-75 mt-1">
                        {formatTimestamp(message.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              <div className="border-t p-4">
                <form onSubmit={handleSendMessage} className="flex space-x-2">
                  <div className="flex-1">
                    <textarea
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Type your message..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                      rows={2}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage(e);
                        }
                      }}
                    />
                    <div className="flex items-center mt-2">
                      <label className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          checked={isOffer}
                          onChange={(e) => setIsOffer(e.target.checked)}
                          className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                        />
                        <span className="text-sm text-gray-600">Mark as offer</span>
                      </label>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading || !newMessage.trim()}
                    className="btn-primary flex items-center px-4 py-2 self-start"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Load Summary */}
            <div className="card p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Load Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Weight:</span>
                  <span className="font-medium">{load.weight} kg</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">SLA:</span>
                  <span className="font-medium">{load.sla} hours</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Budget:</span>
                  <span className="font-medium">₹{load.budget?.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Type:</span>
                  <span className="font-medium capitalize">{load.cargoType}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="card p-4">
              <h3 className="font-semibold text-gray-900 mb-3">Quick Actions</h3>

              {/* Active Offer Display */}
              {activeOffer && activeOffer.sender !== currentUser.uid && (
                <div className="mb-4 p-3 bg-yellow-50 border-2 border-yellow-400 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-yellow-900">Active Offer</span>
                    <span className="text-xs text-yellow-700">
                      Expires: {new Date(activeOffer.expiryTime).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="text-sm space-y-1 mb-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Rate:</span>
                      <span className="font-bold text-green-600">
                        ₹{activeOffer.offerDetails?.rate?.toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">SLA:</span>
                      <span className="font-medium">{activeOffer.offerDetails?.sla}h</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Penalty:</span>
                      <span className="font-medium">₹{activeOffer.offerDetails?.penalty}/h</span>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={handleAcceptOffer}
                      disabled={loading}
                      className="flex-1 bg-green-600 hover:bg-green-700 text-white text-sm py-2 rounded flex items-center justify-center"
                    >
                      <CheckCircle className="h-4 w-4 mr-1" />
                      Accept
                    </button>
                    <button
                      onClick={() => handleRejectOffer()}
                      disabled={loading}
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm py-2 rounded flex items-center justify-center"
                    >
                      <AlertCircle className="h-4 w-4 mr-1" />
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Offer Form */}
              {showOfferForm ? (
                <div className="space-y-3 mb-4 p-3 bg-blue-50 rounded-lg">
                  <h4 className="font-medium text-blue-900">Make an Offer</h4>
                  <div>
                    <label className="text-xs text-gray-600">Rate (₹)</label>
                    <input
                      type="number"
                      value={offerDetails.rate}
                      onChange={(e) => setOfferDetails({ ...offerDetails, rate: e.target.value })}
                      placeholder={`Suggested: ₹${Math.floor(load?.budget * 0.9)}`}
                      className="w-full px-3 py-2 border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600">SLA (hours)</label>
                    <input
                      type="number"
                      value={offerDetails.sla}
                      onChange={(e) => setOfferDetails({ ...offerDetails, sla: e.target.value })}
                      placeholder={load?.sla}
                      className="w-full px-3 py-2 border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600">Penalty (₹/hour)</label>
                    <input
                      type="number"
                      value={offerDetails.penalty}
                      onChange={(e) => setOfferDetails({ ...offerDetails, penalty: e.target.value })}
                      placeholder="500"
                      className="w-full px-3 py-2 border rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600">Conditions (optional)</label>
                    <textarea
                      value={offerDetails.conditions}
                      onChange={(e) => setOfferDetails({ ...offerDetails, conditions: e.target.value })}
                      placeholder="e.g., Payment on delivery, Fuel surcharge included"
                      className="w-full px-3 py-2 border rounded text-sm"
                      rows={2}
                    />
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={handleSubmitOffer}
                      disabled={loading}
                      className="flex-1 btn-primary text-sm"
                    >
                      Submit Offer
                    </button>
                    <button
                      onClick={() => setShowOfferForm(false)}
                      className="flex-1 btn-secondary text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    onClick={() => setShowOfferForm(true)}
                    className="w-full btn-primary text-sm flex items-center justify-center"
                  >
                    <DollarSign className="h-4 w-4 mr-2" />
                    Make Offer
                  </button>

                  <button
                    onClick={() => setNewMessage('Can we discuss the delivery timeline and any special requirements?')}
                    className="w-full btn-secondary text-sm flex items-center justify-center"
                  >
                    <Clock className="h-4 w-4 mr-2" />
                    Ask Questions
                  </button>

                  {negotiation?.status === 'agreed' && (
                    <button
                      onClick={handleCreateContract}
                      disabled={loading}
                      className="w-full bg-green-600 hover:bg-green-700 text-white text-sm py-2 rounded flex items-center justify-center"
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      Generate Contract
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* AI Suggestions */}
            <div className="card p-4">
              <h3 className="font-semibold text-gray-900 mb-3">AI Suggestions</h3>
              <div className="space-y-3 text-sm">
                <div className="bg-blue-50 p-3 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <Bot className="h-4 w-4 text-blue-500 mt-0.5" />
                    <div>
                      <p className="text-blue-900 font-medium">Market Rate</p>
                      <p className="text-blue-700">
                        Current market rate for this route is ₹{Math.floor(load.budget * 0.85)}-₹{Math.floor(load.budget * 0.95)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-yellow-50 p-3 rounded-lg">
                  <div className="flex items-start space-x-2">
                    <AlertCircle className="h-4 w-4 text-yellow-500 mt-0.5" />
                    <div>
                      <p className="text-yellow-900 font-medium">Weather Alert</p>
                      <p className="text-yellow-700">
                        Light rain expected. Consider 2-hour SLA buffer.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Negotiation;