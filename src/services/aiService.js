// Real AI service using OpenAI API
import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase';

class AIService {
  constructor() {
    // Initialize Firebase Functions
    this.generateCarrierSuggestionsCallable = httpsCallable(functions, 'generateCarrierSuggestions');
    this.analyzeLoadProfitabilityCallable = httpsCallable(functions, 'analyzeLoadProfitability');
    this.generateNegotiationStrategyCallable = httpsCallable(functions, 'generateNegotiationStrategy');
    this.predictMarketTrendsCallable = httpsCallable(functions, 'predictMarketTrends');
    this.parseLoadDetailsCallable = httpsCallable(functions, 'parseLoadDetails');
  }

  // Helper to validate and enforce required fields
  validateMissingFields(data) {
    const required = ['pickup', 'delivery', 'pickupDate', 'deliveryDate', 'budget', 'cargoType', 'weight'];
    const missing = required.filter(f => !data[f]);

    // Generate next question if needed (Fallback)
    let message = '';
    if (missing.length > 0) {
      const next = missing[0];
      const questions = {
        pickup: "Could you specify the pickup city?",
        delivery: "Where is this load going?",
        pickupDate: "When should the load be picked up? (DD-MM-YYYY)",
        deliveryDate: "When is the expected delivery date?",
        budget: "Do you have a target rate or budget in mind?",
        cargoType: "What kind of cargo are you shipping?",
        weight: "What is the approximate weight (in tons/kg)?",
        penalty: "Is there a penalty for delay? (e.g., ₹2000 per day)",
        gracePeriod: "Is there a grace period for loading/unloading? (e.g., 4 hours)"
      };
      message = questions[next] || `Please provide details for ${next}.`;
    }

    return { missing, message };
  }

  // Parse chat history to extract load details using OpenAI directly
  async parseLoadDetails(history, currentData) {
    const apiKey = import.meta.env.VITE_OPENAI_API_KEY;

    if (!apiKey) {
      console.warn('No OpenAI API Key found (VITE_OPENAI_API_KEY). Using generic fallback.');
      return this.getLocalLoadParsing(history, currentData);
    }

    // Cost Optimization 1: Simple duplicate request caching
    const lastMsg = history[history.length - 1]?.content || '';
    const cacheKey = `${history.length}-${lastMsg.slice(-50)}`;

    if (this._lastCacheKey === cacheKey && this._lastCacheResponse) {
      console.log('Returning cached AI response to save costs.');
      return this._lastCacheResponse;
    }

    try {
      console.log('Calling OpenAI API directly (Optimized for Cost)...');

      // Cost Optimization 2: Minified System Prompt to save input tokens
      // We keep the essential JSON structure and rules but remove verbose explanations.
      const systemPrompt = `You are an AI logistics assistant. Extract load details to JSON.
      JSON Format: {
        "extractedData": { "pickup": "City, State", "delivery": "City, State", "pickupDate": null, "deliveryDate": null, "budget": null, "penalty": null, "gracePeriod": null, "cargoType": null, "weight": null, "sla": 24, "quantity": 1 },
        "missingFields": ["list", "of", "missing"],
        "message": "Natural language question for ONE missing field",
        "suggestions": ["Short", "Options"]
      }
      Rules:
      1. Ask for ONE missing field. 
      2. Dates to YYYY-MM-DD.
      3. Priority: Pickup->Delivery->Dates->Cargo->Weight.
      Current Data: ${JSON.stringify(currentData)}`;

      // Cost Optimization 3: Truncate History
      // Only send the last 6 messages. Old context is rarely needed for extracting *current* missing fields.
      const recentHistory = history.slice(-6);

      // Cost Optimization 4: Use gpt-4o-mini
      const openAIResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          response_format: { type: "json_object" },
          messages: [
            { role: 'system', content: systemPrompt },
            ...recentHistory
          ],
          temperature: 0.2,
          max_tokens: 300 // Limit output tokens
        })
      });

      if (!openAIResponse.ok) throw new Error(`OpenAI API Error: ${openAIResponse.statusText}`);

      const data = await openAIResponse.json();
      const content = data.choices[0].message.content;

      const cleanContent = content.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleanContent);

      const validation = this.validateMissingFields(parsed.extractedData);

      if (validation.missing.length > 0) {
        parsed.missingFields = validation.missing;
        if (parsed.message.toLowerCase().includes('ready') || parsed.message.toLowerCase().includes('summary') || !parsed.message) {
          parsed.message = validation.message;
        }
      } else {
        // Force 'Create' suggestion if everything is ready
        parsed.suggestions = ['Create', 'Edit Details'];
      }

      // Update Cache
      this._lastCacheKey = cacheKey;
      this._lastCacheResponse = parsed;

      return parsed;

    } catch (error) {
      console.error('AI parsing failed, using local fallback:', error);
      return this.getLocalLoadParsing(history, currentData);
    }
  }

  // AI Feasibility Analysis (New Feature)
  analyzeDeliveryFeasibility(pickup, delivery, startStr, endStr) {
    console.log(`Analyzing feasibility: ${pickup} -> ${delivery}, ${startStr} to ${endStr}`);

    // 1. Enhanced Mock Distance Matrix & Routes
    const routeData = {
      'chennai-bangalore': { km: 350, route: 'NH48 (Via Vellore)' },
      'bangalore-chennai': { km: 350, route: 'NH48 (Via Vellore)' },
      'mumbai-delhi': { km: 1400, route: 'NH48 (Via Vadodara)' },
      'delhi-mumbai': { km: 1400, route: 'NH48 (Via Vadodara)' },
      'hyderabad-bangalore': { km: 570, route: 'NH44 (Via Kurnool)' },
      'bangalore-hyderabad': { km: 570, route: 'NH44 (Via Kurnool)' }
    };

    // Normalize keys
    const p = pickup?.toLowerCase().replace(/ /g, '') || '';
    const d = delivery?.toLowerCase().replace(/ /g, '') || '';
    const key = Object.keys(routeData).find(k => k.includes(p) && k.includes(d));

    const distance = key ? routeData[key].km : 500;
    const recommendedRoute = key ? routeData[key].route : 'NH44 (Standard Highway)';

    // 2. Logic: Time Calculation
    // Avg Speed: 50 km/h (Truck) + 2 hours loading/unloading
    const avgSpeed = 50;
    const loadingTime = 2;
    const requiredDrivingHours = distance / avgSpeed;
    const totalRequiredHours = requiredDrivingHours + loadingTime;

    // 3. Time Window Parsing (Regex for "6am", "6 PM", etc.)
    const parseTime = (str) => {
      // Mock parser: Assume "Start tomorrow 6am" -> Date object
      // For this demo, we'll try to extract simple hours or default to known mock logic
      const now = new Date();
      if (str.toLowerCase().includes('tomorrow')) now.setDate(now.getDate() + 1);

      const timeMatch = str.match(/(\d+)\s*(am|pm)/i);
      let hour = 9; // Default 9am
      if (timeMatch) {
        hour = parseInt(timeMatch[1]);
        if (timeMatch[2].toLowerCase() === 'pm' && hour < 12) hour += 12;
        if (timeMatch[2].toLowerCase() === 'am' && hour === 12) hour = 0;
      }
      now.setHours(hour, 0, 0, 0);
      return now;
    };

    const startTime = parseTime(startStr || "Tomorrow 9am");
    const endTime = parseTime(endStr || "Tomorrow 9pm"); // Default if fails

    // Force end time to be after start (handle overnight mock)
    if (endTime <= startTime) endTime.setDate(endTime.getDate() + 1);

    const availableHours = (endTime - startTime) / (1000 * 60 * 60);

    // 4. Enhanced Feasibility & Risk Logic
    let status = 'green';
    let riskLevel = 'Low';
    let risks = [];
    let suggestions = [];
    let reason = '';

    // Mock Weather (Specific to locations)
    const weathers = ['Clear', 'Cloudy', 'Rainy', 'Stormy'];
    // Random deterministic based on city name length to be semi-consistent or just random
    const weatherStart = weathers[Math.floor(Math.random() * weathers.length)];
    const weatherEnd = weathers[Math.floor(Math.random() * weathers.length)];
    const isTraffic = Math.floor(Math.random() * 10) > 6;

    // Risk Analysis
    if (weatherStart === 'Rainy' || weatherStart === 'Stormy') {
      risks.push({ type: 'Weather', text: `Heavy rain at pickup (${pickup}). +2h delay.` });
    }
    if (weatherEnd === 'Rainy' || weatherEnd === 'Stormy') {
      risks.push({ type: 'Weather', text: `Storm alert at delivery (${delivery}). Caution.` });
    }
    if (isTraffic) {
      risks.push({ type: 'Traffic', text: 'Heavy congestion on highway. +1h delay.' });
    }

    // Adjust required time
    let adjustedRequired = totalRequiredHours;
    if (risks.length > 0) adjustedRequired += (risks.length * 1.5);

    // Check Window vs Required
    if (availableHours < adjustedRequired) {
      status = 'red';
      riskLevel = 'High';
      reason = `Impossible: Need ${adjustedRequired.toFixed(1)}h, only ${availableHours.toFixed(1)}h available.`;
      suggestions = ['Extend deadline', 'Start earlier', 'Request Delay Approval'];
    } else if (availableHours < adjustedRequired + 4) {
      status = 'yellow';
      riskLevel = 'Moderate';
      reason = `Tight Schedule: Only ${(availableHours - adjustedRequired).toFixed(1)}h buffer.`;
      suggestions = ['Monitor weather', 'Drive safely', 'Request Delay Approval'];
    } else {
      reason = 'Feasible: Good time buffer.';
    }

    return {
      feasible: status === 'green',
      status: status,
      distance: distance,
      estimatedTime: Math.ceil(adjustedRequired),
      availableWindow: availableHours.toFixed(1),
      risks: risks,
      suggestions: suggestions,
      reason: reason,
      meta: {
        weatherStart,
        weatherEnd,
        traffic: isTraffic ? 'Heavy' : 'Normal',
        route: recommendedRoute
      }
    };
  }

  async getCarrierSuggestions(carrierProfile, availableLoads) {
    try {
      console.log('Getting AI suggestions for carrier...');

      const result = await this.generateCarrierSuggestionsCallable({
        carrierProfile: {
          company: carrierProfile.company || 'Unknown Carrier',
          serviceRegions: carrierProfile.serviceRegions || ['Maharashtra', 'Karnataka'],
          trucks: carrierProfile.trucks || ['Default Truck'],
          ratings: carrierProfile.ratings || 4.5,
          onTimeScore: carrierProfile.onTimeScore || 95
        },
        availableLoads: availableLoads.slice(0, 5).map(load => ({
          id: load.id,
          pickup: load.pickup,
          delivery: load.delivery,
          cargoType: load.cargoType,
          weight: load.weight,
          budget: load.budget,
          sla: load.sla,
          requirements: load.requirements
        })),
        requestType: 'load_recommendations'
      });

      return result.data;
    } catch (error) {
      if (error.code === 'unavailable' || error.message.includes('Failed to fetch') || error.message.includes('CONNECTION_REFUSED')) {
        console.log('Backend offline (Connection Refused). Switching to local AI suggestions.');
      } else {
        console.error('Error getting AI suggestions:', error);
      }
      // Fallback to local AI suggestions if cloud function fails
      return this.getLocalAISuggestions(carrierProfile, availableLoads);
    }
  }

  // Analyze load profitability using AI
  async analyzeLoadProfitability(load, carrierProfile) {
    try {
      const result = await this.analyzeLoadProfitabilityCallable({
        load,
        carrierProfile,
        marketData: {
          fuelPrice: 95, // Current fuel price per liter
          tollCosts: this.estimateTollCosts(load.pickup, load.delivery),
          competitionLevel: 'medium'
        }
      });

      return result.data;
    } catch (error) {
      console.error('Error analyzing profitability:', error);
      return this.getLocalProfitabilityAnalysis(load, carrierProfile);
    }
  }

  // Generate negotiation strategy using AI
  async generateNegotiationStrategy(load, carrierProfile, marketContext) {
    try {
      const result = await this.generateNegotiationStrategyCallable({
        load,
        carrierProfile,
        marketContext,
        negotiationGoals: ['maximize_profit', 'minimize_risk', 'build_relationship']
      });

      return result.data;
    } catch (error) {
      console.error('Error generating negotiation strategy:', error);
      return this.getLocalNegotiationStrategy(load, carrierProfile);
    }
  }

  // Predict market trends
  async predictMarketTrends(route, timeframe = '7days') {
    try {
      const result = await this.predictMarketTrendsCallable({
        route,
        timeframe,
        factors: ['weather', 'demand', 'fuel_prices', 'seasonal_trends']
      });

      return result.data;
    } catch (error) {
      console.error('Error predicting market trends:', error);
      return this.getLocalMarketTrends(route);
    }
  }

  // Fallback local AI suggestions (when cloud functions are not available)
  getLocalAISuggestions(carrierProfile, availableLoads) {
    const suggestions = [];

    availableLoads.forEach(load => {
      const score = this.calculateLoadScore(load, carrierProfile);
      const profitability = this.estimateProfitability(load);
      const risk = this.assessRisk(load);

      if (score > 0.7) {
        suggestions.push({
          type: 'high_priority',
          loadId: load.id,
          title: `High-value opportunity: ${load.title}`,
          reason: `This load matches your service regions and offers good profitability (${profitability.margin}% margin).`,
          suggestedAction: 'Bid aggressively with competitive pricing',
          estimatedProfit: profitability.estimatedProfit,
          riskLevel: risk.level,
          confidence: 0.85
        });
      } else if (score > 0.5) {
        suggestions.push({
          type: 'moderate_priority',
          loadId: load.id,
          title: `Consider this load: ${load.title}`,
          reason: `Decent opportunity with moderate profit potential.`,
          suggestedAction: 'Negotiate for better terms or bundle with other loads',
          estimatedProfit: profitability.estimatedProfit,
          riskLevel: risk.level,
          confidence: 0.65
        });
      }
    });

    // Add market insights
    suggestions.push({
      type: 'market_insight',
      title: 'Market Trend Alert',
      reason: 'Electronics shipments are seeing 15% higher rates this week due to festival season demand.',
      suggestedAction: 'Focus on electronics loads for better margins',
      confidence: 0.75
    });

    return {
      suggestions: suggestions.slice(0, 5), // Top 5 suggestions
      marketInsights: this.getLocalMarketInsights(),
      timestamp: new Date().toISOString()
    };
  }

  // Calculate load score based on carrier profile
  calculateLoadScore(load, carrierProfile) {
    let score = 0.5; // Base score

    // Service region match
    if (carrierProfile.serviceRegions?.some(region =>
      load.pickup.includes(region) || load.delivery.includes(region))) {
      score += 0.2;
    }

    // Cargo type preference
    if (carrierProfile.preferredCargoTypes?.includes(load.cargoType)) {
      score += 0.15;
    }

    // Budget vs expected rate
    const expectedRate = this.estimateMarketRate(load);
    if (load.budget >= expectedRate * 0.9) {
      score += 0.15;
    }

    // SLA feasibility
    const estimatedTime = this.estimateTransitTime(load.pickup, load.delivery);
    if (load.sla >= estimatedTime * 1.2) {
      score += 0.1;
    }

    return Math.min(score, 1.0);
  }

  // Estimate profitability
  estimateProfitability(load) {
    const distance = this.estimateDistance(load.pickup, load.delivery);
    const fuelCost = (distance / 4) * 95; // 4km per liter, ₹95 per liter
    const tollCost = this.estimateTollCosts(load.pickup, load.delivery);
    const driverCost = (load.sla / 24) * 2000; // ₹2000 per day
    const maintenanceCost = distance * 2; // ₹2 per km

    const totalCost = fuelCost + tollCost + driverCost + maintenanceCost;
    const estimatedProfit = load.budget - totalCost;
    const margin = (estimatedProfit / load.budget) * 100;

    return {
      estimatedProfit: Math.round(estimatedProfit),
      margin: Math.round(margin),
      breakdown: {
        fuel: Math.round(fuelCost),
        toll: Math.round(tollCost),
        driver: Math.round(driverCost),
        maintenance: Math.round(maintenanceCost)
      }
    };
  }

  // Assess risk factors
  assessRisk(load) {
    let riskScore = 0.2; // Base risk

    // Cargo type risk
    const highRiskCargo = ['chemicals', 'fragile', 'electronics'];
    if (highRiskCargo.includes(load.cargoType)) {
      riskScore += 0.2;
    }

    // SLA tightness
    const estimatedTime = this.estimateTransitTime(load.pickup, load.delivery);
    if (load.sla < estimatedTime * 1.1) {
      riskScore += 0.3;
    }

    // Route difficulty
    const routeRisk = this.assessRouteRisk(load.pickup, load.delivery);
    riskScore += routeRisk;

    const level = riskScore < 0.3 ? 'low' : riskScore < 0.6 ? 'medium' : 'high';

    return {
      score: Math.min(riskScore, 1.0),
      level,
      factors: this.getRiskFactors(load)
    };
  }

  // Helper methods
  estimateDistance(pickup, delivery) {
    // Simplified distance estimation
    const routes = {
      'Mumbai-Bangalore': 840,
      'Mumbai-Chennai': 1030,
      'Mumbai-Hyderabad': 625,
      'Pune-Bangalore': 560,
      'Pune-Chennai': 870
    };

    const routeKey = `${pickup.split(',')[0]}-${delivery.split(',')[0]}`;
    return routes[routeKey] || 500; // Default 500km
  }

  estimateTransitTime(pickup, delivery) {
    const distance = this.estimateDistance(pickup, delivery);
    return Math.ceil(distance / 60); // 60 km/hour average
  }

  estimateTollCosts(pickup, delivery) {
    const distance = this.estimateDistance(pickup, delivery);
    return Math.round(distance * 1.5); // ₹1.5 per km average toll
  }

  estimateMarketRate(load) {
    const distance = this.estimateDistance(load.pickup, load.delivery);
    const baseRate = distance * 25; // ₹25 per km base rate

    // Cargo type multiplier
    const multipliers = {
      'electronics': 1.3,
      'chemicals': 1.4,
      'food': 1.2,
      'textiles': 1.0,
      'general': 1.0
    };

    return Math.round(baseRate * (multipliers[load.cargoType] || 1.0));
  }

  assessRouteRisk(pickup, delivery) {
    // Simplified route risk assessment
    const highRiskRoutes = ['Mumbai-Goa', 'Delhi-Srinagar'];
    const routeKey = `${pickup.split(',')[0]}-${delivery.split(',')[0]}`;

    return highRiskRoutes.includes(routeKey) ? 0.3 : 0.1;
  }

  getRiskFactors(load) {
    const factors = [];

    if (['chemicals', 'fragile'].includes(load.cargoType)) {
      factors.push('High-value/fragile cargo');
    }

    const estimatedTime = this.estimateTransitTime(load.pickup, load.delivery);
    if (load.sla < estimatedTime * 1.1) {
      factors.push('Tight delivery schedule');
    }

    if (load.requirements?.toLowerCase().includes('temperature')) {
      factors.push('Special handling requirements');
    }

    return factors;
  }

  getLocalMarketInsights() {
    return {
      trends: [
        'Electronics shipments up 15% this week',
        'Fuel prices stable at ₹95/liter',
        'High demand on Mumbai-Bangalore route'
      ],
      recommendations: [
        'Focus on electronics loads for better margins',
        'Consider bundling smaller loads',
        'Negotiate fuel surcharge for long routes'
      ]
    };
  }

  getLocalNegotiationStrategy(load, carrierProfile) {
    const profitability = this.estimateProfitability(load);
    const marketRate = this.estimateMarketRate(load);

    return {
      suggestedRate: Math.round(marketRate * 0.95),
      negotiationPoints: [
        `Market rate for this route is ₹${marketRate.toLocaleString()}`,
        `Your estimated profit: ₹${profitability.estimatedProfit.toLocaleString()}`,
        'Consider asking for fuel surcharge if distance > 500km',
        'Negotiate for advance payment if shipper is new'
      ],
      strategy: profitability.margin > 20 ? 'competitive' : 'aggressive',
      confidence: 0.75
    };
  }

  getLocalMarketTrends(route) {
    return {
      priceDirection: Math.random() > 0.5 ? 'up' : 'stable',
      demandLevel: 'high',
      competitionLevel: 'medium',
      forecast: 'Rates expected to remain stable over next 7 days',
      confidence: 0.70
    };
  }
  getLocalLoadParsing(history, currentData) {
    // Simulate LLM processing
    const lastUserMessage = history.filter(m => m.role === 'user').pop()?.content || '';
    const lastAIMessage = history.filter(m => m.role === 'assistant').pop()?.content || '';

    const text = lastUserMessage.toLowerCase();
    const newData = { ...currentData };

    // Context Awareness: What did we just ask?
    const askingForPickup = lastAIMessage.toLowerCase().includes('pickup') || lastAIMessage.includes('origin');
    const askingForDelivery = lastAIMessage.toLowerCase().includes('delivery') || lastAIMessage.toLowerCase().includes('going') || lastAIMessage.includes('destination');
    const askingForBudget = lastAIMessage.toLowerCase().includes('budget') || lastAIMessage.includes('rate');
    const askingForDates = lastAIMessage.toLowerCase().includes('date') || lastAIMessage.includes('when');
    const askingForCargo = lastAIMessage.toLowerCase().includes('cargo') || lastAIMessage.includes('type');
    const askingForPenalty = lastAIMessage.toLowerCase().includes('penalty');
    const askingForGrace = lastAIMessage.toLowerCase().includes('grace');
    const askingForWeight = lastAIMessage.toLowerCase().includes('weight');

    // Cargo Type extraction (Extended)
    const cargoTypes = ['electronics', 'textiles', 'chemicals', 'produce', 'machinery', 'general', 'refrigerated', 'fragile', 'scrap', 'logs', 'wood', 'steel', 'iron', 'cotton', 'vehicles'];
    const foundType = cargoTypes.find(t => text.includes(t));
    if (foundType) newData.cargoType = foundType.charAt(0).toUpperCase() + foundType.slice(1);
    else if (askingForCargo && text.length > 2) newData.cargoType = lastUserMessage; // Fallback if asking

    // Cities / Locations
    const commonCities = ['chennai', 'bangalore', 'bengaluru', 'delhi', 'mumbai', 'calcutta', 'kolkata', 'hyderabad', 'pune', 'coimbatore', 'madurai', 'erode', 'salem', 'trichy', 'thanjavur', 'mysore', 'kochi', 'jaipur', 'ahmedabad', 'surat', 'gujarat'];
    const foundCity = commonCities.find(c => text.includes(c));

    if (foundCity) {
      const capsCity = foundCity.charAt(0).toUpperCase() + foundCity.slice(1);
      if (askingForPickup || (!askingForDelivery && !newData.pickup)) newData.pickup = capsCity;
      else if (askingForDelivery || (!askingForPickup && !newData.delivery)) newData.delivery = capsCity;
    } else if (text.length > 3 && text.length < 50 && !text.match(/\d/)) {
      // Blind guess for city if context is strong and input looks like text
      if (askingForPickup && !newData.pickup) newData.pickup = lastUserMessage;
      if (askingForDelivery && !newData.delivery) newData.delivery = lastUserMessage;
    }

    // Extract numbers with context
    const numbers = text.match(/\d+/g);
    if (numbers) {
      const val = parseInt(numbers[0]);

      // Explicit units check
      if (text.includes('kg') || text.includes('ton') || text.includes('quintal')) {
        newData.weight = val;
      } else if (text.includes('rupees') || text.includes('rs') || text.includes('₹')) {
        if (askingForPenalty) newData.penalty = `₹${val}`;
        else newData.budget = parseInt(numbers.find(n => n.length >= 3) || val);
      } else if (text.includes('truck') || text.includes('lorry')) {
        newData.quantity = val;
      } else {
        // Contextual assignment for bare numbers
        if (askingForPenalty) newData.penalty = text;
        else if (askingForGrace) newData.gracePeriod = text;
        else if (askingForBudget) newData.budget = parseInt(numbers.find(n => n.length >= 3) || val);
        else if (askingForDates) { /* Handled below */ }
        else if (askingForPickup || askingForDelivery) { /* Ignore numbers in address usually */ }
        else if (val > 1000 && !newData.budget) newData.budget = val; // Heuristic
        else if (askingForWeight) newData.weight = val;
      }
    } else {
      // Non-numeric answers handling
      if (askingForPenalty && !newData.penalty) newData.penalty = text;
      if (askingForGrace && !newData.gracePeriod) newData.gracePeriod = text;

      // Date extraction
      if (text.includes('today')) newData.pickupDate = new Date().toISOString().split('T')[0];
      if (text.includes('tomorrow')) {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        newData.pickupDate = d.toISOString().split('T')[0];
      }

      // Regex for YYYY-MM-DD
      const isoMatch = text.match(/(\d{4}-\d{2}-\d{2})/);
      // Regex for DD-MM-YYYY or DD/MM/YYYY
      const dmyMatch = text.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);

      let foundDate = null;
      if (isoMatch) foundDate = isoMatch[1];
      else if (dmyMatch) {
        // Convert to YYYY-MM-DD
        const day = dmyMatch[1].padStart(2, '0');
        const month = dmyMatch[2].padStart(2, '0');
        const year = dmyMatch[3];
        foundDate = `${year}-${month}-${day}`;
      }

      if (foundDate) {
        if (askingForDates && !newData.pickupDate) newData.pickupDate = foundDate;
        else if (!newData.deliveryDate) newData.deliveryDate = foundDate;
      } else {
        // Try parsing understandable dates like "Feb 10" or "10th Feb"
        const looseDateMatch = text.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})/i);
        if (looseDateMatch) {
          const d = new Date(looseDateMatch[0] + ' ' + new Date().getFullYear());
          if (!isNaN(d.getTime())) {
            const formatted = d.toISOString().split('T')[0];
            if (askingForDates && !newData.pickupDate) newData.pickupDate = formatted;
            else if (!newData.deliveryDate) newData.deliveryDate = formatted;
          }
        }
      }

      // Penalty & Grace Period (Regex fallback)
      const penaltyMatch = text.match(/(?:penalty|fine)\s*(?:is\s*)?(?:₹|rs\.?)?\s*([\d,]+)/i);
      if (penaltyMatch && !newData.penalty) newData.penalty = `₹${penaltyMatch[1]}`;

      const graceMatch = text.match(/(?:grace|buffer)\s*(?:period\s*)?(?:is\s*)?(\d+)\s*(h(?:ou)?rs?|days?)/i);
      if (graceMatch && !newData.gracePeriod) newData.gracePeriod = `${graceMatch[1]} ${graceMatch[2]}`;
    }

    // Check for missing fields to generate the "Next Question"
    const validation = this.validateMissingFields(newData);
    const missing = validation.missing;
    const nextMessage = missing.length > 0 ? validation.message : `Great! I have all the details (${newData.quantity || 1}x ${newData.cargoType} from ${newData.pickup} to ${newData.delivery}). Would you like to proceed?`;

    return {
      extractedData: newData,
      message: nextMessage,
      missingFields: missing,
      suggestions: missing.length > 0 ? [] : ['Create', 'Edit Details']
    };
  }
}

export default new AIService();