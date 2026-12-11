const axios = require('axios');
const env = require('../config/env');

const CATEGORY_KEYWORDS = [
  {
    category: 'Home Appliance Repair',
    keywords: ['ac', 'air conditioner', 'cooling', 'fridge', 'refrigerator', 'washing machine', 'washer', 'dryer', 'microwave', 'oven', 'appliance', 'freezer', 'dishwasher', 'heater'],
    problemHint: 'Home appliance malfunction or cooling/heating issue',
  },
  {
    category: 'Plumbing',
    keywords: ['pipe', 'leak', 'leaking', 'faucet', 'tap', 'sink', 'drain', 'clog', 'toilet', 'bathroom', 'water', 'plumbing', 'shower', 'sewer'],
    problemHint: 'Plumbing leak, blockage, or water fixture issue',
  },
  {
    category: 'Electrical',
    keywords: ['electric', 'wiring', 'breaker', 'outlet', 'socket', 'switch', 'light', 'fan', 'power', 'short circuit', 'spark', 'voltage', 'fuse'],
    problemHint: 'Electrical wiring, power, or fixture issue',
  },
  {
    category: 'Home Cleaning',
    keywords: ['clean', 'cleaning', 'deep clean', 'dust', 'sofa', 'carpet', 'kitchen', 'sanitize', 'maid', 'stain', 'window', 'move-out'],
    problemHint: 'Residential cleaning or sanitization requirement',
  },
  {
    category: 'IT & Tech Support',
    keywords: ['laptop', 'computer', 'pc', 'wifi', 'network', 'router', 'printer', 'software', 'virus', 'slow', 'screen', 'tech', 'smart home'],
    problemHint: 'Computer, network, or smart device technical issue',
  },
  {
    category: 'Beauty & Wellness',
    keywords: ['massage', 'spa', 'hair', 'salon', 'facial', 'grooming', 'wellness', 'manicure', 'pedicure', 'therapy'],
    problemHint: 'Personal care, grooming, or wellness service request',
  },
  {
    category: 'Auto Care',
    keywords: ['car', 'vehicle', 'auto', 'tire', 'battery', 'brake', 'engine', 'oil', 'detailing', 'wash'],
    problemHint: 'Vehicle maintenance or repair requirement',
  },
];

function extractJsonObject(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function buildFallbackRecommendation(customerInput, services) {
  const lowerInput = customerInput.toLowerCase();
  const tokens = tokenize(customerInput);

  let bestCategoryMatch = null;
  let bestCategoryScore = 0;

  for (const rule of CATEGORY_KEYWORDS) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (lowerInput.includes(kw)) {
        score += kw.includes(' ') ? 3 : 2;
      }
    }
    if (score > bestCategoryScore) {
      bestCategoryScore = score;
      bestCategoryMatch = rule;
    }
  }

  const scoredServices = services.map((service) => {
    const nameLower = service.serviceName.toLowerCase();
    const catLower = service.category.toLowerCase();
    const descLower = service.description.toLowerCase();

    let score = 0;
    for (const token of tokens) {
      if (nameLower.includes(token)) score += 4;
      if (catLower.includes(token)) score += 3;
      if (descLower.includes(token)) score += 1.5;
    }

    if (bestCategoryMatch && catLower === bestCategoryMatch.category.toLowerCase()) {
      score += 5;
    }

    if (lowerInput.includes('ac') && nameLower.includes('ac')) {
      score += 6;
    }

    return { service, score };
  });

  scoredServices.sort((a, b) => b.score - a.score);

  let topMatches = scoredServices.filter((item) => item.score > 0).slice(0, 3);
  if (topMatches.length === 0 && services.length > 0) {
    topMatches = scoredServices.slice(0, Math.min(2, services.length));
  }

  const primaryCategory =
    (bestCategoryMatch && bestCategoryMatch.category) ||
    (topMatches[0] && topMatches[0].service.category) ||
    'General Services';

  const problemSummary =
    (bestCategoryMatch && bestCategoryMatch.problemHint) ||
    `Customer needs assistance with: ${customerInput.slice(0, 100)}`;

  return {
    category: primaryCategory,
    problem: problemSummary,
    recommendedServices: topMatches.map(({ service, score }) => ({
      serviceId: service._id,
      serviceName: service.serviceName,
      category: service.category,
      price: service.price,
      duration: service.duration,
      providerId: service.providerId?._id || service.providerId,
      reason:
        score >= 5
          ? `Directly matches your description under ${service.category} (${service.duration} min, $${service.price}).`
          : `Recommended from our ${service.category} catalog to address your request.`,
    })),
    source: 'fallback',
  };
}

function validateAndHydrateLLMOutput(parsed, services) {
  if (!parsed || typeof parsed !== 'object') return null;
  if (!Array.isArray(parsed.recommendedServices) || parsed.recommendedServices.length === 0) {
    return null;
  }

  const serviceByName = new Map();
  for (const svc of services) {
    serviceByName.set(svc.serviceName.trim().toLowerCase(), svc);
  }

  const validRecommendations = [];
  const seenIds = new Set();

  for (const item of parsed.recommendedServices) {
    if (!item || typeof item.serviceName !== 'string') continue;
    const key = item.serviceName.trim().toLowerCase();
    let matched = serviceByName.get(key);

    if (!matched) {
      matched = services.find(
        (s) =>
          s.serviceName.toLowerCase().includes(key) ||
          key.includes(s.serviceName.toLowerCase())
      );
    }

    if (matched && !seenIds.has(String(matched._id))) {
      seenIds.add(String(matched._id));
      validRecommendations.push({
        serviceId: matched._id,
        serviceName: matched.serviceName,
        category: matched.category,
        price: matched.price,
        duration: matched.duration,
        providerId: matched.providerId?._id || matched.providerId,
        reason:
          typeof item.reason === 'string' && item.reason.trim()
            ? item.reason.trim().slice(0, 240)
            : `Suitable ${matched.category} service for your request.`,
      });
    }
  }

  if (validRecommendations.length === 0) return null;

  return {
    category:
      typeof parsed.category === 'string' && parsed.category.trim()
        ? parsed.category.trim()
        : validRecommendations[0].category,
    problem:
      typeof parsed.problem === 'string' && parsed.problem.trim()
        ? parsed.problem.trim().slice(0, 200)
        : 'Service request diagnosis',
    recommendedServices: validRecommendations.slice(0, 3),
    source: 'llm',
  };
}

async function callLLMProvider(customerInput, services, categories) {
  const catalogSummary = services.map((s) => ({
    serviceName: s.serviceName,
    category: s.category,
    description: s.description,
    price: s.price,
    duration: s.duration,
  }));

  const systemPrompt = [
    'You are a smart service classification and recommendation assistant.',
    'Analyze the customer request, identify the main problem, classify it into one of the available categories, and recommend 1 to 3 services ONLY from the provided catalog.',
    'Never invent service names that are not in the catalog. Never confirm or book appointments.',
    'Return ONLY valid JSON with this exact shape:',
    '{',
    '  "category": "string",',
    '  "problem": "short summary of customer problem",',
    '  "recommendedServices": [',
    '    { "serviceName": "exact name from catalog", "reason": "short 1-sentence explanation" }',
    '  ]',
    '}',
  ].join('\n');

  const userPrompt = JSON.stringify({
    customerRequest: customerInput,
    availableCategories: categories,
    availableServices: catalogSummary,
  });

  const response = await axios.post(
    env.llmApiUrl,
    {
      model: env.llmModel,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    },
    {
      timeout: 12000,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.llmApiKey}`,
      },
    }
  );

  const content = response.data?.choices?.[0]?.message?.content;
  return extractJsonObject(content);
}

async function generateServiceRecommendation(customerInput, services, categories = []) {
  if (!services || services.length === 0) {
    return {
      category: 'General',
      problem: customerInput.slice(0, 120),
      recommendedServices: [],
      source: 'fallback',
    };
  }

  const hasUsableKey =
    env.llmApiKey &&
    !env.llmApiKey.includes('your_llm_api_key') &&
    env.llmApiKey.trim().length > 8;

  if (hasUsableKey) {
    try {
      const llmRaw = await callLLMProvider(customerInput, services, categories);
      const validated = validateAndHydrateLLMOutput(llmRaw, services);
      if (validated) {
        return validated;
      }
      console.warn('[AI] LLM response did not match DB service catalog; using fallback.');
    } catch (err) {
      console.warn(`[AI] LLM API unavailable (${err.message}); using fallback engine.`);
    }
  }

  return buildFallbackRecommendation(customerInput, services);
}

module.exports = {
  generateServiceRecommendation,
  buildFallbackRecommendation,
  validateAndHydrateLLMOutput,
};
