const functions = require('firebase-functions');
const admin = require('firebase-admin');
const OpenAI = require('openai');
const axios = require('axios');

// Load environment variables for local development
if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config();
}

admin.initializeApp();

// Initialize OpenAI with API key from environment
// Initialize OpenAI with API key from environment
const apiKey = process.env.OPENAI_API_KEY;
const openai = apiKey ? new OpenAI({ apiKey }) : null;

// Mock Response Helpers to avoid 500s when API key is missing
const getMockCarrierSuggestions = () => ({
  suggestions: {
    recommendations: [
      {
        title: "High Profit Opportunity (Mock)",
        reason: "Matches your route perfectly (Backend Mock)",
        estimatedProfit: 15000,
        riskLevel: "Low",
        action: "Bid Now"
      }
    ]
  },
  timestamp: new Date().toISOString(),
  source: 'mock_fallback'
});

const getMockParsing = (message) => ({
  success: true,
  data: {
    pickup: "Chennai (Mock)",
    delivery: "Bangalore (Mock)",
    cargoType: "General",
    weight: 1000,
    budget: 50000,
    sla: 24
  },
  timestamp: new Date().toISOString()
});

const db = admin.firestore();
const { FieldValue } = require('firebase-admin/firestore');

// AI-Powered Negotiation Assistant
exports.negotiateWithAI = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { negotiationId, message, context: negotiationContext } = data;

  try {
    // Get negotiation details
    const negotiationDoc = await db.collection('negotiations').doc(negotiationId).get();
    const negotiation = negotiationDoc.data();

    // Get load details
    const loadDoc = await db.collection('loads').doc(negotiation.loadId).get();
    const load = loadDoc.data();

    // Get user profiles
    const shipperDoc = await db.collection('users').doc(negotiation.shipperId).get();
    const carrierDoc = await db.collection('users').doc(negotiation.carrierId).get();

    const shipper = shipperDoc.data();
    const carrier = carrierDoc.data();

    // Prepare AI context
    const systemPrompt = `You are an AI negotiation assistant for a logistics marketplace. 
    
    Load Details:
    - Pickup: ${load.pickup}
    - Delivery: ${load.delivery}
    - Weight: ${load.weight}kg
    - Budget: ₹${load.budget}
    - SLA: ${load.sla} hours
    - Cargo Type: ${load.cargoType}
    
    Shipper Profile:
    - Company: ${shipper.company}
    - Trust Score: ${shipper.trustScore}
    
    Carrier Profile:
    - Company: ${carrier.company}
    - Rating: ${carrier.rating || 'N/A'}
    - Trust Score: ${carrier.trustScore}
    
    Your role is to help facilitate fair negotiations. Provide intelligent suggestions for:
    - Pricing adjustments based on market rates
    - SLA modifications considering weather/traffic
    - Risk mitigation clauses
    - Win-win solutions
    
    Be professional, data-driven, and aim for mutually beneficial outcomes.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Latest message: "${message}". Context: ${negotiationContext}. Please provide a helpful negotiation response.` }
      ],
      max_tokens: 300,
      temperature: 0.7,
    });

    const aiResponse = completion.choices[0].message.content;

    // Save AI response to negotiation
    await db.collection('negotiations').doc(negotiationId).update({
      [`messages.${Date.now()}`]: {
        message: aiResponse,
        sender: 'ai',
        senderRole: 'assistant',
        timestamp: FieldValue.serverTimestamp(),
        isAI: true
      },
      updatedAt: FieldValue.serverTimestamp()
    });

    return { response: aiResponse };
  } catch (error) {
    console.error('AI Negotiation Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to generate AI response');
  }
});

// Parse Load Details with AI (Development version)
exports.parseLoadDetails = functions.https.onCall(async (data, context) => {
  console.log('parseLoadDetails called with:', JSON.stringify(data, null, 2));

  // Allow unauthenticated access in development
  const isDevelopment = process.env.NODE_ENV !== 'production';
  if (!isDevelopment && !context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { message, context: userContext } = data;

  try {
    const parsePrompt = `You are an AI assistant that helps parse load requirements from natural language. 
    
    User message: "${message}"
    Context: ${userContext || 'Load creation'}
    
    Extract the following information if available:
    - Pickup location
    - Delivery location
    - Cargo type
    - Weight (in kg)
    - Pickup date
    - Delivery date
    - Special requirements
    - Budget/rate expectations
    - SLA requirements
    
    Return as JSON with extracted fields. If information is not available, use null.
    
    Example format:
    {
      "pickup": "Mumbai, Maharashtra",
      "delivery": "Bangalore, Karnataka",
      "cargoType": "electronics",
      "weight": 1000,
      "pickupDate": "2024-02-10",
      "deliveryDate": "2024-02-12",
      "requirements": "Temperature controlled",
      "budget": 50000,
      "sla": 48,
      "title": "Electronics shipment to Bangalore"
    }`;

    if (!openai) {
      console.log('No OpenAI API Key. Returning mock parsed details.');
      return getMockParsing(message);
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { role: "system", content: "You are an expert at parsing logistics requirements from natural language." },
        { role: "user", content: parsePrompt }
      ],
      max_tokens: 400,
      temperature: 0.3,
    });

    const parsedResponse = completion.choices[0].message.content;
    console.log('OpenAI parsing response:', parsedResponse);

    try {
      const parsedData = JSON.parse(parsedResponse);
      return {
        success: true,
        data: parsedData,
        timestamp: new Date().toISOString()
      };
    } catch (parseError) {
      return {
        success: false,
        error: 'Failed to parse AI response',
        rawResponse: parsedResponse
      };
    }
  } catch (error) {
    console.error('Parse Load Details Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to parse load details: ' + error.message);
  }
});

// AI-Powered Carrier Suggestions (Development version - allows unauthenticated access)
exports.generateCarrierSuggestions = functions.https.onCall(async (data, context) => {
  console.log('generateCarrierSuggestions called with:', JSON.stringify(data, null, 2));
  console.log('Context auth:', context.auth ? 'authenticated' : 'not authenticated');

  // Allow unauthenticated access in development
  const isDevelopment = process.env.NODE_ENV !== 'production';
  if (!isDevelopment && !context.auth) {
    console.log('No authentication context found');
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { carrierProfile, availableLoads, requestType } = data;

  try {
    console.log('Calling OpenAI with carrier profile:', carrierProfile.company);

    const systemPrompt = `You are an AI logistics advisor specializing in helping truck carriers optimize their business decisions. 

    Carrier Profile:
    - Company: ${carrierProfile.company || 'Unknown'}
    - Service Regions: ${carrierProfile.serviceRegions?.join(', ') || 'Not specified'}
    - Fleet Size: ${carrierProfile.trucks?.length || 1} trucks
    - Rating: ${carrierProfile.ratings || 'N/A'}/5
    - On-time Score: ${carrierProfile.onTimeScore || 'N/A'}%

    Available Loads: ${availableLoads.length} loads
    ${availableLoads.map((load, index) => `
    Load ${index + 1}:
    - Route: ${load.pickup} → ${load.delivery}
    - Cargo: ${load.cargoType} (${load.weight}kg)
    - Budget: ₹${load.budget?.toLocaleString()}
    - SLA: ${load.sla} hours
    - Requirements: ${load.requirements || 'Standard'}
    `).join('')}

    Provide intelligent recommendations for this carrier including:
    1. Top 3 most profitable loads with specific reasons
    2. Market insights and pricing strategies
    3. Risk assessment for recommended loads
    4. Negotiation tactics for each recommended load
    5. Overall business advice

    Format as JSON with clear, actionable insights.`;

    if (!openai) {
      console.log('No OpenAI API Key. Returning mock suggestions.');
      return getMockCarrierSuggestions();
    }

    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Analyze these loads and provide smart recommendations for maximizing profit while minimizing risk. Focus on practical, actionable advice.` }
      ],
      max_tokens: 800,
      temperature: 0.7,
    });

    const aiResponse = completion.choices[0].message.content;
    console.log('OpenAI response received:', aiResponse.substring(0, 200) + '...');

    try {
      const parsedResponse = JSON.parse(aiResponse);
      return {
        suggestions: parsedResponse,
        timestamp: new Date().toISOString(),
        source: 'openai_gpt4'
      };
    } catch (parseError) {
      console.log('JSON parsing failed, returning text response');
      // If JSON parsing fails, return structured response
      return {
        suggestions: {
          recommendations: [
            {
              type: 'ai_analysis',
              title: 'AI Market Analysis',
              content: aiResponse,
              confidence: 0.85
            }
          ]
        },
        timestamp: new Date().toISOString(),
        source: 'openai_gpt4_text'
      };
    }
  } catch (error) {
    console.error('AI Suggestions Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to generate AI suggestions: ' + error.message);
  }
});

// AI Load Profitability Analysis (Development version)
exports.analyzeLoadProfitability = functions.https.onCall(async (data, context) => {
  console.log('analyzeLoadProfitability called with:', JSON.stringify(data, null, 2));

  // Allow unauthenticated access in development
  const isDevelopment = process.env.NODE_ENV !== 'production';
  if (!isDevelopment && !context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { load, carrierProfile, marketData } = data;

  try {
    const analysisPrompt = `You are a logistics financial analyst. Analyze this load for profitability:

    Load Details:
    - Route: ${load.pickup} → ${load.delivery}
    - Cargo: ${load.cargoType} (${load.weight}kg)
    - Budget: ₹${load.budget?.toLocaleString()}
    - SLA: ${load.sla} hours
    - Special Requirements: ${load.requirements || 'None'}

    Carrier Profile:
    - Fleet: ${carrierProfile.trucks?.length || 1} trucks
    - Service Regions: ${carrierProfile.serviceRegions?.join(', ') || 'All India'}
    - Experience: ${carrierProfile.onTimeScore || 95}% on-time delivery

    Market Context:
    - Current fuel price: ₹${marketData.fuelPrice}/liter
    - Estimated toll costs: ₹${marketData.tollCosts}
    - Competition level: ${marketData.competitionLevel}

    Provide detailed profitability analysis including:
    1. Cost breakdown (fuel, toll, driver, maintenance, insurance)
    2. Estimated profit margin
    3. Risk factors and mitigation strategies
    4. Pricing recommendations
    5. Alternative strategies to improve profitability

    Return as JSON with specific numbers and actionable insights.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { role: "system", content: "You are an expert logistics financial analyst providing detailed cost-benefit analysis." },
        { role: "user", content: analysisPrompt }
      ],
      max_tokens: 500,
      temperature: 0.3,
    });

    const analysis = completion.choices[0].message.content;
    console.log('OpenAI analysis response:', analysis.substring(0, 200) + '...');

    return {
      analysis: analysis,
      timestamp: new Date().toISOString(),
      loadId: load.id
    };
  } catch (error) {
    console.error('Profitability Analysis Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to analyze load profitability: ' + error.message);
  }
});

// AI Negotiation Strategy Generator
exports.generateNegotiationStrategy = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { load, carrierProfile, marketContext, negotiationGoals } = data;

  try {
    const strategyPrompt = `You are a negotiation expert specializing in logistics contracts. Create a winning negotiation strategy:

    Load Information:
    - Route: ${load.pickup} → ${load.delivery}
    - Cargo: ${load.cargoType} (${load.weight}kg)
    - Shipper Budget: ₹${load.budget?.toLocaleString()}
    - Required SLA: ${load.sla} hours
    - Description: ${load.description || 'Standard shipment'}

    Carrier Strengths:
    - Rating: ${carrierProfile.ratings || 4.5}/5
    - On-time Performance: ${carrierProfile.onTimeScore || 95}%
    - Fleet Size: ${carrierProfile.trucks?.length || 1} trucks
    - Service Areas: ${carrierProfile.serviceRegions?.join(', ') || 'Pan India'}

    Negotiation Goals: ${negotiationGoals.join(', ')}

    Market Context: ${JSON.stringify(marketContext)}

    Provide a comprehensive negotiation strategy including:
    1. Opening position and target rate
    2. Key value propositions to highlight
    3. Potential concessions and trade-offs
    4. Risk mitigation clauses to negotiate
    5. Walk-away points
    6. Specific talking points and phrases to use

    Format as actionable JSON with specific tactics and scripts.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { role: "system", content: "You are a master negotiator with 20+ years in logistics, known for win-win deals." },
        { role: "user", content: strategyPrompt }
      ],
      max_tokens: 600,
      temperature: 0.6,
    });

    const strategy = completion.choices[0].message.content;

    return {
      strategy: strategy,
      timestamp: new Date().toISOString(),
      loadId: load.id,
      confidence: 0.88
    };
  } catch (error) {
    console.error('Negotiation Strategy Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to generate negotiation strategy');
  }
});

// Smart Contract Generation
exports.generateContract = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { negotiationId, terms } = data;

  try {
    // Get negotiation and load details
    const negotiationDoc = await db.collection('negotiations').doc(negotiationId).get();
    const negotiation = negotiationDoc.data();

    const loadDoc = await db.collection('loads').doc(negotiation.loadId).get();
    const load = loadDoc.data();

    const contractPrompt = `Generate a comprehensive logistics contract based on these terms:
    
    Load Details:
    - Pickup: ${load.pickup}
    - Delivery: ${load.delivery}
    - Weight: ${load.weight}kg
    - Cargo Type: ${load.cargoType}
    
    Agreed Terms:
    - Rate: ₹${terms.rate}
    - SLA: ${terms.sla} hours
    - Penalty: ₹${terms.penalty} per hour delay
    - Insurance: ${terms.insurance ? 'Required' : 'Not required'}
    
    Generate:
    1. Contract clauses in legal language
    2. Penalty calculation rules
    3. SLA definitions
    4. Risk allocation terms
    5. Payment terms
    
    Format as JSON with sections: clauses, penaltyRules, sla, paymentTerms, riskAllocation`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { role: "system", content: "You are a legal contract generator for logistics. Generate comprehensive, legally sound contract terms." },
        { role: "user", content: contractPrompt }
      ],
      max_tokens: 800,
      temperature: 0.3,
    });

    const contractData = JSON.parse(completion.choices[0].message.content);

    return contractData;
  } catch (error) {
    console.error('Contract Generation Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to generate contract');
  }
});

// Risk Analysis
exports.analyzeRisk = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { loadId, terms } = data;

  try {
    const loadDoc = await db.collection('loads').doc(loadId).get();
    const load = loadDoc.data();

    // Analyze various risk factors
    const riskFactors = {
      weather: await analyzeWeatherRisk(load.pickup, load.delivery),
      route: await analyzeRouteRisk(load.pickup, load.delivery),
      cargo: analyzeCargRisk(load.cargoType, load.weight),
      timeline: analyzeTimelineRisk(load.sla, load.pickupDate),
      financial: analyzeFinancialRisk(terms.rate, load.budget)
    };

    const overallRisk = calculateOverallRisk(riskFactors);

    return {
      riskScore: overallRisk,
      factors: riskFactors,
      recommendations: generateRiskRecommendations(riskFactors)
    };
  } catch (error) {
    console.error('Risk Analysis Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to analyze risk');
  }
});

// Weather Intelligence
exports.checkWeather = functions.https.onCall(async (data, context) => {
  const { pickup, delivery, date } = data;

  try {
    // Use OpenWeatherMap API (replace with your API key)
    const weatherApiKey = process.env.WEATHER_API_KEY;
    if (!weatherApiKey) {
      throw new Error('Weather API key not configured');
    }

    const pickupWeather = await axios.get(
      `https://api.openweathermap.org/data/2.5/forecast?q=${pickup}&appid=${weatherApiKey}&units=metric`
    );

    const deliveryWeather = await axios.get(
      `https://api.openweathermap.org/data/2.5/forecast?q=${delivery}&appid=${weatherApiKey}&units=metric`
    );

    const weatherAnalysis = {
      pickup: analyzeWeatherData(pickupWeather.data),
      delivery: analyzeWeatherData(deliveryWeather.data),
      recommendations: []
    };

    // Generate recommendations based on weather
    if (weatherAnalysis.pickup.risk > 0.7 || weatherAnalysis.delivery.risk > 0.7) {
      weatherAnalysis.recommendations.push('Consider extending SLA due to severe weather conditions');
    }

    return weatherAnalysis;
  } catch (error) {
    console.error('Weather Check Error:', error);
    return {
      pickup: { risk: 0.3, conditions: 'Unknown' },
      delivery: { risk: 0.3, conditions: 'Unknown' },
      recommendations: ['Weather data unavailable - proceed with caution']
    };
  }
});

// Helper Functions
async function analyzeWeatherRisk(pickup, delivery) {
  // Simplified weather risk analysis
  return Math.random() * 0.5; // 0-0.5 risk score
}

async function analyzeRouteRisk(pickup, delivery) {
  // Simplified route risk analysis
  return Math.random() * 0.3; // 0-0.3 risk score
}

function analyzeCargRisk(cargoType, weight) {
  const riskMultipliers = {
    'fragile': 0.8,
    'chemicals': 0.9,
    'electronics': 0.6,
    'general': 0.3
  };

  const baseRisk = riskMultipliers[cargoType] || 0.3;
  const weightFactor = Math.min(weight / 10000, 0.2); // Max 0.2 additional risk

  return Math.min(baseRisk + weightFactor, 1.0);
}

function analyzeTimelineRisk(sla, pickupDate) {
  const now = new Date();
  const pickup = pickupDate.toDate ? pickupDate.toDate() : new Date(pickupDate);
  const timeToPickup = (pickup - now) / (1000 * 60 * 60); // hours

  if (timeToPickup < sla * 0.5) {
    return 0.8; // High risk if very tight timeline
  } else if (timeToPickup < sla) {
    return 0.5; // Medium risk
  }
  return 0.2; // Low risk
}

function analyzeFinancialRisk(rate, budget) {
  const ratio = rate / budget;
  if (ratio > 0.9) return 0.8; // High risk if rate is close to budget
  if (ratio > 0.7) return 0.5; // Medium risk
  return 0.2; // Low risk
}

function calculateOverallRisk(factors) {
  const weights = {
    weather: 0.2,
    route: 0.15,
    cargo: 0.25,
    timeline: 0.25,
    financial: 0.15
  };

  return Object.keys(factors).reduce((total, factor) => {
    return total + (factors[factor] * weights[factor]);
  }, 0);
}

function generateRiskRecommendations(factors) {
  const recommendations = [];

  if (factors.weather > 0.6) {
    recommendations.push('Consider weather insurance or SLA extension');
  }
  if (factors.cargo > 0.7) {
    recommendations.push('Require additional cargo insurance');
  }
  if (factors.timeline > 0.7) {
    recommendations.push('Negotiate more realistic delivery timeline');
  }
  if (factors.financial > 0.6) {
    recommendations.push('Review pricing to ensure carrier profitability');
  }

  return recommendations;
}

function analyzeWeatherData(weatherData) {
  // Simplified weather analysis
  const forecast = weatherData.list[0];
  const conditions = forecast.weather[0].main.toLowerCase();

  let risk = 0.2; // Base risk

  if (conditions.includes('rain') || conditions.includes('storm')) {
    risk += 0.3;
  }
  if (conditions.includes('snow')) {
    risk += 0.5;
  }
  if (forecast.wind.speed > 10) {
    risk += 0.2;
  }

  return {
    risk: Math.min(risk, 1.0),
    conditions: forecast.weather[0].description,
    temperature: forecast.main.temp,
    windSpeed: forecast.wind.speed
  };
}

// Initialize CORS middleware
const cors = require('cors')({ origin: true });

// AI-Powered Route Analysis with Weather Intelligence
exports.analyzeRouteWithWeather = functions.https.onCall(async (data, context) => {
  console.log('analyzeRouteWithWeather called with:', JSON.stringify(data, null, 2));

  // CORS wrapper is handled automatically for onCall but let's be explicit if needed or verify config
  // Note: onCall functions handle CORS automatically. If this error persists, it might be due to a function crash (500) masking as CORS.
  // However, often adding cors wrapper helps with local emulator quirks.

  const isDevelopment = process.env.NODE_ENV !== 'production';
  if (!isDevelopment && !context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { load, carrierProfile } = data;

  try {
    // Get weather data for pickup and delivery locations
    const weatherApiKey = process.env.WEATHER_API_KEY;
    let pickupWeather = null;
    let deliveryWeather = null;
    let weatherRisk = 0.2;

    if (weatherApiKey) {
      try {
        const pickupResponse = await axios.get(
          `https://api.openweathermap.org/data/2.5/forecast?q=${load.pickup}&appid=${weatherApiKey}&units=metric`
        );
        const deliveryResponse = await axios.get(
          `https://api.openweathermap.org/data/2.5/forecast?q=${load.delivery}&appid=${weatherApiKey}&units=metric`
        );

        pickupWeather = analyzeWeatherData(pickupResponse.data);
        deliveryWeather = analyzeWeatherData(deliveryResponse.data);
        weatherRisk = Math.max(pickupWeather.risk, deliveryWeather.risk);
      } catch (weatherError) {
        console.log('Weather API error:', weatherError.message);
      }
    }

    // Use AI to analyze route and provide insights
    const analysisPrompt = `You are an expert logistics AI analyzing a shipment route with real-time weather data.

Load Details:
- Route: ${load.pickup} → ${load.delivery}
- Cargo: ${load.cargoType} (${load.weight}kg)
- Budget: ₹${load.budget?.toLocaleString()}
- Required SLA: ${load.sla} hours
- Pickup Date: ${load.pickupDate}
- Special Requirements: ${load.requirements || 'None'}

Carrier Profile:
- Company: ${carrierProfile.company}
- Fleet Size: ${carrierProfile.trucks?.length || 1} trucks
- Rating: ${carrierProfile.ratings || 'N/A'}/5
- On-time Score: ${carrierProfile.onTimeScore || 95}%
- Service Regions: ${carrierProfile.serviceRegions?.join(', ') || 'All India'}

Weather Conditions:
${pickupWeather ? `- Pickup (${load.pickup}): ${pickupWeather.conditions}, ${pickupWeather.temperature}°C, Wind: ${pickupWeather.windSpeed}m/s, Risk: ${(pickupWeather.risk * 100).toFixed(0)}%` : '- Pickup: Weather data unavailable'}
${deliveryWeather ? `- Delivery (${load.delivery}): ${deliveryWeather.conditions}, ${deliveryWeather.temperature}°C, Wind: ${deliveryWeather.windSpeed}m/s, Risk: ${(deliveryWeather.risk * 100).toFixed(0)}%` : '- Delivery: Weather data unavailable'}

Provide comprehensive analysis in JSON format:
{
  "carrierInsights": {
    "profitabilityScore": 0-100,
    "suitabilityScore": 0-100,
    "recommendation": "accept/negotiate/decline",
    "reasoning": "detailed explanation"
  },
  "routeAnalysis": {
    "suggestedRoutes": [
      {
        "name": "Route name",
        "distance": "km",
        "estimatedTime": "hours",
        "advantages": ["list of advantages"],
        "disadvantages": ["list of disadvantages"],
        "weatherImpact": "low/medium/high",
        "recommendationRank": 1-3
      }
    ],
    "bestRoute": "route name",
    "alternativeRoutes": ["route names"]
  },
  "riskAssessment": {
    "overallRisk": 0-100,
    "weatherRisk": 0-100,
    "timelineRisk": 0-100,
    "cargoRisk": 0-100,
    "top3Risks": [
      {
        "risk": "risk name",
        "severity": "low/medium/high",
        "probability": 0-100,
        "mitigation": "mitigation strategy",
        "potentialDelay": "hours"
      }
    ]
  },
  "delayPrediction": {
    "likelyDelays": [
      {
        "reason": "delay reason",
        "estimatedDelay": "hours",
        "probability": 0-100,
        "preventable": true/false
      }
    ],
    "recommendedBufferTime": "hours"
  },
  "recommendations": {
    "pricing": "suggested rate with reasoning",
    "slaAdjustment": "suggested SLA with reasoning",
    "specialConditions": ["list of conditions to negotiate"]
  }
}

Be specific, data-driven, and actionable. Consider weather, route conditions, cargo type, and carrier capabilities.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        { role: "system", content: "You are an expert logistics AI providing comprehensive route analysis with weather intelligence." },
        { role: "user", content: analysisPrompt }
      ],
      max_tokens: 1000,
      temperature: 0.4,
    });

    const aiAnalysis = JSON.parse(completion.choices[0].message.content);

    return {
      success: true,
      analysis: aiAnalysis,
      weatherData: {
        pickup: pickupWeather,
        delivery: deliveryWeather,
        overallWeatherRisk: weatherRisk
      },
      timestamp: new Date().toISOString(),
      loadId: load.id
    };
  } catch (error) {
    console.error('Route Analysis Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to analyze route: ' + error.message);
  }
});

// Submit Delay Notification to Shipper
exports.submitDelayNotification = functions.https.onCall(async (data, context) => {
  console.log('submitDelayNotification called with:', JSON.stringify(data, null, 2));

  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { loadId, negotiationId, delayReasons, estimatedDelay, carrierExplanation } = data;

  try {
    // Get load details
    const loadDoc = await db.collection('loads').doc(loadId).get();

    if (!loadDoc.exists) {
      throw new Error('Load not found');
    }

    const load = loadDoc.data();

    // Create delay notification document
    const delayNotification = {
      loadId,
      negotiationId: negotiationId || null,
      carrierId: context.auth.uid,
      shipperId: load.shipperId,
      delayReasons,
      estimatedDelay,
      carrierExplanation,
      status: 'pending_approval',
      submittedAt: FieldValue.serverTimestamp(),
      shipperResponse: null,
      shipperResponseAt: null
    };

    const notificationRef = await db.collection('delayNotifications').add(delayNotification);

    // Add notification message to negotiation only if negotiationId exists
    if (negotiationId) {
      try {
        await db.collection('negotiations').doc(negotiationId).update({
          [`messages.${Date.now()}`]: {
            message: `Carrier has submitted a delay notification. Estimated delay: ${estimatedDelay} hours. Reasons: ${delayReasons.map(r => r.reason).join(', ')}`,
            sender: 'system',
            senderRole: 'system',
            timestamp: FieldValue.serverTimestamp(),
            isDelayNotification: true,
            delayNotificationId: notificationRef.id
          },
          updatedAt: FieldValue.serverTimestamp()
        });
      } catch (negotiationError) {
        console.log('Could not update negotiation (may not exist):', negotiationError.message);
        // Continue anyway - notification is created
      }
    }

    return {
      success: true,
      notificationId: notificationRef.id,
      message: 'Delay notification submitted to shipper for approval'
    };
  } catch (error) {
    console.error('Submit Delay Notification Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to submit delay notification: ' + error.message);
  }
});

// Shipper Response to Delay Notification
exports.respondToDelayNotification = functions.https.onCall(async (data, context) => {
  console.log('respondToDelayNotification called with:', JSON.stringify(data, null, 2));

  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated');
  }

  const { notificationId, approved, shipperComments } = data;

  try {
    const notificationRef = db.collection('delayNotifications').doc(notificationId);
    const notificationDoc = await notificationRef.get();

    if (!notificationDoc.exists) {
      throw new Error('Notification not found');
    }

    const notification = notificationDoc.data();

    // Update notification with shipper response
    await notificationRef.update({
      status: approved ? 'approved' : 'rejected',
      shipperResponse: approved ? 'approved' : 'rejected',
      shipperComments,
      shipperResponseAt: FieldValue.serverTimestamp()
    });

    // Update negotiation with response only if negotiationId exists
    if (notification.negotiationId) {
      try {
        await db.collection('negotiations').doc(notification.negotiationId).update({
          [`messages.${Date.now()}`]: {
            message: approved
              ? `Shipper has APPROVED the delay notification. ${shipperComments || ''}`
              : `Shipper has REJECTED the delay notification. ${shipperComments || ''}`,
            sender: 'system',
            senderRole: 'system',
            timestamp: FieldValue.serverTimestamp(),
            isDelayResponse: true,
            approved
          },
          updatedAt: FieldValue.serverTimestamp()
        });
      } catch (negotiationError) {
        console.log('Could not update negotiation (may not exist):', negotiationError.message);
        // Continue anyway - notification is updated
      }
    }

    // If approved, update load SLA
    if (approved) {
      const loadDoc = await db.collection('loads').doc(notification.loadId).get();
      const currentSla = loadDoc.data().sla;

      await db.collection('loads').doc(notification.loadId).update({
        sla: currentSla + parseInt(notification.estimatedDelay),
        slaAdjusted: true,
        slaAdjustmentReason: 'Approved delay notification',
        updatedAt: FieldValue.serverTimestamp()
      });
    }

    return {
      success: true,
      approved,
      message: approved ? 'Delay approved and SLA updated' : 'Delay rejected'
    };
  } catch (error) {
    console.error('Respond to Delay Notification Error:', error);
    throw new functions.https.HttpsError('internal', 'Failed to respond to delay notification: ' + error.message);
  }
});